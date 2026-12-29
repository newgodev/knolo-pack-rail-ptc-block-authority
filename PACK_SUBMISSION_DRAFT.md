## Lane 3 Showcase Pack Submission: `knolo-pack-rail-ptc-block-authority` (Apache-2.0, Part of #294)

- **Repository:** https://github.com/newgodev/knolo-pack-rail-ptc-block-authority
- **License:** Apache-2.0 (`LICENSE` included; `knolo-box export --license Apache-2.0`, `findings: []`, `overrides: []`, `scopes: ["files"]`, never `--allow-private`)
- **Pinned Knowledge Image:** `proof/rail-ptc-block-authority.knolo` (`10387` bytes, `5` chunks, byte-identical deterministic rebuild verified)
- **Pinned `byteSha256`:** `3da11787ffc5e6cc46a059d5a3ebb057c6116cd44e5a71e2b33b2706257d6857`
- **Pinned `stateRoot`:** `sha256-aa5fa48fc749113ebe7c2ae5c6072fe5d80cabada9014c231f6a1c978a4a4b0b`
- **Independent Specification Oracle:** `3456` synthetic states cross-checked (`0` mismatches)
- **Pinned Packages:** `@knolo/cli@6.2.14`, `@knolo/box@0.1.4`, `@knolo/core@6.2.8`, `@knolo/mcp@0.2.7`
- **CI Workflow:** `.github/workflows/ci.yml` (Node 20 & Node 22 matrix running `npm ci --ignore-scripts --no-audit --no-fund`, `npm run demo`, `npm test`, and `npm run verify`; live GitHub Actions run URL to be added upon publication)

### What This Pack Demonstrates

Synthetic single-track Positive Train Control (PTC) / ETCS movement authority, opposing-train milepost buffer, same-direction absolute-block overlap, roadway work-zone RWIC joint-occupancy, and unacknowledged release readback conflict gate Knowledge Image pack with separated receipt integrity verification, independent 3,456-state specification oracle, and explicit null-ack / inverted-milepost fail-closed negative cases.

- Separates Layer 1 (`knolo receipt verify` / `cite` + pinned `.knolo` SHA-256 & `stateRoot`) from Layer 2 (offline PTC/ETCS movement-authority conflict checker).
- Includes a completely independent specification oracle (`src/oracle.mjs`, zero shared code with `src/checker.mjs`) cross-checking **3,456 synthetic dispatcher states** with **0 mismatches**.
- Blocks opposing overlaps, unacknowledged `RELEASE_PENDING` prior warrants, and unacknowledged work zones, plus fails closed on negative dispatcher logs (`negative-incomplete-null-release-ack`, `negative-ambiguous-inverted-mileposts`), valid partial-receipt (`limit: 2`) -> `ABSTAIN_INCOMPLETE_POLICY`, tamper fail-closed checks, and full adversarial input guards.

> **Receipt vs. Claim Boundary:** A receipt is an integrity check; it does not mean a claim is proven.

### Local `knolo receipt verify` Output (`@knolo/cli@6.2.14`)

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

### Local `knolo receipt cite` Output (`@knolo/cli@6.2.14`)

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

### Offline Checker, Independent Oracle & Negative Test Results

- `npm test` (`node --test test.mjs`): **6/6 tests pass (0 fail, 0 skipped)** covering Layer 1 verify/cite pin parity, all 7 synthetic domain cases (including incomplete & ambiguous log abstentions), independent `3456`-state specification oracle (`0` mismatches), valid partial-receipt (`limit: 2`) -> `ABSTAIN_INCOMPLETE_POLICY` separation proof, tampered receipt digest / tampered `.knolo` pack / mismatched pin fail-closed rejections (`INTEGRITY_REJECTED`), and adversarial untrusted inputs (revoked `Proxy`, `WeakRef`, `FinalizationRegistry`, `Symbol.toStringTag`, throwing getters/`.length` Proxy, sparse arrays, `-0`, `NaN`, `Infinity`, `__proto__`) with zero prototype mutation.
- `npm run verify`: `pureAscii: true`, `findingsCount: 0`, `byteIdenticalRebuild: true`, `tamperedReceiptRejected: true`, `tamperedPackRejected: true`, `casesVerified: 7`, `oracleStatesChecked: 3456`.

| Case ID | Expected Verdict | Actual Verdict | Layer 1 Receipt OK | Findings |
| --- | --- | --- | --- | ---: |
| `deny-opposing-train-overlap` | `DENY_OPPOSING_OVERLAP_CONFLICT` | `DENY_OPPOSING_OVERLAP_CONFLICT` | `True` | 1 |
| `deny-unacknowledged-prior-release` | `DENY_UNACKNOWLEDGED_PRIOR_RELEASE` | `DENY_UNACKNOWLEDGED_PRIOR_RELEASE` | `True` | 1 |
| `deny-work-zone-missing-rwic-ack` | `DENY_WORK_ZONE_PROTECTION_BREACH` | `DENY_WORK_ZONE_PROTECTION_BREACH` | `True` | 1 |
| `grant-clear-absolute-block` | `GRANT_MOVEMENT_AUTHORITY` | `GRANT_MOVEMENT_AUTHORITY` | `True` | 0 |
| `grant-joint-work-zone-speed-restricted` | `GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED` | `GRANT_MOVEMENT_AUTHORITY_WITH_WORK_ZONE_SPEED` | `True` | 0 |
| `negative-ambiguous-inverted-mileposts` | `ABSTAIN_AMBIGUOUS_DISPATCH_LOG` | `ABSTAIN_AMBIGUOUS_DISPATCH_LOG` | `True` | 1 |
| `negative-incomplete-null-release-ack` | `ABSTAIN_INCOMPLETE_DISPATCH_LOG` | `ABSTAIN_INCOMPLETE_DISPATCH_LOG` | `True` | 1 |

### Entrant, License & AI Disclosure

I (`@newgodev`) am the human entrant, confirm the right to contribute all original synthetic corpus documents, code, and Knowledge Image artifacts under **Apache-2.0**, and stand behind this submission (References #294). Disclosed AI coding and audit assistance was used during development and testing; all builds, `knolo receipt verify`, `knolo receipt cite`, tamper checks, oracle sweeps, and offline tests were run and verified locally. A receipt is an integrity check; it does not mean a claim is proven.
