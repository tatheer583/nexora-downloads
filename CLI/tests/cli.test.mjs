import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';

const CLI_BIN = path.resolve(import.meta.dirname, '..', 'dist', 'nexora.mjs');

function execCli(args) {
  return execFileSync(process.execPath, [CLI_BIN, ...args], {
    encoding: 'utf8',
    timeout: 15000,
  });
}

test('Nexora CLI end-to-end: --version, help, init, doctor, agents, run --demo, status, usage --fixture', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-cli-test-'));
  const dbPath = path.join(tmpDir, 'cli-test.db');
  try {
    // 1. --version & help
    const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', 'package.json'), 'utf8'));
    const expectedVersion = (process.env.NEXORA_RELEASE_VERSION || pkg.version).trim();
    const ver = execCli(['--version']).trim();
    assert.equal(ver, `nexora ${expectedVersion}`);
    const help = execCli(['help']);
    assert.match(help, /nexora init/);
    assert.match(help, /nexora doctor/);
    assert.match(help, /colab status .*JSON exchange status .*live Colab MCP on HOLD/);
    assert.match(help, /nexora license/);
    assert.match(help, /nexora update --check/);

    // 2. init
    const initJson = JSON.parse(execCli(['init', '--company', 'Demo Labs', '--db', dbPath, '--json']));
    assert.equal(initJson.initialized, true);
    assert.equal(initJson.employeesSeeded, 13);
    assert.equal(initJson.autoSend, false);

    // 3. doctor (passive local status — zero network probes)
    const docText = execCli(['doctor', '--db', dbPath]);
    assert.match(docText, /passive local status/i);
    const docJson = JSON.parse(execCli(['doctor', '--db', dbPath, '--json']));
    assert.equal(docJson.sqliteIntegrityOk, true);
    assert.equal(docJson.connectors.codex_probe.status, 'disconnected');
    assert.equal(docJson.connectors.offline_fixture.ready, true);

    // 4. agents list & activate
    const agents = JSON.parse(execCli(['agents', '--db', dbPath, '--json']));
    assert.equal(agents.length, 13);
    assert.equal(agents.every((a) => a.active === false), true);
    const act = JSON.parse(execCli(['agents', 'activate', 'Opportunity Researcher', '--db', dbPath, '--json']));
    assert.equal(act.active, true);

    // 5. run --demo (Dubai restaurant fixture)
    const demo = JSON.parse(execCli(['run', '--demo', '--db', dbPath, '--json']));
    assert.equal(demo.postedCount, 1);
    assert.equal(demo.prospectCount, 1);
    assert.equal(demo.pendingDraftsCount, 1);
    assert.equal(demo.externalMessagesSent, 0);

    // 6. status
    const st = JSON.parse(execCli(['status', '--db', dbPath, '--json']));
    assert.equal(st.opportunities.postedOpen, 1);
    assert.equal(st.opportunities.prospects, 1);
    assert.equal(st.proposals.pendingApproval, 1);

    // 7. usage --fixture (exact 8-event accounting acceptance fixture)
    const usg = JSON.parse(execCli(['usage', '--fixture', '--db', dbPath, '--json']));
    assert.equal(usg.nexoraRuns.knownTokens, 4250);
    assert.equal(usg.nexoraRuns.byModel[0].model, 'B');
    assert.equal(usg.nexoraRuns.byModel[0].knownTokens, 2500);
    assert.equal(usg.providerTotals.bySourceAndModel[0].knownTokens, 9000);
    assert.equal(usg.colabRuntime.totalMinutes, 12);

    // 8. community capabilities & update --check (local manifest fixture)
    const lic = JSON.parse(execCli(['license', '--db', dbPath, '--json']));
    assert.equal(lic.valid, true);
    assert.equal(lic.tier, 'community_preview');

    const manifestFile = path.join(tmpDir, 'update-manifest.json');
    fs.writeFileSync(
      manifestFile,
      JSON.stringify({
        schemaVersion: 1,
        product: 'Nexora AI',
        channel: 'stable',
        latestVersion: '9.9.9',
        tag: 'v9.9.9',
        releasedAt: '2026-12-25',
        releaseNotesUrl: 'https://github.com/tatheer583/nexora-downloads/releases/tag/v9.9.9',
        checksumsUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v9.9.9/SHA256SUMS.txt',
        platforms: {
          'cli-windows-zip': {
            fileName: 'nexora-cli-9.9.9.zip',
            downloadUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v9.9.9/nexora-cli-9.9.9.zip',
            sizeBytes: 45000,
            sha256: 'A'.repeat(64),
            signed: false,
          },
          'cli-unix-tarball': {
            fileName: 'nexora-cli-9.9.9.tar.gz',
            downloadUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v9.9.9/nexora-cli-9.9.9.tar.gz',
            sizeBytes: 44000,
            sha256: 'B'.repeat(64),
            signed: false,
          },
        },
      }),
      'utf8',
    );
    assert.throws(() => execCli(['update', '--apply', '--manifest', manifestFile]));
    assert.throws(() => execCli(['update', '--check', '--manifest', 'https://example.invalid/feed.json']));
    const upd = JSON.parse(execCli(['update', '--check', '--manifest', manifestFile, '--db', dbPath, '--json']));
    assert.equal(upd.trusted, true);
    assert.equal(upd.updateAvailable, true);
    assert.equal(upd.latestVersion, '9.9.9');

    // 9. Pluggable AI models CRUD (add, list, disable, enable, remove) + F-CLI-01 workspace default sync
    const addedOllama = JSON.parse(
      execCli([
        'models', 'add',
        '--connector', 'local_ollama',
        '--model', 'qwen2.5:7b',
        '--base-url', 'http://127.0.0.1:11434',
        '--label', 'Local Ollama',
        '--default',
        '--db', dbPath, '--json',
      ]),
    );
    assert.equal(addedOllama.connector, 'local_ollama');
    assert.equal(addedOllama.isDefault, true);
    // Verify --default synced workspace default_connector/default_model
    const checkDb = new DatabaseSync(dbPath);
    const wsRow = checkDb.prepare('SELECT default_connector, default_model FROM workspaces LIMIT 1').get();
    checkDb.close();
    assert.equal(wsRow.default_connector, 'local_ollama');
    assert.equal(wsRow.default_model, 'qwen2.5:7b');

    const addedCustom = JSON.parse(
      execCli([
        'models', 'add',
        '--connector', 'openai_compatible',
        '--model', 'deepseek/deepseek-r1',
        '--base-url', 'https://openrouter.ai/api/v1',
        '--label', 'OpenRouter',
        '--db', dbPath, '--json',
      ]),
    );
    assert.equal(addedCustom.hasSecret, false);
    assert.throws(() => execCli(['models', 'add', '--api-key', 'fictional', '--db', dbPath]));

    const listed = JSON.parse(execCli(['models', 'list', '--db', dbPath, '--json']));
    assert.equal(listed.length, 2);

    const disabled = JSON.parse(execCli(['models', 'disable', addedCustom.id, '--db', dbPath, '--json']));
    assert.equal(disabled.enabled, false);

    const removed = JSON.parse(execCli(['models', 'remove', addedCustom.id, '--db', dbPath, '--json']));
    assert.equal(removed.removed, true);
    assert.equal(removed.providerRevoked, false);
    assert.equal(removed.signedOut, false);
    assert.equal(JSON.parse(execCli(['models', 'list', '--db', dbPath, '--json'])).length, 1);

    // 10. Google Colab status (honest HOLD wording) + job JSON export + workflows + approvals
    const colabText = execCli(['colab', 'status', '--db', dbPath]);
    assert.match(colabText, /On HOLD/i);
    const colabStatus = JSON.parse(execCli(['colab', 'status', '--db', dbPath, '--json']));
    assert.equal(colabStatus.manualFallbackReady, true);
    const nbOut = path.join(tmpDir, 'heavy-job.json');
    const colabExp = JSON.parse(execCli(['colab', 'export', '--runtime', 't4', '--title', 'GPU Batch', '--out', nbOut, '--db', dbPath, '--json']));
    assert.equal(colabExp.exported, true);
    assert.equal(fs.existsSync(nbOut), true);
    const job = JSON.parse(fs.readFileSync(nbOut, 'utf8'));
    assert.equal(job.jobId, colabExp.jobId);
    assert.equal(job.cells, undefined);
    assert.throws(() => execCli(['colab', 'export', '--out', nbOut, '--db', dbPath]));
    assert.equal(JSON.parse(fs.readFileSync(nbOut, 'utf8')).jobId, job.jobId);

    const wfs = JSON.parse(execCli(['workflows', '--db', dbPath, '--json']));
    assert.ok(wfs.length >= 1);
    const wfRun = JSON.parse(execCli(['workflows', 'run', wfs[0].id, '--input', 'Audit SaaS pipeline', '--db', dbPath, '--json']));
    assert.equal(wfRun.workflowId, wfs[0].id);
    assert.ok(wfRun.steps.length >= 2);
    const appr = JSON.parse(execCli(['approvals', '--db', dbPath, '--json']));
    assert.equal(appr.pendingCount, 1);

    // 11. Company profile auto-fill & activity log tail
    const comp = JSON.parse(
      execCli([
        'company',
        '--name', 'Acme Labs',
        '--description', 'Software studio building websites and SaaS for UAE and UK clients. https://acme.example',
        '--auto-fill',
        '--db', dbPath, '--json',
      ]),
    );
    assert.equal(comp.companyName, 'Acme Labs');
    assert.equal(comp.website, 'https://acme.example');
    const reopened = JSON.parse(execCli(['company', '--db', dbPath, '--json']));
    assert.deepEqual(reopened, { ...comp, updated: false });
    const actLog = JSON.parse(execCli(['activity', '--limit', '10', '--db', dbPath, '--json']));
    assert.ok(Array.isArray(actLog) && actLog.length >= 1);

  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI release rejects a stale bundle and unsafe archive paths', () => {
  const script = path.resolve(import.meta.dirname, '../scripts/pack-release.mjs');
  for (const [version, reason] of [
    ['../bad', /Invalid CLI release version/],
    [execCli(['--version']).trim() === 'nexora 0.0.0' ? '0.0.1' : '0.0.0', /version mismatch/],
  ]) {
    assert.throws(() => execFileSync(process.execPath, [script], {
      env: { ...process.env, NEXORA_RELEASE_VERSION: version }, stdio: 'pipe',
    }), reason);
  }
});

test('CLI archives are repeatable, include the exact notices and preserve executable modes', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const version = execCli(['--version']).trim().split(' ')[1];
  function pack() {
    execFileSync(process.execPath, ['scripts/pack-release.mjs'], { cwd: root, stdio: 'pipe' });
    return ['zip', 'tar.gz'].map(ext => fs.readFileSync(path.join(root, 'out', `nexora-cli-${version}.${ext}`)));
  }
  const [zip, gz] = pack();
  assert.deepEqual(pack(), [zip, gz]);
  const expected = {
    LICENSE: 'LICENSE', NOTICE: 'NOTICE', 'NOTICE-Desktop': '../Desktop/NOTICE',
    'COMMUNITY_LICENSE_SCOPE.md': '../COMMUNITY_LICENSE_SCOPE.md',
    'TRADEMARKS.md': '../TRADEMARKS.md', 'THIRD_PARTY_NOTICES.md': '../THIRD_PARTY_NOTICES.md',
    'nexora.mjs': 'dist/nexora.mjs', 'nexora.cmd': 'dist/nexora.cmd',
    nexora: null, 'README.txt': null,
  };
  const tar = zlib.gunzipSync(gz);
  // Compare both containers independently, including ZIP central-directory modes.
  const files = new Map();
  const mode = name => ['nexora', 'nexora.mjs'].includes(name) ? 0o755 : 0o644;
  for (let pos = 0; tar[pos] !== 0;) {
    const name = tar.toString('ascii', pos, pos + 100).split('\0')[0];
    assert.equal(tar.toString('ascii', pos + 257, pos + 263), 'ustar\0');
    assert.equal(parseInt(tar.toString('ascii', pos + 100, pos + 108), 8), mode(name));
    const size = parseInt(tar.toString('ascii', pos + 124, pos + 136), 8);
    assert.ok(!files.has(name));
    files.set(name, tar.subarray(pos + 512, pos + 512 + size));
    pos += 512 + Math.ceil(size / 512) * 512;
  }
  assert.deepEqual([...files.keys()].sort(), Object.keys(expected).sort());
  for (const [name, file] of Object.entries(expected)) {
    if (!file) continue;
    const src = fs.readFileSync(path.resolve(root, file), 'utf8');
    assert.equal(files.get(name).toString(), file.startsWith('dist/') ? src : src.replace(/\r\n/g, '\n'));
  }
  assert.match(files.get('nexora').toString(), /^#!\/usr\/bin\/env bash\n/);
  assert.ok(files.get('README.txt').toString().includes(`v${version}\n`));
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), files.size);
  for (let pos = zip.readUInt32LE(zip.length - 6); pos < zip.length - 22;) {
    assert.equal(zip.readUInt32LE(pos), 0x02014b50);
    const nameLength = zip.readUInt16LE(pos + 28);
    const name = zip.toString('ascii', pos + 46, pos + 46 + nameLength);
    assert.equal(zip.readUInt16LE(pos + 40), 0o100000 | mode(name));
    const start = zip.readUInt32LE(pos + 42) + 30 + nameLength;
    const data = zlib.inflateRawSync(zip.subarray(start, start + zip.readUInt32LE(pos + 20)));
    assert.equal(zlib.crc32(data), zip.readUInt32LE(pos + 16));
    assert.deepEqual(data, files.get(name));
    files.delete(name);
    pos += 46 + nameLength;
  }
  assert.equal(files.size, 0);
});
