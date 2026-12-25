import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AutoUpdaterService, TRUSTED_DOWNLOAD_URL_PREFIX, compareSemver, evaluateUpdateManifest,
} from '../dist/main/core-exports.mjs';

const installed = '1.0.0-preview.8';
const next = '1.0.0-preview.9';
const payload = Buffer.from('synthetic preview fixture');
const digest = data => crypto.createHash('sha256').update(data).digest('hex');

function manifest(version = next, bytes = payload) {
  const tag = 'v' + version;
  const base = TRUSTED_DOWNLOAD_URL_PREFIX + tag + '/';
  const filenames = {
    'windows-x64': 'NexoraAIDesktop-Setup-' + version + '-x64.exe',
    'linux-x64-deb': 'NexoraAIDesktop-' + version + '-linux-amd64.deb',
    'linux-x64-tarball': 'NexoraAIDesktop-' + version + '-linux-x64.tar.gz',
    'cli-windows-zip': 'nexora-cli-' + version + '.zip',
    'cli-unix-tarball': 'nexora-cli-' + version + '.tar.gz',
  };
  return {
    schemaVersion: 1, product: 'Nexora AI', channel: 'preview', latestVersion: version, tag,
    releasedAt: '2026-12-25', checksumsUrl: base + 'SHA256SUMS.txt',
    releaseNotesUrl: 'https://github.com/tatheer583/nexora-downloads/releases/tag/' + tag,
    platforms: Object.fromEntries(Object.entries(filenames).map(([platform, fileName]) => [platform, {
      fileName, downloadUrl: base + fileName, sizeBytes: bytes.length, sha256: digest(bytes), signed: false,
    }])),
  };
}

function config(t) {
  const updatesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-update-fixture-'));
  t.after(() => fs.rmSync(updatesDir, { recursive:true, force:true }));
  return { currentVersion:installed, updatesDir, platformOverride:'windows-x64' };
}

test('Offline mode refuses live feed, download and installer paths', async t => {
  const opts = config(t);
  const service = new AutoUpdaterService({
    ...opts, onQuitForInstall: () => assert.fail('No installation allowed'),
    onRevealPath: () => assert.fail('No external application allowed'),
  });
  service.startBackgroundChecks();
  assert.equal((await service.checkForUpdates()).status, 'idle');
  assert.equal((await service.checkForUpdates(false, manifest())).verifiedSha256, null);
  assert.equal((await service.downloadUpdate()).status, 'error');
  assert.equal(service.installDownloadedUpdate().launched, false);
  assert.deepEqual(fs.readdirSync(opts.updatesDir), []);
  service.stop();
});

test('Manifest contract binds package, platform, tag, origin and checksum metadata', () => {
  const doc = manifest();
  for (const key of Object.keys(doc.platforms)) {
    const checked = evaluateUpdateManifest(installed, doc, key);
    assert.equal(checked.trusted, true);
    assert.equal(checked.updateAvailable, true);
    assert.equal(evaluateUpdateManifest(next, doc, key).updateAvailable, false);
    assert.equal(evaluateUpdateManifest('1.0.0', doc, key).updateAvailable, false);
  }
  assert.ok(compareSemver('1.0.0-preview.10', next) > 0);
  for (const replace of [
    { product:'other' }, { schemaVersion:2 }, { latestVersion:'1.0.0-preview..1' },
    { latestVersion:42 }, { tag:'v0.0.1' }, { platforms:{} },
    { releaseNotesUrl:'https://example.invalid' }, { checksumsUrl:'https://example.invalid' },
  ]) {
    assert.equal(evaluateUpdateManifest(installed, {...doc,...replace}, 'windows-x64').trusted, false);
  }
  const asset = doc.platforms['windows-x64'];
  for (const replace of [
    {downloadUrl:'https://example.invalid/asset'},
    {downloadUrl:asset.downloadUrl + '?private=fictional'},
    {downloadUrl:TRUSTED_DOWNLOAD_URL_PREFIX + 'wrong/' + asset.fileName},
    {fileName:'../unrelated.exe'}, {sizeBytes:-1}, {sha256:'bad'}, {signed:'false'},
  ]) {
    const rejected = manifest();
    Object.assign(rejected.platforms['windows-x64'],replace);
    assert.equal(evaluateUpdateManifest(installed,rejected,'windows-x64').trusted,false);
  }
});

test('Fixture staging validates actual bytes and rejects stale checks or interrupted transfers', async t => {
  const opts = config(t);
  const bytes = Buffer.from(payload);
  bytes[0] ^= 1;
  for (const fixtureBytes of [() => bytes, () => payload.subarray(1), () => { throw Error('interrupted'); }]) {
    const service = new AutoUpdaterService({...opts, fixtureBytes});
    await service.checkForUpdates(false,manifest());
    assert.equal((await service.downloadUpdate()).status,'error');
    assert.equal(service.getState().verifiedSha256,null);
    assert.deepEqual(fs.readdirSync(opts.updatesDir),[]);
  }
  const service = new AutoUpdaterService({...opts,fixtureBytes:() => payload});
  await service.checkForUpdates(false,manifest());
  await service.checkForUpdates(false,{...manifest(),product:'another product'});
  assert.equal((await service.downloadUpdate()).status,'error');
  assert.deepEqual(fs.readdirSync(opts.updatesDir),[]);
});

test('Local staging restores a prior verified fixture after tampering, never an installed app', async t => {
  const opts = config(t);
  for (const platformOverride of ['windows-x64','linux-x64-deb','linux-x64-tarball']) {
    let bytes = payload;
    const service = new AutoUpdaterService({...opts,platformOverride, fixtureBytes:() => bytes});
    await service.checkForUpdates(false,manifest());
    const first = await service.downloadUpdate();
    assert.deepEqual(fs.readFileSync(first.downloadedPath),payload);
    assert.equal(first.verifiedSha256,digest(payload).toUpperCase());
    assert.equal(service.installDownloadedUpdate().launched,false);
    bytes = Buffer.from('another synthetic package');
    await service.checkForUpdates(false,manifest('1.0.0-preview.10',bytes));
    const second = await service.downloadUpdate();
    assert.notEqual(first.downloadedPath,second.downloadedPath);
    const tampered = Buffer.from(bytes);
    tampered[0] ^= 1;
    fs.writeFileSync(second.downloadedPath,tampered);
    assert.equal(service.installDownloadedUpdate().launched,false);
    assert.equal(service.getState().status,'error');
    assert.equal(service.getState().downloadedPath,null);
    const restored = service.rollbackStagedFixture();
    assert.equal(restored.downloadedPath,first.downloadedPath);
    assert.deepEqual(fs.readFileSync(restored.downloadedPath),payload);
    assert.equal(restored.currentVersion,installed);
    assert.equal(restored.installCommand,null);
    await service.checkForUpdates(false,manifest('1.0.0-preview.10',bytes));
    await service.downloadUpdate();
    fs.writeFileSync(first.downloadedPath,tampered);
    assert.equal(service.rollbackStagedFixture().status,'error');
  }
});
