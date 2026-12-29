// Deterministic corpus rule parser and query constants for
// knolo-pack-rail-ptc-block-authority.
// Apache-2.0.
import { createHash } from 'node:crypto';
import { safeIsArray } from './safe-input.mjs';

export const PACK_SLUG = 'rail-ptc-block-authority';
export const RECEIPT_DISCLAIMER = 'A receipt is an integrity check; it does not mean a claim is proven.';
export const CANONICAL_QUERY = 'rail ptc block authority policy rule';
export const PARTIAL_QUERY = 'rail ptc block authority policy rule';
export const REQUIRED_RULE_IDS = [
  'absolute-block-limits',
  'authority-boundary',
  'authority-release-freshness',
  'dispatcher-log-integrity',
  'work-zone-joint-occupancy',
];

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function parseKv(text, key) {
  const re = new RegExp('`' + key + '\\s*=\\s*([^`\\r\\n]+)`');
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

export function parseRuleChunk(text) {
  if (typeof text !== 'string') throw new Error('Chunk content must be a string');
  const idMatch = text.match(/^RULE_ID:\s*([a-z0-9-]+)\s*$/m);
  const packMatch = text.match(/^POLICY_PACK:\s*([a-z0-9-]+)\s*$/m);
  const verMatch = text.match(/^POLICY_VERSION:\s*([0-9.]+)\s*$/m);
  if (!idMatch || !packMatch || !verMatch) throw new Error('Malformed corpus chunk header');
  const ruleId = idMatch[1];
  const policyPack = packMatch[1];
  const policyVersion = verMatch[1];
  const params = {};

  if (ruleId === 'absolute-block-limits') {
    params.subMinMp = Number(parseKv(text, 'SUBDIVISION_MIN_MP'));
    params.subMaxMp = Number(parseKv(text, 'SUBDIVISION_MAX_MP'));
    params.minOpposingBufferMiles = Number(parseKv(text, 'MIN_OPPOSING_BUFFER_MILES'));
    params.allowSameDirFollowOverlap = parseKv(text, 'ALLOW_SAME_DIRECTION_FOLLOW_OVERLAP') === 'true';
  } else if (ruleId === 'work-zone-joint-occupancy') {
    params.requireJointAckForWorkZone = parseKv(text, 'REQUIRE_JOINT_ACK_FOR_WORK_ZONE') === 'true';
    params.workZoneMaxSpeedMph = Number(parseKv(text, 'WORK_ZONE_MAX_SPEED_MPH'));
    params.forbidOpposingJointTrain = parseKv(text, 'FORBID_OPPOSING_JOINT_TRAIN_OCCUPANCY') === 'true';
  } else if (ruleId === 'authority-release-freshness') {
    params.requirePriorReleaseAck = parseKv(text, 'REQUIRE_PRIOR_RELEASE_ACK_BEFORE_REISSUE') === 'true';
    params.maxDispatchStateAgeSec = Number(parseKv(text, 'MAX_DISPATCH_STATE_AGE_SEC'));
  } else if (ruleId === 'dispatcher-log-integrity') {
    params.allowedDirections = new Set((parseKv(text, 'ALLOWED_DIRECTIONS') || '').split(',').map((s) => s.trim()).filter(Boolean));
    params.allowedStatuses = new Set((parseKv(text, 'ALLOWED_STATUSES') || '').split(',').map((s) => s.trim()).filter(Boolean));
    params.rejectInvertedMileposts = parseKv(text, 'REJECT_INVERTED_MILEPOST_LIMITS') === 'true';
  } else if (ruleId === 'authority-boundary') {
    params.verdictPrecedence = (parseKv(text, 'VERDICT_PRECEDENCE') || '').split(',').map((s) => s.trim()).filter(Boolean);
    params.requiredRuleCount = Number(parseKv(text, 'REQUIRED_RULE_COUNT'));
  }
  return { ruleId, policyPack, policyVersion, params };
}

export function assemblePolicyFromChunks(chunkTexts) {
  if (!safeIsArray(chunkTexts)) {
    return { complete: false, retrievedRuleIds: [], missingRuleIds: [...REQUIRED_RULE_IDS], policy: null };
  }
  const byId = new Map();
  for (const text of chunkTexts) {
    const parsed = parseRuleChunk(text);
    byId.set(parsed.ruleId, parsed);
  }
  const retrievedRuleIds = [...byId.keys()].sort();
  const missingRuleIds = REQUIRED_RULE_IDS.filter((id) => !byId.has(id));
  if (missingRuleIds.length > 0) return { complete: false, retrievedRuleIds, missingRuleIds, policy: null };

  return {
    complete: true,
    retrievedRuleIds,
    missingRuleIds: [],
    policy: {
      policyPack: byId.get('absolute-block-limits').policyPack,
      policyVersion: byId.get('absolute-block-limits').policyVersion,
      ...byId.get('absolute-block-limits').params,
      ...byId.get('work-zone-joint-occupancy').params,
      ...byId.get('authority-release-freshness').params,
      ...byId.get('dispatcher-log-integrity').params,
      verdictPrecedence: byId.get('authority-boundary').params.verdictPrecedence,
    },
  };
}
