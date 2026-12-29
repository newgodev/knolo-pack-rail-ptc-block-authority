# Track-Warrant Release Acknowledgement and Dispatcher State Freshness Policy

POLICY_PACK: knolo-pack-rail-ptc-block-authority
POLICY_VERSION: 2026.1
RULE_ID: authority-release-freshness
KEYWORDS: rail ptc block authority policy rule release ack readback freshness stale

**Release Readback and Telemetry Freshness**

- `REQUIRE_PRIOR_RELEASE_ACK_BEFORE_REISSUE = true`
- `MAX_DISPATCH_STATE_AGE_SEC = 30`

1. If `dispatchStateAgeSec > 30`, the offline checker MUST fail closed with `ABSTAIN_STALE_DISPATCH_STATE`.
2. Any existing authority with `status === "RELEASE_PENDING"` and `crewReadbackAck === false` has NOT cleared the block; if the requested authority overlaps or breaches opposing buffer against it, fail closed with `DENY_UNACKNOWLEDGED_PRIOR_RELEASE`.
3. Only existing authorities with `status === "RELEASED"` and `crewReadbackAck === true` free their milepost limits.
