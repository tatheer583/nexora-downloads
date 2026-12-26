import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const req = createRequire(import.meta.url);
const forgeConfig = req('../forge.config.cjs');

test('Desktop bundles are identical when built outside the Desktop working directory', t => {
  const root = path.resolve(import.meta.dirname, '..');
  // Stay beneath the existing install so the isolated build can resolve esbuild and React.
  const stage = fs.mkdtempSync(path.join(root, '.build-check-'));
  t.after(() => fs.rmSync(stage, { recursive: true, force: true }));
  for (const input of ['scripts/build.mjs', 'package.json', 'tsconfig.json', 'src']) {
    fs.cpSync(path.join(root, input), path.join(stage, input), { recursive: true });
  }
  execFileSync(process.execPath, [path.join(stage, 'scripts/build.mjs')], { cwd: root });
  for (const file of ['main/index.cjs', 'main/core-exports.mjs', 'preload/index.cjs', 'renderer/renderer.js']) {
    const read = base => fs.readFileSync(path.join(base, 'dist', file));
    assert.ok(read(root).equals(read(stage)), 'Directory-dependent bundle: ' + file);
  }
});

test('Windows installer retains Chromium notices and Desktop resources carry the reviewed legal files', () => {
  const { packagerConfig, makers } = forgeConfig;
  const root = path.resolve(import.meta.dirname, '..');
  const legal = ['LICENSE', 'NOTICE', '../THIRD_PARTY_NOTICES.md', '../COMMUNITY_LICENSE_SCOPE.md',
    '../TRADEMARKS.md', '../sbom-community.json'];
  assert.deepEqual(packagerConfig.extraResource, legal.map(p => path.resolve(root, p)));
  for (const file of packagerConfig.extraResource) assert.ok(fs.statSync(file).isFile());
  const squirrel = makers.find(m => m.name === '@electron-forge/maker-squirrel').config;
  assert.deepEqual(squirrel.additionalFiles, [{ src: 'LICENSES.chromium.html', target: 'lib\\net45' }]);
  assert.equal(squirrel.authors, req('../package.json').author);
});

test('CLI, Desktop, lock, SBOM and installer use the same release and sort above legacy 1.0.0', () => {
  const { version } = req('../package.json');
  assert.equal(req('../../CLI/package.json').version, version);
  assert.equal(req('../package-lock.json').packages[''].version, version);
  assert.equal(req('../../sbom-community.json').metadata.component.version, version);
  const { makers } = loadForgeWithVersion(undefined);
  const squirrel = makers.find(m => m.name === '@electron-forge/maker-squirrel').config;
  const deb = makers.find(m => m.name === '@electron-forge/maker-deb').config.options;
  assert.equal(squirrel.setupExe, 'NexoraAIDesktop-Setup-' + version + '-x64.exe');
  assert.equal(deb.version, version.split('-')[0]);
  // NuGet sees preview.8 as the stable version 1.0.0.
  const [major, minor, patch] = deb.version.split('.').map(Number);
  assert.ok(major > 1 || (major === 1 && (minor > 0 || patch > 0)));
});

function loadForgeWithVersion(ver) {
  const prev = process.env.NEXORA_RELEASE_VERSION;
  try {
    if (ver === undefined) delete process.env.NEXORA_RELEASE_VERSION;
    else process.env.NEXORA_RELEASE_VERSION = ver;
    delete req.cache[req.resolve('../forge.config.cjs')];
    return req('../forge.config.cjs');
  } finally {
    if (prev === undefined) delete process.env.NEXORA_RELEASE_VERSION;
    else process.env.NEXORA_RELEASE_VERSION = prev;
    delete req.cache[req.resolve('../forge.config.cjs')];
  }
}

test('Packaging exact 9-file allowlist blocks canaries, stray files, private repo records, DBs, keys, Git history, notebooks, and tests (F-PKG-01)', () => {
  const ignore = forgeConfig.packagerConfig.ignore;
  assert.equal(typeof ignore, 'function');

  // Exact allowed directories and 9 runtime files
  const allowed = [
    '/',
    '/assets',
    '/dist',
    '/dist/main',
    '/dist/preload',
    '/dist/renderer',
    '/package.json',
    '/assets/icon.ico',
    '/assets/icon.png',
    '/dist/main/core-exports.mjs',
    '/dist/main/index.cjs',
    '/dist/preload/index.cjs',
    '/dist/renderer/index.html',
    '/dist/renderer/renderer.js',
    '/dist/renderer/styles.css',
  ];
  for (const p of allowed) {
    assert.equal(ignore(p), false, `Expected exact allowlist to include ${p}`);
  }

  // Blocked sensitive, non-runtime, AND stray unexpected paths inside dist/ and assets/
  const mustBlock = [
    '/.env',
    '/.env.local',
    '/dist/.env',
    '/dist/canary.db',
    '/dist/secret.pem',
    '/dist/private.key',
    '/dist/certificate.pfx',
    '/assets/credentials.json',
    '/assets/../Clients/example.json',
    '/dist/.ssh/id_rsa',
    '/assets/client_secret_test.json',
    '/dist/cache.sqlite3-wal',
    '/dist/company-outputs.ipynb',
    '/dist/unexpected.json',
    '/dist/notes.txt',
    '/assets/other.csv',
    '/src/main/index.ts',
    '/tests/accounting.test.mjs',
    '/scripts/build.mjs',
    '/Clients/Leads/us.json',
    '/Finance/ledger.json',
    '/Reports/CEO.md',
    '/.git/config',
  ];
  for (const p of mustBlock) {
    assert.equal(ignore(p), true, `Expected exact allowlist to exclude ${p}`);
  }
});

test('Debian maker derives ordered control version/revision and rejects invalid release strings', () => {
  const validCases = [
    ['1.0.0', { version: '1.0.0', revision: '1' }],
    ['1.0.0-preview.9', { version: '1.0.0', revision: '1~preview.9' }],
    ['1.0.0-preview.9-r1', { version: '1.0.0', revision: '1~preview.9+r1' }],
    ['1.0.0-preview.10', { version: '1.0.0', revision: '1~preview.10' }],
    ['2.3.4-rc.1-hotfix.2', { version: '2.3.4', revision: '1~rc.1+hotfix.2' }],
  ];
  for (const [input, expected] of validCases) {
    const cfg = loadForgeWithVersion(input);
    const debMaker = cfg.makers.find((m) => m.name === '@electron-forge/maker-deb');
    assert.equal(debMaker.config.options.version, expected.version);
    assert.equal(debMaker.config.options.revision, expected.revision);
  }
  for (const bad of ['1.0', '01.0.0', '1.0.0-01', ' 1.0.0', '1.0.0 ', '1.0.0+meta', '1.0.0-bad_char', '1.0.0-' + 'a'.repeat(95)]) {
    assert.throws(() => loadForgeWithVersion(bad), /Invalid Debian release version/, `Expected rejection for "${bad}"`);
  }
});

test('verify-package.mjs enforces exact 9-file allowlist and pack-linux-release.mjs uses standalone PNG icon (F-PKG-01, F-PKG-03)', () => {
  const verifySrc = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'scripts', 'verify-package.mjs'), 'utf8');
  assert.match(verifySrc, /EXPECTED_ASAR_FILES/);
  assert.match(verifySrc, /Missing required allowlisted entry/);
  assert.match(verifySrc, /!EXPECTED_ASAR_FILES\.has\(f\)/);

  const linuxPackSrc = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'scripts', 'pack-linux-release.mjs'), 'utf8');
  assert.match(linuxPackSrc, /nexora-ai-desktop\.png/);
  assert.match(linuxPackSrc, /Icon=\$\{DIR\}\/nexora-ai-desktop\.png/);
  assert.doesNotMatch(linuxPackSrc, /Icon=\$\{DIR\}\/resources\/app\.asar/);
});
