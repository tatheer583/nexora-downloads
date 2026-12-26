const path = require('node:path');
const pkg = require('./package.json');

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
          maintainer: pkg.author,
          homepage: 'https://tatheer583.github.io/nexora-downloads/',
          bin: 'NexoraAIDesktop',
          icon: path.resolve(__dirname, 'assets', 'icon.png'),
          categories: ['Utility', 'Development'],
        },
      },
    },
  ],
};
