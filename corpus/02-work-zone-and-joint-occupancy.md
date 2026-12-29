# Roadway Work-Zone Protection and Joint-Occupancy Authority Policy

POLICY_PACK: knolo-pack-rail-ptc-block-authority
POLICY_VERSION: 2026.1
RULE_ID: work-zone-joint-occupancy
KEYWORDS: rail ptc block authority policy rule work zone joint occupancy rwic speed

**Work-Zone Joint Occupancy Rules**

- `REQUIRE_JOINT_ACK_FOR_WORK_ZONE = true`
- `WORK_ZONE_MAX_SPEED_MPH = 20`
- `FORBID_OPPOSING_JOINT_TRAIN_OCCUPANCY = true`

1. A train movement authority overlapping an active `WORK_ZONE` requires ALL three safeguards:
   - `jointOccupancyAuthorized === true`
   - `rwicAckCompleted === true` (Roadway Worker in Charge readback confirmed)
   - `speedRestrictionMph <= 20` (and `> 0`)
2. If all three hold and no train-vs-train conflict exists, grant `GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED`. Otherwise fail closed with `DENY_WORK_ZONE_PROTECTION_BREACH`.
3. Opposing train warrants may NEVER share joint occupancy under any flag.
