const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const pkg = require('./package.json');

// Official Electron v45.8.2 non-proprietary FFmpeg replacement pins
// (build/args/ffmpeg.gn: ffmpeg_branding="Chromium", proprietary_codecs=false, omitting H.264 & AAC).
const OFFICIAL_CHROMIUM_FFMPEG = {
  'win32-x64': {
    file: 'ffmpeg.dll',
    bytes: 1676288,
    sha256: '22996d33741bc8eeea2417d739d22b73fe810647303c14b5843196268c8ba4d7',
    archive: 'ffmpeg-v45.8.2-win32-x64.zip',
    archiveSha256: '4b751554d9d914290c8292622df5997cfa8fd5055b63d1704b601bcf051418f1',
  },
  'linux-x64': {
    file: 'libffmpeg.so',
    bytes: 4530464,
    sha256: '3e3c1777b268e76a7433e778f0a0e9668e468f70368f5efc0f64266d1f1d587c',
    archive: 'ffmpeg-v45.8.2-linux-x64.zip',
    archiveSha256: '65ff7234ca4d1e75eac7b188fb02c055b5b502b05b6c5ee4a7b4da250471de17',
  },
};

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function replaceWithOfficialChromiumFfmpeg({ buildPath, electronVersion, platform, arch }) {
  const key = `${platform}-${arch}`;
  const pin = OFFICIAL_CHROMIUM_FFMPEG[key];
  if (!pin) return;
  if (electronVersion !== '45.8.2') {
    throw new Error(`Unexpected Electron version ${electronVersion}; expected 45.8.2 for pinned Chromium FFmpeg.`);
  }
  const targetPath = path.join(buildPath, pin.file);
  const overrideFile = process.env.NEXORA_CHROMIUM_FFMPEG_FILE;
  if (overrideFile) {
    const resolved = path.resolve(overrideFile);
    const stat = fs.statSync(resolved);
    const actual = sha256File(resolved);
    if (stat.size !== pin.bytes || actual !== pin.sha256) {
      throw new Error(`NEXORA_CHROMIUM_FFMPEG_FILE digest/size mismatch for ${key}: got ${actual} (${stat.size}B), expected ${pin.sha256} (${pin.bytes}B).`);
    }
    fs.copyFileSync(resolved, targetPath);
    if (platform === 'linux') fs.chmodSync(targetPath, 0o755);
  }
  const finalStat = fs.statSync(targetPath);
  const finalSha = sha256File(targetPath);
  if (finalStat.size !== pin.bytes || finalSha !== pin.sha256) {
    throw new Error(`Refusing to package proprietary Chrome FFmpeg for ${key} (${finalSha}). Set NEXORA_CHROMIUM_FFMPEG_FILE to official ${pin.archive} (${pin.sha256}).`);
  }
}

// Explicit exact-file package allowlist: ONLY the 9 compiled runtime files enter app.asar.
// Everything else (src, tests, scripts, Backend, release, .env, docs, stray JSON/CSV/TXT, secrets, DBs, logs) is excluded.
const ALLOWED_EXACT_FILES = new Set([
  'package.json',
  'assets/icon.ico',
  'assets/icon.png',
  'dist/main/core-exports.mjs',
  'dist/main/index.cjs',
  'dist/preload/index.cjs',
  'dist/renderer/index.html',
  'dist/renderer/renderer.js',
  'dist/renderer/styles.css',
]);
const ALLOWED_DIRECTORIES = new Set([
  'assets',
  'dist',
  'dist/main',
  'dist/preload',
  'dist/renderer',
]);
const RELEASE_VERSION = process.env.NEXORA_RELEASE_VERSION || pkg.version;

// preview.8 shipped as the bare 1.0.0. Keep the upstream version numeric
// and sort its previews after that legacy package but before stable revision 1.
function debianVersion(release) {
  const match = /^(\d+\.\d+\.\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(release);
  if (!match || release.length > 96 || release.trim() !== release ||
      [match[1], match[2] || ''].some(part => part.split('.').some(id => /^0\d+$/.test(id)))) {
    throw new Error('Invalid Debian release version');
  }
  const [, version, prerelease] = match;
  // A hyphen starts the Debian revision. Within it use + for suffixes like -r1.
  return { version, revision: prerelease ? '1~' + prerelease.replace(/-/g, '+') : '1' };
}

function ignoreNonAllowlisted(filePath) {
  if (!filePath) return false;
  const normalized = filePath.replace(/\\/g, '/');
  if (normalized === '' || normalized === '/') return false;
  const trimmed = normalized.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!trimmed) return false;
  if (trimmed.split('/').some(part => ['..', '.', '.git', '.ssh', '.secrets'].includes(part.toLowerCase()))) return true;
  if (ALLOWED_EXACT_FILES.has(trimmed) || ALLOWED_DIRECTORIES.has(trimmed)) {
    return false;
  }
  return true;
}

module.exports = {
  packagerConfig: {
    name: 'Nexora AI Desktop',
    executableName: 'NexoraAIDesktop',
    appBundleId: 'labs.nexoradigital.desktop',
    appCopyright: 'Copyright 2026 Muhammad Tatheer',
    win32metadata: { CompanyName: pkg.author },
    asar: true,
    icon: path.resolve(__dirname, 'assets', 'icon'),
    ignore: ignoreNonAllowlisted,
    // Keep the community grant distinct from Electron's top-level LICENSE.
    extraResource: [
      'LICENSE', 'NOTICE', '../THIRD_PARTY_NOTICES.md', '../COMMUNITY_LICENSE_SCOPE.md',
      '../TRADEMARKS.md', '../sbom-community.json',
    ].map(file => path.resolve(__dirname, file)),
    afterExtract: [replaceWithOfficialChromiumFfmpeg],
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      platforms: ['win32'],
      config: {
        name: 'NexoraAIDesktop',
        authors: pkg.author,
        iconUrl: 'https://raw.githubusercontent.com/tatheer583/nexora-downloads/main/Desktop/assets/icon.png',
        // The default Squirrel template copies LICENSE but drops Chromium's HTML.
        additionalFiles: [{ src: 'LICENSES.chromium.html', target: 'lib\\net45' }],
        description: 'Nexora AI Desktop — Community AI Workforce & Workflow Studio',
        setupExe: `NexoraAIDesktop-Setup-${RELEASE_VERSION}-x64.exe`,
        setupIcon: path.resolve(__dirname, 'assets', 'icon.ico'),
        noMsi: true,
      },
    },
    {
      name: '@electron-forge/maker-deb',
      platforms: ['linux'],
      config: {
        options: {
          ...debianVersion(RELEASE_VERSION),
          name: 'nexora-ai-desktop',
          productName: 'Nexora AI Desktop',
          genericName: 'AI Workforce Workspace',
          description: 'Nexora AI Desktop — Community AI Workforce, Workflow Automation & Token Accounting',
          // Debian Policy 5.6.2 monitored public project contact authorized by Founder.
          maintainer: process.env.NEXORA_DEB_MAINTAINER || 'Muhammad Tatheer <nexora.community.com@gmail.com>',
          homepage: 'https://tatheer583.github.io/nexora-downloads/',
          bin: 'NexoraAIDesktop',
          icon: path.resolve(__dirname, 'assets', 'icon.png'),
          categories: ['Utility', 'Development'],
        },
      },
    },
  ],
};
