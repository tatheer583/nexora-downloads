import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AntigravityAcpAdapter, ClaudeCodeAdapter, CodexCliAdapter, OpenAiCompatibleAdapter,
  T3Adapter, ColabIntegrationService, DesktopDatabase, DirectProviderAdapter, UsageService,
  detectAllConnectors, launchInteractiveCliLogin, resolveSingleRoute,
} from '../dist/main/core-exports.mjs';

const prompt = {workspaceId:'synthetic', model:'local-fixture', prompt:'synthetic context',
  runId:'run', stepId:'step', clientRequestId:'offline-check', accessMode:'supervised'};
const neverRead = new Proxy({}, {get() { throw new Error('Unexpected credential read'); }});

test('passive discovery and default remote routes cannot use saved credentials or launch', async () => {
  const status = await detectAllConnectors('synthetic',neverRead,{
    openai_compatible:{endpoint:'https://example.invalid'},
  });
  assert.equal(status.local_ollama.tested,false);
  assert.equal(status.offline_fixture.ready,true);
  for (const [connector, check] of Object.entries(status)) {
    if (['offline_fixture','local_ollama'].includes(connector)) continue;
    assert.equal(check.tested,false);
    assert.equal(check.ready,false);
    assert.equal(check.status,'disconnected');
    const decision = resolveSingleRoute({requestedConnector:connector,requestedModel:'mock',
      connectionStatus:{[connector]:{ready:true,status:'ready'}}});
    assert.equal(decision.blocked,true);
    assert.match(decision.reason,/HOLD/);
  }
  const config = { workspaceId:'synthetic',endpoint:'https://example.invalid',secretKeyName:'fake' };
  for (const adapter of [
    new AntigravityAcpAdapter(), new ClaudeCodeAdapter(), new CodexCliAdapter(),
    new OpenAiCompatibleAdapter(neverRead), new T3Adapter({},neverRead),
    ...['gemini_api','openai_api','anthropic_api'].map(id => new DirectProviderAdapter(id,neverRead)),
  ]) {
    const check = await adapter.detect(config);
    assert.equal(check.ready,false);
    assert.match(check.detail,/HOLD/);
    assert.deepEqual(await adapter.listModels(config),[]);
    const start = await adapter.start(prompt,config);
    assert.equal(start.status,'failed');
    assert.match(start.error,/HOLD/);
  }
  for (const cmd of ['claude','codex']) assert.equal(launchInteractiveCliLogin(cmd,['login']).launched,false);
});

test('no default MCP process, data-only Colab exchange remains available', async t => {
  const db = new DesktopDatabase(':memory:');
  t.after(() => db.close());
  const ws = db.ensureDefaultWorkspace();
  const service = new ColabIntegrationService(db,new UsageService(db));
  const env = await service.connectLiveMcp(ws.id);
  assert.equal(env.mcpConnected,false);
  assert.equal(env.manualFallbackReady,true);
  assert.match(env.lastError,/HOLD/);
  assert.deepEqual(env.discoveredTools,[]);
  await assert.rejects(service.callMcpTool(ws.id,'example'),/HOLD/);
});

test('Ollama synthetic transport checks local model metadata before prompts and accounts usage', async () => {
  const calls = [];
  const adapter = new DirectProviderAdapter('local_ollama',neverRead,async (url, init) => {
    calls.push({url, init});
    if (url.endsWith('/api/tags')) return Response.json({models:[
      {name:'local-fixture'},{name:'hosted:cloud'},{name:'alias',remote_host:'https://example.invalid'}
    ]});
    if (url.endsWith('/api/show')) return Response.json({details:{family:'synthetic'}});
    return Response.json({message:{content:'synthetic response'},prompt_eval_count:6,eval_count:2});
  });
  const cfg = {baseUrl:'http://127.0.0.1:11434'};
  const check = await adapter.detect(cfg);
  assert.deepEqual(check.models.map(m => m.id), ['local-fixture']);
  const answer = await adapter.start(prompt,cfg);
  assert.equal(answer.status,'completed');
  assert.equal(answer.output,'synthetic response');
  assert.equal(answer.usage.totalTokens,8);
  assert.deepEqual(calls.map(c => new URL(c.url).pathname), ['/api/tags','/api/show','/api/chat']);
  assert.ok(calls.every(c => c.init.redirect === 'error' && new URL(c.url).hostname === '127.0.0.1'));
  assert.deepEqual(JSON.parse(calls[1].init.body),{model:prompt.model});
  assert.equal(JSON.parse(calls[2].init.body).messages.at(-1).content,prompt.prompt);
});

test('Ollama rejects remote hosts, cloud tags, cloud aliases, unknown metadata and blank output', async () => {
  const calls = [];
  const adapter = new DirectProviderAdapter('local_ollama',neverRead,async (url,init) => {
    calls.push(url);
    if (url.endsWith('/api/chat')) return Response.json({message:{content:' '}});
    const model = JSON.parse(init.body).model;
    if (model === 'unknown') return Response.json({});
    return Response.json({details:{family:'synthetic'},remote_model:model === 'alias' ? 'remote' : null});
  });
  assert.equal((await adapter.start(prompt,{baseUrl:'https://example.invalid'})).status,'failed');
  assert.equal((await adapter.start({...prompt,model:'fixture:cloud'})).status,'failed');
  assert.equal(calls.length,0);
  for(const model of ['alias','unknown']) {
    assert.equal((await adapter.start({...prompt,model})).status,'failed');
  }
  assert.ok(calls.every(url => url.endsWith('/api/show')));
  assert.equal((await adapter.start(prompt)).status,'failed');
  assert.equal(calls.filter(url=>url.endsWith('/api/chat')).length,1);
});

test('Renderer UI discloses HOLD posture, offers Local Ollama in onboarding, and guards workflow resume (F-UI-01, F-UI-02, F-SCHED-01)', () => {
  const compDir = path.resolve(import.meta.dirname, '..', 'src', 'renderer', 'components');
  const primary = fs.readFileSync(path.join(compDir, 'PrimaryViews.tsx'), 'utf8');
  const onboarding = fs.readFileSync(path.join(compDir, 'OnboardingWizard.tsx'), 'utf8');
  const ops = fs.readFileSync(path.join(compDir, 'OperationsViews.tsx'), 'utf8');
  const biz = fs.readFileSync(path.join(compDir, 'BusinessViews.tsx'), 'utf8');

  // F-UI-01: ChatView only marks local_ollama live (never held API-key or T3 profiles)
  assert.match(primary, /const isLocalOllama = um\.connector === 'local_ollama'/);
  assert.match(primary, /live:\s*isLocalOllama/);
  // F-UI-02: WorkflowView checks activeRun.workflowId and catches resume errors
  assert.match(primary, /Boolean\(activeRun\.workflowId\)/);
  assert.match(primary, /await onResumeRun\(activeRun\.id[\s\S]*?catch\s*\(/);
  // Onboarding offers Local Ollama and explicitly marks external routes HOLD
  assert.match(onboarding, /local_ollama/);
  assert.match(onboarding, /On HOLD in Community Preview/);
  // ConnectionsView defaults to local_ollama and badges held providers
  assert.match(ops, /useState<string>\('local_ollama'\)/);
  assert.match(ops, /t\.connector !== 'local_ollama' \? ' \(HOLD\)' : ''/);
  // BusinessViews labels scheduling manual-only and updater offline/HOLD
  assert.match(biz, /Scheduling Preferences \(Manual Execution Only\)/);
  assert.match(biz, /Offline Mode \(Live Updates on HOLD\)/);
});
