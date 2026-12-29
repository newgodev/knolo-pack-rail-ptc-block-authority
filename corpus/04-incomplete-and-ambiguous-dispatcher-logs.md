# Fail-Closed Rules for Incomplete and Ambiguous Dispatcher Logs

POLICY_PACK: knolo-pack-rail-ptc-block-authority
POLICY_VERSION: 2026.1
RULE_ID: dispatcher-log-integrity
KEYWORDS: rail ptc block authority policy rule incomplete ambiguous dispatcher log

**Dispatcher Log Completeness and Consistency Checks**

- `ALLOWED_DIRECTIONS = EASTBOUND,WESTBOUND,WORK_ZONE`
- `ALLOWED_STATUSES = ACTIVE,RELEASE_PENDING,RELEASED`
- `REJECT_INVERTED_MILEPOST_LIMITS = true`

1. Incomplete dispatcher log (`ABSTAIN_INCOMPLETE_DISPATCH_LOG`):
   - Unknown direction or status, or `crewReadbackAck === null` on a `RELEASE_PENDING` / `RELEASED` authority.
2. Ambiguous dispatcher log (`ABSTAIN_AMBIGUOUS_DISPATCH_LOG`):
   - Inverted or out-of-bounds milepost limits (`mpStart >= mpEnd`, `mpStart < 0`, or `mpEnd > 200`).
   - Duplicate `authorityId` entries with conflicting milepost limits, direction, or status.
3. Incomplete or ambiguous dispatcher logs MUST fail closed and NEVER grant movement authority.
