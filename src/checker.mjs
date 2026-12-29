// Layer 2: Deterministic offline rail PTC/ETCS absolute-block movement authority
// conflict checker. Separate from Layer 1 receipt verification.
// A receipt is an integrity check; it does not mean a claim is proven.
// Apache-2.0.
import {
  isPlainObjectSafe,
  safeArrayItem,
  safeArrayLength,
  safeBoolean,
  safeFiniteNumber,
  safeGet,
  safeIsArray,
  safeNonEmptyString,
  safeNonNegInt,
  safeString,
} from './safe-input.mjs';
import { RECEIPT_DISCLAIMER } from './rules.mjs';

function pickHighestPrecedence(verdicts, precedenceList) {
  let best = 'GRANT_MOVEMENT_AUTHORITY';
  let bestRank = precedenceList.indexOf(best);
  if (bestRank === -1) bestRank = precedenceList.length;
  for (const v of verdicts) {
    const rank = precedenceList.indexOf(v);
    if (rank !== -1 && rank < bestRank) {
      best = v;
      bestRank = rank;
    }
  }
  return best;
}

function intervalGap(aStart, aEnd, bStart, bEnd) {
  if (aEnd <= bStart) return bStart - aEnd;
  if (bEnd <= aStart) return aStart - bEnd;
  return -1; // overlapping
}

function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

export function evaluateRailCase(assembledPolicy, rawCase) {
  const baseMeta = { layer: 'offline-policy-decision', disclaimer: RECEIPT_DISCLAIMER };

  if (!isPlainObjectSafe(assembledPolicy) || assembledPolicy.complete !== true || !assembledPolicy.policy) {
    const missing = isPlainObjectSafe(assembledPolicy) && safeIsArray(assembledPolicy.missingRuleIds)
      ? assembledPolicy.missingRuleIds : ['unknown-policy-state'];
    return { ...baseMeta, ok: true, verdict: 'ABSTAIN_INCOMPLETE_POLICY', reason: `missing rules: ${missing.join(', ')}`, findings: [] };
  }
  const policy = assembledPolicy.policy;

  if (!isPlainObjectSafe(rawCase)) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'case-must-be-plain-object', findings: [] };
  }

  const rCaseId = safeGet(rawCase, 'caseId');
  const rAge = safeGet(rawCase, 'dispatchStateAgeSec');
  const rReq = safeGet(rawCase, 'requested');
  const rEx = safeGet(rawCase, 'existingAuthorities');
  if ((!rCaseId.ok && !rCaseId.missing) || (!rAge.ok && !rAge.missing) || (!rReq.ok && !rReq.missing) || (!rEx.ok && !rEx.missing)) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'throwing-getter-on-top-level-field', findings: [] };
  }

  const caseId = safeNonEmptyString(rCaseId.value);
  const ageSec = safeNonNegInt(rAge.value);
  if (!caseId.ok || !ageSec.ok || !isPlainObjectSafe(rReq.value)) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'invalid-top-level-parameters', findings: [] };
  }

  const exLen = rEx.ok ? safeArrayLength(rEx.value) : { ok: false, length: 0, reason: 'missing-existingAuthorities' };
  if (!exLen.ok) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `existingAuthorities:${exLen.reason}`, findings: [] };
  }

  // Validate requested authority
  const reqIdR = safeGet(rReq.value, 'authorityId');
  const reqDirR = safeGet(rReq.value, 'direction');
  const reqStartR = safeGet(rReq.value, 'mpStart');
  const reqEndR = safeGet(rReq.value, 'mpEnd');
  const reqJointR = safeGet(rReq.value, 'jointOccupancyAuthorized');
  const reqRwicR = safeGet(rReq.value, 'rwicAckCompleted');
  const reqSpdR = safeGet(rReq.value, 'speedRestrictionMph');
  if (!reqIdR.ok || !reqDirR.ok || !reqStartR.ok || !reqEndR.ok || !reqJointR.ok || !reqRwicR.ok || !reqSpdR.ok) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'requested:missing-or-throwing-fields', findings: [] };
  }
  const reqId = safeNonEmptyString(reqIdR.value);
  const reqDir = safeString(reqDirR.value);
  const reqStart = safeFiniteNumber(reqStartR.value);
  const reqEnd = safeFiniteNumber(reqEndR.value);
  const reqJoint = safeBoolean(reqJointR.value);
  const reqRwic = safeBoolean(reqRwicR.value);
  const reqSpd = safeFiniteNumber(reqSpdR.value);
  if (!reqId.ok || !reqDir.ok || !reqStart.ok || !reqEnd.ok || !reqJoint.ok || !reqRwic.ok || !reqSpd.ok || reqSpd.value <= 0) {
    return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: 'requested:invalid-field-types', findings: [] };
  }

  const findings = [];
  const verdicts = [];

  if (reqDir.value !== 'EASTBOUND' && reqDir.value !== 'WESTBOUND') {
    verdicts.push('ABSTAIN_INCOMPLETE_DISPATCH_LOG');
    findings.push({ kind: 'incomplete', detail: `requested.direction:${reqDir.value}` });
  }
  if (policy.rejectInvertedMileposts && (reqStart.value >= reqEnd.value || reqStart.value < policy.subMinMp || reqEnd.value > policy.subMaxMp)) {
    verdicts.push('ABSTAIN_AMBIGUOUS_DISPATCH_LOG');
    findings.push({ kind: 'ambiguous', detail: `requested-invalid-mp:[${reqStart.value},${reqEnd.value}]` });
  }

  const existing = [];
  const byId = new Map();
  for (let i = 0; i < exLen.length; i += 1) {
    const item = safeArrayItem(rEx.value, i);
    if (!item.ok || !isPlainObjectSafe(item.value)) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `existingAuthorities[${i}]:invalid-object`, findings: [] };
    }
    const rId = safeGet(item.value, 'authorityId');
    const rDir = safeGet(item.value, 'direction');
    const rSt = safeGet(item.value, 'status');
    const rS = safeGet(item.value, 'mpStart');
    const rE = safeGet(item.value, 'mpEnd');
    const rAck = safeGet(item.value, 'crewReadbackAck');
    if (!rId.ok || !rDir.ok || !rSt.ok || !rS.ok || !rE.ok || !rAck.ok) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `existingAuthorities[${i}]:missing-or-throwing-fields`, findings: [] };
    }

    const eid = safeNonEmptyString(rId.value);
    const edir = safeString(rDir.value);
    const est = safeString(rSt.value);
    const es = safeFiniteNumber(rS.value);
    const ee = safeFiniteNumber(rE.value);
    const ackVal = rAck.value;
    if (!eid.ok || !edir.ok || !est.ok || !es.ok || !ee.ok || (ackVal !== null && typeof ackVal !== 'boolean')) {
      return { ...baseMeta, ok: false, verdict: 'INVALID_INPUT_REJECTED', reason: `existingAuthorities[${i}]:invalid-field-types`, findings: [] };
    }

    if (!policy.allowedDirections.has(edir.value)) { verdicts.push('ABSTAIN_INCOMPLETE_DISPATCH_LOG'); findings.push({ kind: 'incomplete', detail: `${eid.value}:unknown-direction:${edir.value}` }); }
    if (!policy.allowedStatuses.has(est.value)) { verdicts.push('ABSTAIN_INCOMPLETE_DISPATCH_LOG'); findings.push({ kind: 'incomplete', detail: `${eid.value}:unknown-status:${est.value}` }); }
    if ((est.value === 'RELEASE_PENDING' || est.value === 'RELEASED') && ackVal === null) {
      verdicts.push('ABSTAIN_INCOMPLETE_DISPATCH_LOG');
      findings.push({ kind: 'incomplete', detail: `${eid.value}:null-crewReadbackAck` });
    }
    if (policy.rejectInvertedMileposts && (es.value >= ee.value || es.value < policy.subMinMp || ee.value > policy.subMaxMp)) {
      verdicts.push('ABSTAIN_AMBIGUOUS_DISPATCH_LOG');
      findings.push({ kind: 'ambiguous', detail: `${eid.value}:invalid-mp:[${es.value},${ee.value}]` });
    }

    const row = { authorityId: eid.value, direction: edir.value, status: est.value, mpStart: es.value, mpEnd: ee.value, crewReadbackAck: ackVal };
    if (byId.has(row.authorityId)) {
      const prev = byId.get(row.authorityId);
      if (prev.mpStart !== row.mpStart || prev.mpEnd !== row.mpEnd || prev.direction !== row.direction || prev.status !== row.status) {
        verdicts.push('ABSTAIN_AMBIGUOUS_DISPATCH_LOG');
        findings.push({ kind: 'ambiguous', detail: `conflicting-duplicate-authorityId:${row.authorityId}` });
      }
    } else {
      byId.set(row.authorityId, row);
    }
    existing.push(row);
  }

  const preVerdict = pickHighestPrecedence(verdicts, policy.verdictPrecedence);
  if (preVerdict.startsWith('ABSTAIN_')) {
    return { ...baseMeta, ok: true, caseId: caseId.value, verdict: preVerdict, reason: `fail-closed on ${findings.length} dispatcher log defect(s)`, findings };
  }
  if (ageSec.value > policy.maxDispatchStateAgeSec) {
    return { ...baseMeta, ok: true, caseId: caseId.value, verdict: 'ABSTAIN_STALE_DISPATCH_STATE', reason: `dispatchStateAgeSec=${ageSec.value}>${policy.maxDispatchStateAgeSec}`, findings: [{ kind: 'stale', detail: `age=${ageSec.value}` }] };
  }

  let hasAuthorizedWorkZone = false;

  for (const ex of existing) {
    if (ex.status === 'RELEASED' && ex.crewReadbackAck === true) continue;

    const overlap = intervalsOverlap(reqStart.value, reqEnd.value, ex.mpStart, ex.mpEnd);
    const gap = intervalGap(reqStart.value, reqEnd.value, ex.mpStart, ex.mpEnd);
    const isUnackedPending = policy.requirePriorReleaseAck && (ex.status === 'RELEASE_PENDING' || (ex.status === 'RELEASED' && ex.crewReadbackAck !== true));

    if (ex.direction === 'WORK_ZONE') {
      if (overlap) {
        if (isUnackedPending) {
          verdicts.push('DENY_UNACKNOWLEDGED_PRIOR_RELEASE');
          findings.push({ kind: 'unacked-release', detail: `${ex.authorityId}:work-zone-release-unacked` });
        } else if (policy.requireJointAckForWorkZone && (!reqJoint.value || !reqRwic.value || reqSpd.value > policy.workZoneMaxSpeedMph)) {
          verdicts.push('DENY_WORK_ZONE_PROTECTION_BREACH');
          findings.push({ kind: 'work-zone', detail: `${ex.authorityId}:joint=${reqJoint.value},rwic=${reqRwic.value},spd=${reqSpd.value}` });
        } else {
          hasAuthorizedWorkZone = true;
        }
      }
      continue;
    }

    const opposing = ex.direction !== reqDir.value;
    if (opposing) {
      if (overlap || gap < policy.minOpposingBufferMiles) {
        if (isUnackedPending) {
          verdicts.push('DENY_UNACKNOWLEDGED_PRIOR_RELEASE');
          findings.push({ kind: 'unacked-release', detail: `${ex.authorityId}:opposing-release-unacked` });
        } else {
          verdicts.push('DENY_OPPOSING_OVERLAP_CONFLICT');
          findings.push({ kind: 'opposing', detail: `${ex.authorityId}:gap=${gap}<${policy.minOpposingBufferMiles}` });
        }
      }
    } else if (overlap && !policy.allowSameDirFollowOverlap) {
      if (isUnackedPending) {
        verdicts.push('DENY_UNACKNOWLEDGED_PRIOR_RELEASE');
        findings.push({ kind: 'unacked-release', detail: `${ex.authorityId}:same-dir-release-unacked` });
      } else {
        verdicts.push('DENY_SAME_DIRECTION_BLOCK_OVERLAP');
        findings.push({ kind: 'same-dir', detail: `${ex.authorityId}:overlap-[${ex.mpStart},${ex.mpEnd}]` });
      }
    }
  }

  if (verdicts.length === 0 && hasAuthorizedWorkZone) {
    verdicts.push('GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED');
  }

  const finalVerdict = pickHighestPrecedence(verdicts, policy.verdictPrecedence);
  return { ...baseMeta, ok: true, caseId: caseId.value, verdict: finalVerdict, reason: findings.length === 0 ? 'movement-authority-clear' : `${findings.length} conflict(s) detected`, findings };
}

export function combineIntegrityAndDecision(receiptCheck, policyDecision) {
  if (!isPlainObjectSafe(receiptCheck) || receiptCheck.ok !== true) {
    return { ok: false, finalVerdict: 'INTEGRITY_REJECTED', receiptCheck, policyDecision: null, disclaimer: RECEIPT_DISCLAIMER };
  }
  return { ok: policyDecision.ok, finalVerdict: policyDecision.verdict, receiptCheck, policyDecision, disclaimer: RECEIPT_DISCLAIMER };
}
