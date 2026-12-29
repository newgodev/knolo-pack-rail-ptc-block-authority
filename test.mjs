// Offline test suite for knolo-pack-rail-ptc-block-authority.
// Covers Layer 1 verify/cite & tamper fail-closed, Layer 2 synthetic PTC cases,
// independent 3,456-state specification oracle, receipt-vs-claim separation,
// and adversarial untrusted inputs with ZERO prototype mutation.
// Apache-2.0.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ROOT_DIR, cliReceiptCite, cliReceiptVerify, verifyReceiptIntegrityLayer } from './src/knolo-harness.mjs';
import { RECEIPT_DISCLAIMER, REQUIRED_RULE_IDS, assemblePolicyFromChunks } from './src/rules.mjs';
import { combineIntegrityAndDecision, evaluateRailCase } from './src/checker.mjs';
import { runExhaustiveOracle } from './src/oracle.mjs';

const pins = JSON.parse(await readFile(path.join(ROOT_DIR, 'proof', 'pins.json'), 'utf8'));
const packPath = path.join(ROOT_DIR, pins.pack);
const fullReceiptPath = path.join(ROOT_DIR, 'proof', 'full-policy.receipt.json');
const partialReceiptPath = path.join(ROOT_DIR, 'proof', 'partial-policy.receipt.json');

async function loadAssembledPolicy() {
  const integrity = await verifyReceiptIntegrityLayer({ bundlePath: fullReceiptPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
  assert.equal(integrity.ok, true);
  const assembled = assemblePolicyFromChunks(integrity.citedChunkTexts);
  assert.equal(assembled.complete, true);
  assert.deepEqual(assembled.retrievedRuleIds, REQUIRED_RULE_IDS);
  return { integrity, assembled };
}

test('Layer 1: committed full receipt passes knolo receipt verify and cite with exact pin parity', async () => {
  const ver = await cliReceiptVerify(fullReceiptPath, packPath);
  assert.equal(ver.ok, true);
  assert.equal(ver.json.ok, true);
  assert.equal(ver.json.byteSha256, pins.sha256);
  assert.equal(ver.json.stateRoot, pins.stateRoot);
  assert.equal(ver.json.redactedCaller, true);

  const cite = await cliReceiptCite(fullReceiptPath, packPath);
  assert.equal(cite.ok, true);
  assert.equal(cite.json.version, 'knolo-verified-answer-v1');
  assert.equal(cite.json.pack.byteSha256, pins.sha256);
  assert.equal(cite.json.pack.stateRoot, pins.stateRoot);
});

test('Layer 2: all 7 synthetic rail PTC cases (incl. null-release-ack & inverted-milepost logs) match expected verdicts', async () => {
  const { integrity, assembled } = await loadAssembledPolicy();
  const files = (await readdir(path.join(ROOT_DIR, 'cases'))).filter((f) => f.endsWith('.json')).sort();
  assert.equal(files.length, 7);
  for (const file of files) {
    const c = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', file), 'utf8'));
    const decision = evaluateRailCase(assembled, c);
    assert.equal(decision.ok, true, `${file}: expected ok=true`);
    assert.equal(decision.disclaimer, RECEIPT_DISCLAIMER);
    assert.equal(combineIntegrityAndDecision(integrity, decision).finalVerdict, c.expectedVerdict, `${file}: verdict mismatch`);
  }
});

test('Independent rail PTC oracle cross-check: 3,456 dispatcher states achieve 0 mismatches', async () => {
  const { assembled } = await loadAssembledPolicy();
  const report = runExhaustiveOracle(assembled, evaluateRailCase);
  assert.equal(report.statesChecked, 3456);
  assert.equal(report.mismatches, 0);
});

test('Receipt vs claim boundary: valid partial receipt (limit=2) yields ABSTAIN_INCOMPLETE_POLICY', async () => {
  const partialIntegrity = await verifyReceiptIntegrityLayer({ bundlePath: partialReceiptPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
  assert.equal(partialIntegrity.ok, true);
  const partialAssembled = assemblePolicyFromChunks(partialIntegrity.citedChunkTexts);
  assert.equal(partialAssembled.complete, false);
  const clean = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', 'grant-clear-absolute-block.json'), 'utf8'));
  assert.equal(combineIntegrityAndDecision(partialIntegrity, evaluateRailCase(partialAssembled, clean)).finalVerdict, 'ABSTAIN_INCOMPLETE_POLICY');
});

test('Fail-closed tamper checks: tampered receipt digest, tampered .knolo pack, and wrong pin all fail closed', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'knolo-rail-tamper-'));
  try {
    const bundle = JSON.parse(await readFile(fullReceiptPath, 'utf8'));
    bundle.receipt.recordDigest = `sha256-${'6'.repeat(64)}`;
    const badPath = path.join(tmp, 'bad.receipt.json');
    await writeFile(badPath, `${JSON.stringify(bundle, null, 2)}\n`, 'utf8');
    const r1 = await verifyReceiptIntegrityLayer({ bundlePath: badPath, packPath, expectedSha256: pins.sha256, expectedStateRoot: pins.stateRoot });
    assert.equal(r1.ok, false);
    assert.equal(combineIntegrityAndDecision(r1, { ok: true, verdict: 'GRANT_MOVEMENT_AUTHORITY' }).finalVerdict, 'INTEGRITY_REJECTED');

    const badPack = Buffer.from(await readFile(packPath));
    badPack[badPack.length - 1] ^= 0xbb;
    const badPackPath = path.join(tmp, 'bad.knolo');
    await writeFile(badPackPath, badPack);
    assert.equal((await cliReceiptVerify(fullReceiptPath, badPackPath)).ok, false);

    const wrongPin = await verifyReceiptIntegrityLayer({ bundlePath: fullReceiptPath, packPath, expectedSha256: 'f'.repeat(64), expectedStateRoot: pins.stateRoot });
    assert.equal(wrongPin.ok, false);
    assert.equal(combineIntegrityAndDecision(wrongPin, { ok: true, verdict: 'GRANT_MOVEMENT_AUTHORITY' }).finalVerdict, 'INTEGRITY_REJECTED');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('Adversarial untrusted inputs: revoked Proxy, WeakRef/FinalizationRegistry/Symbol.toStringTag, throwing .length/getter, sparse array, -0, NaN, __proto__', async () => {
  const { assembled } = await loadAssembledPolicy();
  const base = JSON.parse(await readFile(path.join(ROOT_DIR, 'cases', 'grant-clear-absolute-block.json'), 'utf8'));

  const rev = Proxy.revocable({}, {});
  rev.revoke();
  assert.equal(evaluateRailCase(assembled, rev.proxy).verdict, 'INVALID_INPUT_REJECTED');
  assert.equal(evaluateRailCase(assembled, Object.setPrototypeOf(new WeakRef({}), Object.prototype)).verdict, 'INVALID_INPUT_REJECTED');
  assert.equal(evaluateRailCase(assembled, Object.setPrototypeOf(new FinalizationRegistry(() => {}), null)).verdict, 'INVALID_INPUT_REJECTED');
  assert.equal(evaluateRailCase(assembled, Object.defineProperty({ ...base }, Symbol.toStringTag, { value: 'Object' })).verdict, 'INVALID_INPUT_REJECTED');

  const trap = { ...base };
  Object.defineProperty(trap, 'dispatchStateAgeSec', { enumerable: true, get() { throw new Error('boom'); } });
  assert.equal(evaluateRailCase(assembled, trap).verdict, 'INVALID_INPUT_REJECTED');

  const throwingLen = new Proxy([], { get(t, p, r) { if (p === 'length') throw new Error('boom-len'); return Reflect.get(t, p, r); } });
  assert.equal(evaluateRailCase(assembled, { ...base, existingAuthorities: throwingLen }).verdict, 'INVALID_INPUT_REJECTED');

  const sparse = [];
  sparse[10_000_000] = base.existingAuthorities[0];
  assert.equal(evaluateRailCase(assembled, { ...base, existingAuthorities: sparse }).verdict, 'INVALID_INPUT_REJECTED');
  assert.equal(evaluateRailCase(assembled, { ...base, existingAuthorities: new Array(1) }).verdict, 'INVALID_INPUT_REJECTED');

  assert.equal(evaluateRailCase(assembled, { ...base, dispatchStateAgeSec: -0 }).verdict, 'INVALID_INPUT_REJECTED');
  const negMp = structuredClone(base);
  negMp.requested.mpStart = -0;
  assert.equal(evaluateRailCase(assembled, negMp).verdict, 'INVALID_INPUT_REJECTED');
  const nanSpd = structuredClone(base);
  nanSpd.requested.speedRestrictionMph = Number.NaN;
  assert.equal(evaluateRailCase(assembled, nanSpd).verdict, 'INVALID_INPUT_REJECTED');

  const polluted = JSON.parse('{"caseId":"p","__proto__":{"polluted":1}}');
  assert.equal(evaluateRailCase(assembled, polluted).verdict, 'INVALID_INPUT_REJECTED');
  assert.equal(({}).polluted, undefined);
});
