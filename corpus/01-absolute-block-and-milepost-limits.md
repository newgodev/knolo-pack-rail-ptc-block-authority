# Rail PTC/ETCS Absolute-Block and Milepost Separation Policy

POLICY_PACK: knolo-pack-rail-ptc-block-authority
POLICY_VERSION: 2026.1
RULE_ID: absolute-block-limits
KEYWORDS: rail ptc block authority policy rule milepost separation opposing overlap

**Scope**

This synthetic Positive Train Control (PTC) / ETCS movement authority conflict
gate governs fictional single-track subdivision `SYNTH-SUB-07` (`MP 0` to `MP 200`).
All train IDs, track warrants, work zones, and dispatcher logs are 100% synthetic
Apache-2.0 benchmark data.

**Absolute-Block Separation Rules**

- `SUBDIVISION_MIN_MP = 0`
- `SUBDIVISION_MAX_MP = 200`
- `MIN_OPPOSING_BUFFER_MILES = 2`
- `ALLOW_SAME_DIRECTION_FOLLOW_OVERLAP = false`

1. Opposing-direction train authorities (`EASTBOUND` vs `WESTBOUND`) must NEVER overlap AND must maintain at least `2` miles clearance between closest milepost endpoints (`gap < 2` triggers `DENY_OPPOSING_OVERLAP_CONFLICT`).
2. Same-direction train authorities in absolute-block territory must NEVER overlap intervals `[mpStart, mpEnd]` (overlap triggers `DENY_SAME_DIRECTION_BLOCK_OVERLAP`).
