import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');

const FORBIDDEN_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/,
  /ghp_[a-zA-Z0-9]{20,}/,
  /github_pat_[a-zA-Z0-9_]{20,}/,
  /AIzaSy[a-zA-Z0-9_-]{20,}/,
  /nexora-downloads\.waqar-ahmed/i,
  /TabX[\\/]CRM/i,
  /\.sqlite3/i,
];

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

test('dist build output contains all required public files and assets', () => {
  const required = [
    'index.html',
    '404.html',
    'favicon.svg',
    'releases.json',
    'community-manifest.json',
    'update-manifest.json',
    'install.ps1',
    'install.sh',
    'robots.txt',
    'sitemap.xml',
    '.nojekyll',
    path.join('screenshots', 'desktop-onboarding.png'),
    path.join('screenshots', 'desktop-workspace-chat.png'),
    path.join('screenshots', 'desktop-models-hub.png'),
    path.join('screenshots', 'desktop-colab-mcp.png'),
    path.join('screenshots', 'desktop-workflow.png'),
    path.join('screenshots', 'desktop-security-updates.png'),
  ];
  for (const rel of required) {
    const full = path.join(DIST, rel);
    assert.ok(fs.existsSync(full), `Missing built file: ${rel}`);
    if (rel !== '.nojekyll') {
      assert.ok(fs.statSync(full).size > 0, `Built file is empty: ${rel}`);
    }
  }
});

test('index.html and 404.html use /nexora-downloads/ subpath assets and SEO metadata', () => {
  const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  assert.match(indexHtml, /\/nexora-downloads\/assets\//, 'Vite assets must resolve under /nexora-downloads/assets/');
  assert.match(indexHtml, /\/nexora-downloads\/favicon\.svg/, 'Favicon must resolve under /nexora-downloads/');
  assert.match(indexHtml, /<meta property="og:title"/, 'Open Graph title tag missing');
  assert.match(indexHtml, /<link rel="canonical" href="https:\/\/tatheer583\.github\.io\/nexora-downloads\/"/, 'Canonical URL missing');
  assert.match(indexHtml, /Nexora AI/, 'Title/brand missing');

  const notFoundHtml = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
  assert.match(notFoundHtml, /404/, '404 marker missing');
  assert.match(notFoundHtml, /\/nexora-downloads\//, '404 page must link back to /nexora-downloads/');
});

test('releases.json schema, checksums, and platform honesty rules pass', () => {
  const releases = JSON.parse(fs.readFileSync(path.join(DIST, 'releases.json'), 'utf8'));
  assert.equal(releases.product, 'Nexora AI');
  assert.equal(releases.company, 'Nexora Digital Labs');
  assert.match(releases.tag, /^v\d+\.\d+\.\d+/);
  assert.match(releases.releaseDate, /^\d{4}-\d{2}-\d{2}$/);

  const winX64 = releases.desktop['windows-x64'];
  assert.equal(winX64.available, true);
  assert.match(winX64.downloadUrl, /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\//);
  assert.match(winX64.sha256, /^[A-F0-9]{64}$/);
  assert.ok(winX64.sizeBytes > 10_000_000, 'Desktop installer size should reflect real binary size');

  // Unavailable desktop builds must honestly have available: false and downloadUrl: null
  for (const key of ['windows-arm64', 'macos', 'linux']) {
    const item = releases.desktop[key];
    if (!item.available) {
      assert.equal(item.downloadUrl, null, `${key} unavailable build must not carry a fake download URL`);
      assert.equal(item.sha256, null, `${key} unavailable build must not carry a fake SHA-256`);
    }
  }

  // CLI manifest must never falsely claim npm is published unless true
  assert.equal(releases.cli.npmPublished, false);
  assert.match(releases.cli.windowsZip.sha256, /^[A-F0-9]{64}$/);
  assert.match(releases.cli.unixTarball.sha256, /^[A-F0-9]{64}$/);

  // Install scripts must match releases.json version & SHA-256 exactly
  const ps1 = fs.readFileSync(path.join(DIST, 'install.ps1'), 'utf8');
  const sh = fs.readFileSync(path.join(DIST, 'install.sh'), 'utf8');
  assert.ok(ps1.includes(`$Version = '${releases.cli.version}'`), 'install.ps1 version mismatch');
  assert.ok(ps1.includes(releases.cli.windowsZip.sha256), 'install.ps1 SHA-256 mismatch');
  assert.ok(sh.includes(`VERSION="${releases.cli.version}"`), 'install.sh version mismatch');
  assert.ok(sh.includes(releases.cli.unixTarball.sha256), 'install.sh SHA-256 mismatch');

  // Community manual manifest must match releases.json & enforce trusted HTTPS GitHub Releases origin
  const community = JSON.parse(fs.readFileSync(path.join(DIST, 'community-manifest.json'), 'utf8'));
  assert.equal(community.latestVersion, releases.latestVersion);
  assert.equal(community.tag, releases.tag);
  assert.equal(community.platforms['windows-x64'].sha256, winX64.sha256);
  assert.equal(community.platforms['windows-x64'].sizeBytes, winX64.sizeBytes);
  assert.equal(community.platforms['cli-windows-zip'].sha256, releases.cli.windowsZip.sha256);
  assert.equal(community.platforms['cli-unix-tarball'].sha256, releases.cli.unixTarball.sha256);
  if (releases.desktop.linux?.available) {
    assert.equal(community.platforms['linux-x64-deb'].sha256, releases.desktop.linux.sha256);
    assert.match(community.platforms['linux-x64-deb'].downloadUrl, /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\//);
    if (releases.desktop.linux.secondaryPackage) {
      assert.equal(community.platforms['linux-x64-tarball'].sha256, releases.desktop.linux.secondaryPackage.sha256);
      assert.match(community.platforms['linux-x64-tarball'].downloadUrl, /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\//);
    }
  }
  for (const key of ['windows-x64', 'linux-x64-deb', 'linux-x64-tarball', 'cli-windows-zip', 'cli-unix-tarball']) {
    assert.match(
      community.platforms[key].downloadUrl,
      /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\//,
      `community-manifest ${key} must use trusted HTTPS GitHub Releases origin`,
    );
  }
  assert.equal(releases.ffmpegNotice.sourceArchive, 'ffmpeg-source-electron-v45.8.2-chromium-9db86ce5.tar.gz');
  assert.match(releases.ffmpegNotice.sourceArchiveUrl, /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\/v1\.0\.1-preview\.9\//);
  assert.doesNotMatch(JSON.stringify(releases), /win32-x64\.zip/i, 'Inventory-only Windows portable ZIP must not be published');
  assert.doesNotMatch(JSON.stringify(community), /win32-x64\.zip/i, 'Inventory-only Windows portable ZIP must not be in community manifest');

  // Legacy auto-update feed must stay frozen on preview.8 so live automatic updates remain disabled for 1.0.1-preview.9
  const legacyRaw = fs.readFileSync(path.join(DIST, 'update-manifest.json'));
  const legacySha = crypto.createHash('sha256').update(legacyRaw).digest('hex');
  assert.equal(legacySha, '21d263ee1c8cd5059c0bac112c2dc6dba02bed45c2e4edd4d414479b07767dbc');
  const upd = JSON.parse(legacyRaw.toString('utf8'));
  assert.equal(upd.tag, 'v1.0.0-preview.8');
  for (const key of ['windows-x64', 'cli-windows-zip', 'cli-unix-tarball']) {
    assert.match(
      upd.platforms[key].downloadUrl,
      /^https:\/\/github\.com\/tatheer583\/nexora-downloads\/releases\/download\//,
      `update-manifest ${key} must use trusted HTTPS GitHub Releases origin`,
    );
  }
});

test('no private data, secrets, or sensitive references exist in public/ or dist/', () => {
  const files = [...walkFiles(PUBLIC), ...walkFiles(DIST)];
  for (const file of files) {
    if (/\.(jpg|jpeg|png|webp|ico|woff2?)$/i.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const pattern of FORBIDDEN_PATTERNS) {
      assert.doesNotMatch(text, pattern, `Forbidden pattern ${pattern} matched in ${path.relative(ROOT, file)}`);
    }
  }
});
