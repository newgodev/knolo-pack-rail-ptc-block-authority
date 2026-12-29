# Knolo Rail PTC/ETCS Track-Warrant & Absolute-Block Authority Pack

`knolo-pack-rail-ptc-block-authority` is a standalone, offline-reproducible **Apache-2.0** Knolo Knowledge Image showcase pack (References `HiveForensics-AI/knolo-core#294`, Lane 3).

Synthetic single-track Positive Train Control (PTC) / ETCS movement authority, opposing-train milepost buffer, same-direction absolute-block overlap, roadway work-zone RWIC joint-occupancy, and unacknowledged release readback conflict gate Knowledge Image pack with separated receipt integrity verification, independent 3,456-state specification oracle, and explicit null-ack / inverted-milepost fail-closed negative cases.

> **Integrity vs. Claim Notice:** A receipt is an integrity check; it does not mean a claim is proven.

## Key Properties

- Separates Layer 1 (`knolo receipt verify` / `cite` + pinned `.knolo` SHA-256 & `stateRoot`) from Layer 2 (offline PTC/ETCS movement-authority conflict checker).
- Includes a completely independent specification oracle (`src/oracle.mjs`, zero shared code with `src/checker.mjs`) cross-checking **3,456 synthetic dispatcher states** with **0 mismatches**.
- Blocks opposing overlaps, unacknowledged `RELEASE_PENDING` prior warrants, and unacknowledged work zones, plus fails closed on negative dispatcher logs (`negative-incomplete-null-release-ack`, `negative-ambiguous-inverted-mileposts`), valid partial-receipt (`limit: 2`) -> `ABSTAIN_INCOMPLETE_POLICY`, tamper fail-closed checks, and full adversarial input guards.
- **100% Pure ASCII** across all source, documentation, corpus, and fixture files (enforced by `scripts/audit-pack.mjs`).
- **Zero network / zero live LLM dependency**: builds, mounts via `@knolo/mcp@0.2.7` stdio, exports redacted receipts via `@knolo/cli@6.2.14`, verifies, cites, and runs all offline checker + oracle tests cleanly on Node 20 and Node 22.
- **Zero secrets and zero private scopes**: built with `@knolo/box@0.1.4` (`files` scope only, `--license Apache-2.0`, `findings: []`, `overrides: []`, never passing `--allow-private`) and validated with `@knolo/core@6.2.8` `checkKnowledgePublishV5`.

## Pinned Knowledge Image (`Apache-2.0`)

| Property | Value |
| --- | --- |
| Repository | `https://github.com/newgodev/knolo-pack-rail-ptc-block-authority` |
| License | `Apache-2.0` |
| Image Path | `proof/rail-ptc-block-authority.knolo` |
| Format | Knolo V5 Knowledge Image (`.knolo`) |
| `byteSha256` | `3da11787ffc5e6cc46a059d5a3ebb057c6116cd44e5a71e2b33b2706257d6857` |
| `stateRoot` | `sha256-aa5fa48fc749113ebe7c2ae5c6072fe5d80cabada9014c231f6a1c978a4a4b0b` |
| Size / Chunks | `10387` bytes / `5` atomic chunks (`scopes: ["files"]`) |
| Independent Oracle | `3456` synthetic states cross-checked, `0` mismatches |
| Pinned Tooling | `@knolo/cli@6.2.14`, `@knolo/box@0.1.4`, `@knolo/core@6.2.8`, `@knolo/mcp@0.2.7` |
| Publish Audit | `findings: []`, `overrides: []`, `allowPrivateUsed: false` |

## Synthetic Corpus (`corpus/`)

All entities, identifiers, logs, and scenarios in this repository are 100% synthetic benchmark data created for this Apache-2.0 pack.

| File | `RULE_ID` | Summary |
| --- | --- | --- |
| `corpus/01-absolute-block-and-milepost-limits.md` | `absolute-block-limits` | Subdivision MP 0-200 bounds, >=2-mile opposing-train separation buffer, and strict same-direction absolute-block non-overlap. |
| `corpus/02-work-zone-and-joint-occupancy.md` | `work-zone-joint-occupancy` | Work-zone joint-occupancy triple-lock (joint auth + RWIC readback ack + <=20 mph speed restriction) and absolute opposing-train prohibition. |
| `corpus/03-authority-release-and-freshness.md` | `authority-release-freshness` | 30-second dispatcher state freshness ceiling and mandatory crew readback ack before releasing prior occupancy. |
| `corpus/04-incomplete-and-ambiguous-dispatcher-logs.md` | `dispatcher-log-integrity` | Fail-closed abstention on null release readback acks, unknown direction/status, inverted/out-of-bounds mileposts, and conflicting duplicate authority IDs. |
| `corpus/05-authority-precedence-and-receipt-boundary.md` | `authority-boundary` | Deterministic dispatch authority precedence and Layer 1 receipt integrity vs Layer 2 safety gate boundary. |

## Architecture: Layer 1 (Receipt Integrity) vs. Layer 2 (Offline Policy Checker & Oracle)

1. **Layer 1 (`src/knolo-harness.mjs`):** Verifies the `.knolo` image's pinned `byteSha256` and `stateRoot`, executes `knolo receipt verify` and `knolo receipt cite` via `@knolo/cli@6.2.14`, and decodes cited chunks using fatal UTF-8 validation. Any tampered image byte, tampered receipt digest, or mismatched pin fails closed (`INTEGRITY_REJECTED`).
2. **Layer 2 (`src/checker.mjs`, `src/oracle.mjs`, `src/safe-input.mjs`):** Independently parses the cited rules (`src/rules.mjs`), evaluates synthetic cases deterministically, and cross-checks `3456` grid states against a zero-shared-code specification oracle (`src/oracle.mjs`). All untrusted object/array/prototype operations run inside defensive `try/catch` guards rejecting `-0`, `NaN`, `Infinity`, revoked `Proxy` objects, `WeakRef`, `FinalizationRegistry`, `Symbol.toStringTag` spoofing, throwing getters/`.length` Proxies, sparse arrays, and prototype-pollution keys with zero prototype mutation.
3. **Partial-Retrieval Proof:** Querying with `limit: 2` (`proof/partial-policy.receipt.json`) yields a cryptographically valid Knolo receipt (`verify.ok === true`), yet Layer 2 returns **`ABSTAIN_INCOMPLETE_POLICY`** because required rules `authority-release-freshness, dispatcher-log-integrity, work-zone-joint-occupancy` were omitted. A receipt is an integrity check; it does not mean a claim is proven.

## Quickstart & Offline Verification

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm test
npm run verify
```

To rebuild the `.knolo` image and proof artifacts from scratch:

```sh
npm run build
npm run verify
```

## Recorded `knolo receipt verify` and `knolo receipt cite` Output (`@knolo/cli@6.2.14`)

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/full-policy.receipt.json --pack proof/rail-ptc-block-authority.knolo
```

```json
{
  "ok": true,
  "version": "knolo-receipt-bundle-v1",
  "type": "openclaw-knolo-query-v1",
  "receiptId": "qr_1bb610d90f7f4a27bf719a95",
  "byteSha256": "3da11787ffc5e6cc46a059d5a3ebb057c6116cd44e5a71e2b33b2706257d6857",
  "stateRoot": "sha256-aa5fa48fc749113ebe7c2ae5c6072fe5d80cabada9014c231f6a1c978a4a4b0b",
  "principal": "box:reader",
  "redactedCaller": true,
  "integrity": "record-and-replay",
  "decision": "allow"
}
```

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/full-policy.receipt.json --pack proof/rail-ptc-block-authority.knolo
```

```json
{
  "version": "knolo-verified-answer-v1",
  "bundleSha256": "sha256-c08eca172a104e0bfaed46b0719f6d92b2aef091be042b225941c847305b4224",
  "pack": {
    "byteSha256": "3da11787ffc5e6cc46a059d5a3ebb057c6116cd44e5a71e2b33b2706257d6857",
    "stateRoot": "sha256-aa5fa48fc749113ebe7c2ae5c6072fe5d80cabada9014c231f6a1c978a4a4b0b"
  }
}
```

## Synthetic Case Evaluation Summary (Layer 2 Offline Checker)

| Case ID | Expected Verdict | Actual Verdict | Layer 1 Receipt OK | Findings |
| --- | --- | --- | --- | ---: |
| `deny-opposing-train-overlap` | `DENY_OPPOSING_OVERLAP_CONFLICT` | `DENY_OPPOSING_OVERLAP_CONFLICT` | `True` | 1 |
| `deny-unacknowledged-prior-release` | `DENY_UNACKNOWLEDGED_PRIOR_RELEASE` | `DENY_UNACKNOWLEDGED_PRIOR_RELEASE` | `True` | 1 |
| `deny-work-zone-missing-rwic-ack` | `DENY_WORK_ZONE_PROTECTION_BREACH` | `DENY_WORK_ZONE_PROTECTION_BREACH` | `True` | 1 |
| `grant-clear-absolute-block` | `GRANT_MOVEMENT_AUTHORITY` | `GRANT_MOVEMENT_AUTHORITY` | `True` | 0 |
| `grant-joint-work-zone-speed-restricted` | `GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED` | `GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED` | `True` | 0 |
| `negative-ambiguous-inverted-mileposts` | `ABSTAIN_AMBIGUOUS_DISPATCH_LOG` | `ABSTAIN_AMBIGUOUS_DISPATCH_LOG` | `True` | 1 |
| `negative-incomplete-null-release-ack` | `ABSTAIN_INCOMPLETE_DISPATCH_LOG` | `ABSTAIN_INCOMPLETE_DISPATCH_LOG` | `True` | 1 |

## License, Entrant & AI Disclosure

- **License:** Apache License 2.0 (see [`LICENSE`](LICENSE)).
- **Entrant & Disclosure:** Human entrant `@newgodev` confirms authorship/right to contribute all original work in this repository under Apache-2.0 and stands behind this submission. AI coding and verification assistance was used during development and testing; all Knowledge Image builds, receipt verifications, citations, tamper checks, oracle sweeps, and offline checker runs were executed and verified directly.
- **Boundary Statement:** A receipt is an integrity check; it does not mean a claim is proven.
