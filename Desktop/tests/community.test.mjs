import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../dist/main/core-exports.mjs';

function fixture(t) {
  const db = new core.DesktopDatabase(':memory:');
  t.after(() => db.close());
  const ws = db.ensureDefaultWorkspace().id;
  const backend = {
    isEncryptionAvailable: () => true,
    encryptString: value => Buffer.from(value),
    decryptString: bytes => bytes.toString(),
  };
  const keys = new core.SecretStore(db, backend, 'win32');
  const request = { workspaceId: ws, clientRequestId: 'fixture', prompt: 'hello', model: 'gemini-example' };
  return { db, ws, keys, backend, request };
}

test('community capabilities do not expose lease verification or grant hosted features', () => {
  assert.equal('verifyOfflineLicenseLease' in core, false);
  const next = core.communityStatus();
  assert.equal(next.mode, 'community_preview');
  assert.equal(next.features.teamSync, false);
  next.features.teamSync = true;
  assert.equal(core.communityStatus().features.teamSync, false);
  assert.equal(core.TRUSTED_UPDATE_MANIFEST_URL, 'https://tatheer583.github.io/nexora-downloads/update-manifest.json');
  assert.equal(core.TRUSTED_DOWNLOAD_URL_PREFIX, 'https://github.com/tatheer583/nexora-downloads/releases/download/');
  assert.ok(core.compareSemver('1.0.0-preview.9', '1.0.0-preview.8') > 0);
});

test('profile removal clears session and persisted slots, leaves unrelated secrets and resets stale default', t => {
  const { db, ws, keys, backend } = fixture(t);
  const model = db.upsertUserModel(ws, { label:'Test', connector:'gemini_api', modelId:'fixture', isDefault:true });
  const name = 'um_key_' + model.id;
  db.upsertUserModel(ws, { ...model, secretKeyName: name });
  db.updateWorkspace(ws, {defaultConnector: model.connector, defaultModel: model.modelId});
  keys.setSecret(ws, name, 'old');
  keys.setSecret(ws, 'GEMINI_API_KEY', 'unrelated');
  const locked = new core.SecretStore(db, null);
  locked.setSecret(ws, name, 'session');
  assert.equal(locked.removeModelProfile('different-workspace', model.id), false);
  assert.equal(locked.getSecret(ws, name), 'session');
  assert.equal(locked.removeModelProfile(ws, model.id), true);
  assert.equal(locked.removeModelProfile(ws, model.id), false);
  assert.equal(locked.getSecret(ws, name), null);
  assert.equal(new core.SecretStore(db, backend, 'win32').getSecret(ws, name), null);
  assert.equal(keys.getSecret(ws, 'GEMINI_API_KEY'), 'unrelated');
  assert.equal(db.getWorkspace(ws).defaultConnector, 'offline_fixture');
});

test('failed profile deletion rolls back without losing session or persistent key', t => {
  const { db, ws, keys } = fixture(t);
  const model = db.upsertUserModel(ws, {label:'Test', connector:'openai_compatible', modelId:'fixture', baseUrl:'https://a.invalid', secretKeyName:'um_key_x', id:'x'});
  keys.setSecret(ws, model.secretKeyName, 'persistent');
  const memory = new core.SecretStore(db, null);
  memory.setSecret(ws, model.secretKeyName, 'session');
  assert.throws(() => db.upsertUserModel(ws, {...model, baseUrl:'https://b.invalid'}), /separate model/);
  assert.throws(() => db.upsertUserModel(ws, {...model, connector:'t3'}), /separate model/);
  db.conn.exec("CREATE TRIGGER stop_delete BEFORE DELETE ON user_ai_models BEGIN SELECT RAISE(ABORT, 'fixture failure'); END");
  assert.throws(() => memory.removeModelProfile(ws, model.id), /fixture failure/);
  assert.equal(keys.getSecret(ws, model.secretKeyName), 'persistent');
  assert.equal(memory.getSecret(ws, model.secretKeyName), 'session');
  assert.equal(db.getUserModel(ws, model.id).id, model.id);
});

test('ambiguous or shared legacy credentials require review', t => {
  const {db, ws, keys} = fixture(t);
  for (const id of ['one', 'two']) {
    db.upsertUserModel(ws, {id, label:id, modelId:'x', connector:'gemini_api', secretKeyName:'um_key_one'});
  }
  for (const id of ['one','two']) assert.throws(() => keys.removeModelProfile(ws, id), /ownership/);
  assert.equal(db.listUserModels(ws).length, 2);
});

test('Gemini discovery and generation use headers, reject redirects and isolate missing profile keys', async t => {
  const {keys, ws, request} = fixture(t);
  keys.setSecret(ws, 'GEMINI_API_KEY', 'fictional-value');
  const calls = [];
  const adapter = new core.DirectProviderAdapter('gemini_api', keys, async (url, opts) => {
    calls.push([url,opts]);
    return Response.json({models:[{name:'models/gemini-example'}],candidates:[{content:{parts:[{text:'ok'}]}}]});
  });
  assert.equal((await adapter.detect({workspaceId:ws})).ready, true);
  assert.equal((await adapter.start(request)).status, 'completed');
  assert.equal((await adapter.start(request,{profileId:'no-key'})).status,'failed');
  assert.equal(calls.length,2);
  for(const [url,opts] of calls) {
    assert.equal(new URL(url).search, '');
    assert.equal(opts.headers['x-goog-api-key'], 'fictional-value');
    assert.equal(opts.redirect,'error');
    assert.ok(!String(opts.body).includes('fictional-value'));
  }
});

test('custom provider will not inherit a workspace key, leak errors or replay a POST', async t => {
  const {keys, ws, request} = fixture(t);
  keys.setSecret(ws, 'CUSTOM_OPENAI_API_KEY', 'never-forward');
  const calls = [];
  const adapter = new core.OpenAiCompatibleAdapter(keys, async (url, opts) => {
    calls.push(opts);
    if (url.endsWith('/models')) throw Error('fixture-sensitive');
    return new Response('fixture-sensitive',{status:503});
  });
  const cfg = {workspaceId:ws, profileId:'fixture',baseUrl:'https://provider.invalid/v1'};
  const detected = await adapter.detect(cfg);
  const result = await adapter.start(request,cfg);
  assert.equal(result.status,'failed');
  assert.doesNotMatch(JSON.stringify([detected,result]),/fixture-sensitive|never-forward/);
  assert.equal(calls.length,2);
  for (const opts of calls) {
    assert.equal(opts.headers.authorization,undefined);
    assert.equal(opts.redirect,'error');
  }
});

test('provider endpoints reject embedded credentials, query, fragment and remote plaintext', () => {
  for(const check of [core.validateCustomProviderUrl,core.validateT3Endpoint,core.validateLocalEndpoint]) {
    for(const url of ['https://u:p@host.invalid','https://host.invalid/?key=x','https://host.invalid/#token','http://host.invalid']) {
      assert.throws(() => check(url));
    }
    assert.doesNotThrow(() => check('http://[::1]:11434'));
  }
  assert.throws(() => core.validateLocalEndpoint('https://external.invalid'));
});

test('Colab job is data only with an explicit field allowlist', t => {
  const {db,ws} = fixture(t);
  const service = new core.ColabIntegrationService(db, new core.UsageService(db));
  const {jobJson} = service.createManualJobPackage({workspaceId:ws, title:'Test', objective:'Synthetic',
    approvedFields:{nested:{token:'excluded'},market:{nested:'excluded'},sourceReferences:['https://example.invalid','https://example.invalid/?token=excluded']}});
  assert.doesNotMatch(jobJson,/excluded|nbformat|cell_type/);
  assert.deepEqual(JSON.parse(jobJson).approvedFields,{sourceReferences:['https://example.invalid']});
});

test('T3 custom profiles never borrow a shared token or another profile key', async t => {
  const {keys, db, ws} = fixture(t);
  keys.setSecret(ws, 't3_mcp_token', 'shared');
  keys.setSecret(ws, 'um_key_demo', 'dedicated');
  const seen = [];
  const adapter = new core.T3Adapter(db,keys,{async call(endpoint,token) {
    seen.push(token);
    return {tools:[]};
  }});
  for (const [name, expected] of [['',null], ['t3_mcp_token',null], ['um_key_demo','dedicated']]) {
    seen.length = 0;
    await adapter.detect({workspaceId:ws, endpoint:'https://remote.invalid', profileId:'demo', secretKeyName:name});
    assert.ok(seen.length);
    assert.ok(seen.every(token => token === expected));
  }
});

test('direct provider errors hide transport detail and never replay failed generation', async t => {
  const {keys, ws, request} = fixture(t);
  keys.setSecret(ws,'OPENAI_API_KEY','sensitive-test-input');
  let count = 0;
  const provider = new core.DirectProviderAdapter('openai_api', keys, async () => {
    count++;
    throw new Error('sensitive-test-input');
  });
  const result = await provider.start(request);
  assert.equal(count,1);
  assert.equal(result.status, 'failed');
  assert.doesNotMatch(JSON.stringify(result),/sensitive-test-input/);
});

test('job export rejects structured data hidden in free text fields', t => {
  const {db,ws} = fixture(t);
  const service = new core.ColabIntegrationService(db,new core.UsageService(db));
  assert.throws(() => service.createManualJobPackage({
    workspaceId:ws,title:'Synthetic',objective:{token:'fictional'},approvedFields:{}
  }),/Invalid job/);
});

test('clearWorkspaceMemory wipes session-only fallback secrets for deleted workspace only (F-SEC-01)', t => {
  const { db, ws } = fixture(t);
  const wsOther = db.createWorkspace({ name: 'Other', companyName: 'Other Co' }).id;
  const sessionStore = new core.SecretStore(db, null, 'linux');
  sessionStore.setSecret(ws, 'key_a', 'fictional-a');
  sessionStore.setSecret(ws, 'key_b', 'fictional-b');
  sessionStore.setSecret(wsOther, 'key_a', 'fictional-other');
  assert.equal(sessionStore.getSecret(ws, 'key_a'), 'fictional-a');

  sessionStore.clearWorkspaceMemory(ws);
  assert.equal(sessionStore.getSecret(ws, 'key_a'), null);
  assert.equal(sessionStore.getSecret(ws, 'key_b'), null);
  assert.equal(sessionStore.getSecret(wsOther, 'key_a'), 'fictional-other');
});
