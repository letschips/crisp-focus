// Run with: node --test tests/license-http.cjs
// Real verifier + real Ed25519 signatures; only Obsidian transport is simulated.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { generateKeyPairSync, sign, webcrypto } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const pluginId = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')).id;
const pair = generateKeyPairSync('ed25519');
const publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
function makeCode(overrides = {}) {
  const payload = Buffer.from(JSON.stringify({ product: 'Crisp Suite', licenseId: 'LOCAL-HTTP-TEST',
    features: ['all'], expiresAt: '2999-01-01T00:00:00Z', ...overrides })).toString('base64url');
  return `${payload}.${sign(null, Buffer.from(payload), pair.privateKey).toString('base64url')}`;
}
function loadVerifier(scenario) {
  const timers = new Set();
  let calls = 0;
  const requestUrl = async (options) => {
    calls++;
    if (scenario.deferred) return scenario.deferred;
    if (scenario.network) throw new Error('network unavailable');
    if (scenario.timeout) return new Promise(() => {});
    // Obsidian RequestUrlParam: status >= 400 throws unless throw:false.
    if (scenario.status >= 400 && options.throw !== false) throw new Error(`Request failed, status ${scenario.status}`);
    return { status: scenario.status, get json() {
      if (scenario.malformed) throw new SyntaxError('Unexpected HTML response');
      return scenario.body;
    } };
  };
  const module = { exports: {} };
  class EmptyBase {}
  const context = {
    module, exports: module.exports, atob, btoa, TextEncoder, TextDecoder, Buffer,
    crypto: scenario.crypto ?? webcrypto, console: { debug() {}, log() {}, warn() {}, error() {} },
    setTimeout(fn, ms) {
      const timer = setTimeout(fn, ms === 2500 ? 10 : ms);
      timers.add(timer);
      return timer;
    }, clearTimeout,
    require(id) {
      if (id !== 'obsidian') return require(id);
      return new Proxy({ requestUrl, addIcon() {}, debounce(fn) { return fn; }, ...(scenario.language ? { getLanguage: () => scenario.language } : {}) }, { get(target, key) { return target[key] ?? EmptyBase; } });
    },
  };
  context.window = context;
  const tsPath = path.join(root, 'src', 'license.ts');
  let source = fs.readFileSync(fs.existsSync(tsPath) ? tsPath : path.join(root, 'main.js'), 'utf8');
  // Replace only the public key in this isolated test VM. No production signing keys or real activation calls.
  assert.match(source, /-----BEGIN PUBLIC KEY-----/);
  source = source.replace(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/, publicPem.trim());
  if (fs.existsSync(tsPath)) {
    const ts = require('typescript');
    source = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    } }).outputText;
  }
  const functionName = pluginId === 'crisp-base' ? 'verifyLicense' : pluginId === 'crisp-recall' ? 'verifyCrispRecallLicense' : 'verifyLicenseCode';
  vm.runInNewContext(`${source}\nglobalThis.httpTestVerifier = ${functionName}; globalThis.httpTestManager = CrispFocusLicenseManager;`, context, { filename: 'license-under-test.js' });
  return {
    verify(code) {
      return pluginId === 'crisp-recall' ? context.httpTestVerifier(code, { online: true }) : context.httpTestVerifier(code, pluginId);
    },
    createManager(code, onLost = () => {}) {
      const settings = { licenseCode: code };
      const app = { workspace: { getLeavesOfType: () => [{ view: { render: onLost } }] } };
      return pluginId === 'crisp-visual'
        ? new context.httpTestManager(app, { settings, saveSettings: async () => {} })
        : new context.httpTestManager(app, settings, { onEntitlementLost: onLost });
    },
    calls: () => calls,
    cleanup: () => { for (const timer of timers) clearTimeout(timer); },
  };
}
const cases = [
  { name: '200 success', status: 200, body: { valid: true }, valid: true },
  { name: '200 explicit denial', status: 200, body: { valid: false, reason: 'revoked' }, valid: false },
  { name: '400 malformed authorization', status: 400, body: { valid: false, reason: 'invalid' }, valid: false },
  { name: '401 explicit denial', status: 401, body: { valid: false, reason: 'invalid' }, valid: false },
  { name: '403 revoked with real throw default', status: 403, body: { valid: false, reason: 'revoked' }, valid: false },
  { name: '403 device limit with real throw default', status: 403, body: { valid: false, reason: 'device limit' }, valid: false },
  ...[404, 408, 429, 500, 502, 503, 504].map(status => ({ name: `${status} is unavailable, not revoked`, status, body: { valid: false, reason: 'service error' }, valid: true })),
  { name: '503 HTML response', status: 503, malformed: true, valid: true },
  { name: '403 gateway HTML is not an authorization denial', status: 403, malformed: true, valid: true },
  { name: '200 malformed JSON', status: 200, malformed: true, valid: true },
  { name: '200 missing decision', status: 200, body: {}, valid: true },
  { name: 'network failure', network: true, valid: true },
  ...(pluginId === 'crisp-graph' ? [] : [{ name: 'request timeout', timeout: true, valid: true }]),
];
for (const scenario of cases) {
  test(scenario.name, async () => {
    const verifier = loadVerifier(scenario);
    try {
      const result = await verifier.verify(makeCode());
      assert.equal(verifier.calls(), 1, 'must reach the real online verification branch');
      assert.equal(result.valid, scenario.valid);
      if (!scenario.valid) assert.equal(result.reason, scenario.body.reason);
    } finally { verifier.cleanup(); }
  });
}
for (const kind of ['expired', 'bad signature']) {
  test(`${kind} never becomes valid during outage`, async () => {
    const verifier = loadVerifier({ network: true });
    try {
      let code = makeCode(kind === 'expired' ? { expiresAt: '2020-01-01T00:00:00Z' } : {});
      if (kind === 'bad signature') code = `${code.split('.')[0]}.${Buffer.alloc(64).toString('base64url')}`;
      assert.equal((await verifier.verify(code)).valid, false);
      assert.equal(verifier.calls(), 0);
    } finally { verifier.cleanup(); }
  });
}

for (const kind of ['valid', 'expired', 'bad signature']) {
  test(`startup remains unverified for ${kind} code until cryptographic check`, async () => {
    const scenario = { status: 403, body: { valid: false, reason: 'revoked' } };
    const harness = loadVerifier(scenario);
    try {
      let code = makeCode(kind === 'expired' ? { expiresAt: '2020-01-01T00:00:00Z' } : {});
      if (kind === 'bad signature') code = `${code.split('.')[0]}.${Buffer.alloc(64).toString('base64url')}`;
      const manager = harness.createManager(code);
      assert.equal(manager.isEntitled(), false);
      const local = await manager.initialize();
      assert.equal(local.valid, kind === 'valid');
      if (kind !== 'valid') assert.equal(harness.calls(), 0);
      else {
        await manager.backgroundVerification;
        assert.equal(manager.isEntitled(), false);
      }
    } finally { harness.cleanup(); }
  });
}
test('local success grants access without waiting for network, then denial revokes it', async () => {
  let finish;
  const scenario = { deferred: new Promise(resolve => { finish = resolve; }) };
  const harness = loadVerifier(scenario);
  let revoked = 0;
  try {
    const manager = harness.createManager(makeCode(), () => { revoked++; });
    assert.equal((await manager.initialize()).valid, true);
    assert.equal(manager.isEntitled(), true);
    finish({ status: 403, json: { valid: false, reason: 'revoked' } });
    await manager.backgroundVerification;
    assert.equal(manager.isEntitled(), false);
    assert.equal(revoked, 1);
  } finally { harness.cleanup(); }
});
test('a stale online approval cannot overwrite a newer failed verification', async () => {
  let finish;
  const scenario = { deferred: new Promise(resolve => { finish = resolve; }) };
  const harness = loadVerifier(scenario);
  try {
    const manager = harness.createManager(makeCode());
    await manager.initialize();
    const old = manager.backgroundVerification;
    await manager.verify('invalid');
    finish({ status: 200, json: { valid: true } });
    await old;
    assert.equal(manager.isEntitled(), false);
  } finally { harness.cleanup(); }
});

// Focus 1.10.0+ captures WebCrypto at load and refuses a verifier that accepts anything.
if (pluginId === 'crisp-focus') {
  test('replacing crypto.subtle.verify after load cannot pass a forged code', async () => {
    const subtle = { importKey: webcrypto.subtle.importKey.bind(webcrypto.subtle), verify: webcrypto.subtle.verify.bind(webcrypto.subtle) };
    const verifier = loadVerifier({ network: true, crypto: { subtle, getRandomValues: a => webcrypto.getRandomValues(a) } });
    try {
      subtle.verify = async () => true;
      const forged = `${makeCode().split('.')[0]}.${Buffer.alloc(64, 7).toString('base64url')}`;
      assert.equal((await verifier.verify(forged)).valid, false);
      assert.equal((await verifier.verify(makeCode())).valid, true, 'a genuine code still works');
    } finally { verifier.cleanup(); }
  });
  test('a verifier that accepts everything at load disables activation', async () => {
    const subtle = { importKey: webcrypto.subtle.importKey.bind(webcrypto.subtle), verify: async () => true };
    const verifier = loadVerifier({ network: true, crypto: { subtle, getRandomValues: a => webcrypto.getRandomValues(a) } });
    try {
      assert.equal((await verifier.verify(makeCode())).valid, false);
    } finally { verifier.cleanup(); }
  });
}

// The license server sends reasonEn next to the Chinese reason; the English UI shows reasonEn.
for (const [language, body, expected] of [
  ['en', { valid: false, reason: '该授权已被吊销', reasonEn: 'This license has been revoked.' }, 'This license has been revoked.'],
  ['zh', { valid: false, reason: '该授权已被吊销', reasonEn: 'This license has been revoked.' }, '该授权已被吊销'],
  ['en', { valid: false, reason: '该授权已被吊销' }, '该授权已被吊销'],
]) {
  test(`server denial reason follows the UI language (${language}${body.reasonEn ? '' : ', no reasonEn'})`, async () => {
    const verifier = loadVerifier({ status: 403, body, language });
    try {
      const result = await verifier.verify(makeCode());
      assert.equal(result.valid, false);
      assert.equal(result.reason, expected);
    } finally { verifier.cleanup(); }
  });
}
