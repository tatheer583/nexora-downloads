#!/usr/bin/env node
/**
 * Updates public/releases.json, public/install.ps1, public/install.sh, and public/sitemap.xml
 * for a new Nexora AI release. Used by .github/workflows/publish-release.yml or manually.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');

function parseArgs(argv) {
  const args = { highlights: [] };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) continue;
    const val = argv[i + 1];
    i++;
    if (key === '--highlight') args.highlights.push(val);
    else args[key.slice(2)] = val;
  }
  return args;
}

function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return 'Unknown';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

const args = parseArgs(process.argv.slice(2));
if (!args.tag || !args.version) {
  console.error('Usage: node scripts/update-release-manifest.mjs --tag v1.x.y --version 1.x.y [options]');
  process.exit(1);
}

const releaseDate = args.date || new Date().toISOString().slice(0, 10);
const releaseStatus = args.status || (args.version.includes('-') ? 'Preview (Unsigned Build)' : 'Stable');
const signed = args.signed === 'true';
const repoBase = `https://github.com/tatheer583/nexora-downloads/releases/download/${args.tag}`;

const releasesPath = path.join(PUBLIC, 'releases.json');
const manifest = JSON.parse(fs.readFileSync(releasesPath, 'utf8'));

manifest.latestVersion = args.version;
manifest.tag = args.tag;
manifest.releaseStatus = releaseStatus;
manifest.releaseDate = releaseDate;
manifest.releaseTagUrl = `https://github.com/tatheer583/nexora-downloads/releases/tag/${args.tag}`;
manifest.checksumsUrl = `${repoBase}/SHA256SUMS.txt`;

if (args['desktop-win-x64-file'] && args['desktop-win-x64-sha256'] && args['desktop-win-x64-bytes']) {
  const bytes = Number(args['desktop-win-x64-bytes']);
  const file = args['desktop-win-x64-file'];
  const sha = args['desktop-win-x64-sha256'].toUpperCase();
  manifest.desktop['windows-x64'] = {
    ...manifest.desktop['windows-x64'],
    available: true,
    preview: args.version.includes('-'),
    signed,
    fileName: file,
    downloadUrl: `${repoBase}/${file}`,
    sizeBytes: bytes,
    sizeLabel: formatSize(bytes),
    sha256: sha,
    installSteps: [
      `Download ${file} and verify its SHA-256 checksum against SHA256SUMS.txt.`,
      'Run the installer (includes pure-black high-contrast UI and verified automatic updates).',
      'Complete the 4-step setup wizard (defaults to Asia/Karachi; works 100% offline or with optional connectors).',
    ],
  };
}

if (args['desktop-linux-deb-file'] && args['desktop-linux-deb-sha256'] && args['desktop-linux-deb-bytes']) {
  const debBytes = Number(args['desktop-linux-deb-bytes']);
  const debFile = args['desktop-linux-deb-file'];
  const debSha = args['desktop-linux-deb-sha256'].toUpperCase();
  let secondaryPackage = null;
  if (args['desktop-linux-tar-file'] && args['desktop-linux-tar-sha256'] && args['desktop-linux-tar-bytes']) {
    const tarBytes = Number(args['desktop-linux-tar-bytes']);
    const tarFile = args['desktop-linux-tar-file'];
    const tarSha = args['desktop-linux-tar-sha256'].toUpperCase();
    secondaryPackage = {
      label: 'Portable Linux .tar.gz',
      fileName: tarFile,
      downloadUrl: `${repoBase}/${tarFile}`,
      sizeBytes: tarBytes,
      sizeLabel: formatSize(tarBytes),
      sha256: tarSha,
    };
  }
  manifest.desktop.linux = {
    label: 'Linux (x64 · .deb & Portable)',
    available: true,
    preview: args.version.includes('-'),
    signed,
    fileName: debFile,
    downloadUrl: `${repoBase}/${debFile}`,
    sizeBytes: debBytes,
    sizeLabel: formatSize(debBytes),
    sha256: debSha,
    secondaryPackage,
    requirements: 'Ubuntu 22.04+, Debian 12+, Linux Mint, Pop!_OS (.deb) or any 64-bit x86_64 Linux distribution (.tar.gz). 4 GB RAM, 450 MB disk space.',
    installSteps: [
      `Debian / Ubuntu: download ${debFile}, verify sha256sum, then run: sudo apt install ./${debFile}`,
      secondaryPackage
        ? `Any Linux distro (Fedora / Arch / openSUSE): download ${secondaryPackage.fileName}, extract with tar -xzf ${secondaryPackage.fileName}, and run ./nexora-ai-desktop/install-desktop-entry.sh`
        : 'Launch Nexora AI Desktop from your Applications menu.',
      'Built-in verified auto-updater checks GitHub Releases automatically and verifies SHA-256 before installing updates.',
    ],
  };
}

if (args['cli-zip-file'] && args['cli-zip-sha256'] && args['cli-zip-bytes']) {
  const bytes = Number(args['cli-zip-bytes']);
  const file = args['cli-zip-file'];
  const sha = args['cli-zip-sha256'].toUpperCase();
  manifest.cli.version = args.version;
  manifest.cli.windowsZip = {
    fileName: file,
    downloadUrl: `${repoBase}/${file}`,
    sizeBytes: bytes,
    sizeLabel: formatSize(bytes),
    sha256: sha,
  };

  const ps1Path = path.join(PUBLIC, 'install.ps1');
  let ps1 = fs.readFileSync(ps1Path, 'utf8');
  ps1 = ps1.replace(/\$Version = '[^']+'/, `$Version = '${args.version}'`);
  ps1 = ps1.replace(/\$ExpectedSha256 = '[A-Fa-f0-9]{64}'/, `$ExpectedSha256 = '${sha}'`);
  ps1 = ps1.replace(
    /\$ZipUrl = "[^"]+"/,
    `$ZipUrl = "${repoBase}/${file}"`
  );
  fs.writeFileSync(ps1Path, ps1, 'utf8');
}

if (args['cli-tar-file'] && args['cli-tar-sha256'] && args['cli-tar-bytes']) {
  const bytes = Number(args['cli-tar-bytes']);
  const file = args['cli-tar-file'];
  const sha = args['cli-tar-sha256'].toUpperCase();
  manifest.cli.version = args.version;
  manifest.cli.unixTarball = {
    fileName: file,
    downloadUrl: `${repoBase}/${file}`,
    sizeBytes: bytes,
    sizeLabel: formatSize(bytes),
    sha256: sha,
  };

  const shPath = path.join(PUBLIC, 'install.sh');
  let sh = fs.readFileSync(shPath, 'utf8');
  sh = sh.replace(/VERSION="[^"]+"/, `VERSION="${args.version}"`);
  sh = sh.replace(/EXPECTED_SHA256="[A-Fa-f0-9]{64}"/, `EXPECTED_SHA256="${sha}"`);
  sh = sh.replace(
    /TARBALL_URL="[^"]+"/,
    `TARBALL_URL="${repoBase}/${file}"`
  );
  fs.writeFileSync(shPath, sh, 'utf8');
}

const existingIdx = manifest.changelog.findIndex((c) => c.version === args.version);
const existingHighlights = existingIdx >= 0 ? manifest.changelog[existingIdx].highlights : [];
const entry = {
  version: args.version,
  date: releaseDate,
  status: releaseStatus,
  highlights: args.highlights.length > 0
    ? args.highlights
    : (existingHighlights && existingHighlights.length > 0
      ? existingHighlights
      : [`Published Nexora AI ${args.tag} release assets and updated SHA-256 verification metadata.`]),
};
if (existingIdx >= 0) manifest.changelog[existingIdx] = entry;
else manifest.changelog.unshift(entry);

fs.writeFileSync(releasesPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

// Also write commercial auto-update feed (public/update-manifest.json)
const winAsset = manifest.desktop['windows-x64'];
const linuxAsset = manifest.desktop.linux;
const updateManifest = {
  schemaVersion: 1,
  product: manifest.product,
  company: manifest.company,
  channel: args.version.includes('-') ? 'preview' : 'stable',
  latestVersion: manifest.latestVersion,
  tag: manifest.tag,
  releasedAt: manifest.releaseDate,
  releaseNotesUrl: manifest.releaseTagUrl,
  checksumsUrl: manifest.checksumsUrl,
  platforms: {
    'windows-x64': winAsset && winAsset.available
      ? {
          fileName: winAsset.fileName,
          downloadUrl: winAsset.downloadUrl,
          sizeBytes: winAsset.sizeBytes,
          sha256: winAsset.sha256,
          signed: Boolean(winAsset.signed),
        }
      : null,
    'linux-x64-deb': linuxAsset && linuxAsset.available && linuxAsset.downloadUrl
      ? {
          fileName: linuxAsset.fileName,
          downloadUrl: linuxAsset.downloadUrl,
          sizeBytes: linuxAsset.sizeBytes,
          sha256: linuxAsset.sha256,
          signed: Boolean(linuxAsset.signed),
        }
      : null,
    'linux-x64-tarball': linuxAsset && linuxAsset.available && linuxAsset.secondaryPackage?.downloadUrl
      ? {
          fileName: linuxAsset.secondaryPackage.fileName,
          downloadUrl: linuxAsset.secondaryPackage.downloadUrl,
          sizeBytes: linuxAsset.secondaryPackage.sizeBytes,
          sha256: linuxAsset.secondaryPackage.sha256,
          signed: Boolean(linuxAsset.signed),
        }
      : null,
    'cli-windows-zip': {
      fileName: manifest.cli.windowsZip.fileName,
      downloadUrl: manifest.cli.windowsZip.downloadUrl,
      sizeBytes: manifest.cli.windowsZip.sizeBytes,
      sha256: manifest.cli.windowsZip.sha256,
      signed: false,
    },
    'cli-unix-tarball': {
      fileName: manifest.cli.unixTarball.fileName,
      downloadUrl: manifest.cli.unixTarball.downloadUrl,
      sizeBytes: manifest.cli.unixTarball.sizeBytes,
      sha256: manifest.cli.unixTarball.sha256,
      signed: false,
    },
  },
};
fs.writeFileSync(
  path.join(PUBLIC, 'update-manifest.json'),
  `${JSON.stringify(updateManifest, null, 2)}\n`,
  'utf8',
);

const sitemapPath = path.join(PUBLIC, 'sitemap.xml');
if (fs.existsSync(sitemapPath)) {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8').replace(
    /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g,
    `<lastmod>${releaseDate}</lastmod>`
  );
  fs.writeFileSync(sitemapPath, sitemap, 'utf8');
}

console.log(`Updated release manifest and install scripts for ${args.tag} (${releaseDate}).`);
