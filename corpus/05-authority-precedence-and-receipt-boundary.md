# Movement Authority Verdict Precedence and Receipt Integrity Boundary

POLICY_PACK: knolo-pack-rail-ptc-block-authority
POLICY_VERSION: 2026.1
RULE_ID: authority-boundary
KEYWORDS: rail ptc block authority policy rule precedence receipt integrity boundary

**Deterministic Verdict Precedence**

- `VERDICT_PRECEDENCE = INTEGRITY_REJECTED,ABSTAIN_INCOMPLETE_POLICY,ABSTAIN_INCOMPLETE_DISPATCH_LOG,ABSTAIN_AMBIGUOUS_DISPATCH_LOG,ABSTAIN_STALE_DISPATCH_STATE,DENY_OPPOSING_OVERLAP_CONFLICT,DENY_UNACKNOWLEDGED_PRIOR_RELEASE,DENY_SAME_DIRECTION_BLOCK_OVERLAP,DENY_WORK_ZONE_PROTECTION_BREACH,GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED,GRANT_MOVEMENT_AUTHORITY`
- `REQUIRED_RULE_COUNT = 5`

**Receipt Integrity vs Dispatch Authority Boundary**

1. Layer 1 (`knolo receipt verify` and `knolo receipt cite`) verifies cryptographic integrity of the pinned `.knolo` Knowledge Image and query replay bundle only.
2. Layer 2 (the deterministic offline PTC/ETCS block-conflict checker + independent cross-check oracle) separately computes movement-authority safety from cited rules and dispatcher logs.
3. A receipt is an integrity check; it does not mean a claim is proven.
