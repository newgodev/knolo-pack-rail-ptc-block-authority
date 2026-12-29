// Independent rail PTC/ETCS absolute-block movement authority oracle for
// knolo-pack-rail-ptc-block-authority. Shares zero code with src/checker.mjs.
// Apache-2.0.
import assert from 'node:assert/strict';

export function oracleVerdict(spec) {
  const req = spec.requested;
  for (const ex of spec.existingAuthorities) {
    if ((ex.status === 'RELEASE_PENDING' || ex.status === 'RELEASED') && ex.crewReadbackAck === null) return 'ABSTAIN_INCOMPLETE_DISPATCH_LOG';
  }
  if (req.mpStart >= req.mpEnd || req.mpStart < 0 || req.mpEnd > 200) return 'ABSTAIN_AMBIGUOUS_DISPATCH_LOG';
  if (spec.dispatchStateAgeSec > 30) return 'ABSTAIN_STALE_DISPATCH_STATE';

  let opp = false;
  let unacked = false;
  let sameDir = false;
  let wzBreach = false;
  let wzOk = false;

  for (const ex of spec.existingAuthorities) {
    if (ex.status === 'RELEASED' && ex.crewReadbackAck === true) continue;
    const ov = req.mpStart < ex.mpEnd && ex.mpStart < req.mpEnd;
    const dist = ov ? -1 : (req.mpEnd <= ex.mpStart ? ex.mpStart - req.mpEnd : req.mpStart - ex.mpEnd);
    const pending = ex.status === 'RELEASE_PENDING' || (ex.status === 'RELEASED' && ex.crewReadbackAck !== true);
    if (ex.direction === 'WORK_ZONE') {
      if (ov) {
        if (pending) unacked = true;
        else if (!req.jointOccupancyAuthorized || !req.rwicAckCompleted || req.speedRestrictionMph > 20) wzBreach = true;
        else wzOk = true;
      }
    } else if (ex.direction !== req.direction) {
      if (ov || dist < 2) {
        if (pending) unacked = true;
        else opp = true;
      }
    } else if (ov) {
      if (pending) unacked = true;
      else sameDir = true;
    }
  }
  if (opp) return 'DENY_OPPOSING_OVERLAP_CONFLICT';
  if (unacked) return 'DENY_UNACKNOWLEDGED_PRIOR_RELEASE';
  if (sameDir) return 'DENY_SAME_DIRECTION_BLOCK_OVERLAP';
  if (wzBreach) return 'DENY_WORK_ZONE_PROTECTION_BREACH';
  if (wzOk) return 'GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED';
  return 'GRANT_MOVEMENT_AUTHORITY';
}

export function runExhaustiveOracle(assembledPolicy, evaluateFn) {
  let checked = 0;
  let mismatches = 0;

  const reqDirs = ['EASTBOUND', 'WESTBOUND'];
  const exDirs = ['EASTBOUND', 'WESTBOUND', 'WORK_ZONE'];
  const exIntervals = [
    [25, 35], // inside requested [20, 40]
    [40, 50], // touches at 40 (gap 0)
    [41, 50], // gap 1 (< 2 opposing buffer!)
    [42, 50], // gap 2 (== 2 exact buffer!)
  ];
  const exStatuses = [
    { status: 'ACTIVE', ack: true },
    { status: 'RELEASE_PENDING', ack: false },
    { status: 'RELEASE_PENDING', ack: null },
    { status: 'RELEASED', ack: true },
  ];
  const jointOpts = [false, true];
  const rwicOpts = [false, true];
  const spdOpts = [15, 20, 25];
  const ageOpts = [10, 30, 31];

  // 2 * 3 * 4 * 4 * 2 * 2 * 3 * 3 = 3,456 states
  for (const rDir of reqDirs) {
    for (const eDir of exDirs) {
      for (const [es, ee] of exIntervals) {
        for (const st of exStatuses) {
          for (const joint of jointOpts) {
            for (const rwic of rwicOpts) {
              for (const spd of spdOpts) {
                for (const age of ageOpts) {
                  const tc = {
                    caseId: `rail-o-${checked}`,
                    dispatchStateAgeSec: age,
                    requested: {
                      authorityId: 'TW-REQ',
                      direction: rDir,
                      mpStart: 20,
                      mpEnd: 40,
                      jointOccupancyAuthorized: joint,
                      rwicAckCompleted: rwic,
                      speedRestrictionMph: spd,
                    },
                    existingAuthorities: [
                      { authorityId: 'TW-EX', direction: eDir, status: st.status, mpStart: es, mpEnd: ee, crewReadbackAck: st.ack },
                    ],
                  };
                  const expected = oracleVerdict(tc);
                  const actual = evaluateFn(assembledPolicy, tc).verdict;
                  if (actual !== expected) mismatches += 1;
                  checked += 1;
                }
              }
            }
          }
        }
      }
    }
  }

  assert.equal(mismatches, 0, `Oracle found ${mismatches} mismatch(es) across ${checked} states`);
  return { statesChecked: checked, mismatches };
}
