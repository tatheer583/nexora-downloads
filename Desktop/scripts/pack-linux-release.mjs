#!/usr/bin/env node
/**
 * Stages verified Linux x64 Desktop release artifacts after `electron-forge make --platform=linux --arch=x64`:
 *  1) NexoraAIDesktop-<version>-linux-amd64.deb  (Debian / Ubuntu / Mint / Pop!_OS)
 *  2) NexoraAIDesktop-<version>-linux-x64.tar.gz (Universal portable Linux bundle with desktop-entry helper)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'out');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const releaseVersion = process.env.NEXORA_RELEASE_VERSION || pkg.version;

const debOutDir = path.join(OUT, 'make', 'deb', 'x64');
const packagedDir = path.join(OUT, 'Nexora AI Desktop-linux-x64');
const linuxReleaseDir = path.join(OUT, 'linux-release');

fs.rmSync(linuxReleaseDir, { recursive: true, force: true });
fs.mkdirSync(linuxReleaseDir, { recursive: true });

if (!fs.existsSync(debOutDir)) {
  throw new Error(`Linux .deb output directory missing: ${debOutDir}. Run "npm run make:linux" first.`);
}
const debFile = fs.readdirSync(debOutDir).find((f) => f.endsWith('.deb'));
if (!debFile) {
  throw new Error(`No .deb package found inside ${debOutDir}`);
}

const finalDebName = `NexoraAIDesktop-${releaseVersion}-linux-amd64.deb`;
const finalDebPath = path.join(linuxReleaseDir, finalDebName);
fs.copyFileSync(path.join(debOutDir, debFile), finalDebPath);

if (!fs.existsSync(packagedDir)) {
  throw new Error(`Packaged Linux app directory missing: ${packagedDir}`);
}

// Create clean portable tarball with a desktop shortcut helper script
const stageDir = path.join(OUT, '.linux-tar-stage');
const appSubdir = path.join(stageDir, 'nexora-ai-desktop');
fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });
fs.cpSync(packagedDir, appSubdir, { recursive: true });
const standaloneIconSrc = path.join(ROOT, 'assets', 'icon.png');
if (fs.existsSync(standaloneIconSrc)) {
  fs.copyFileSync(standaloneIconSrc, path.join(appSubdir, 'nexora-ai-desktop.png'));
}
fs.writeFileSync(
  path.join(appSubdir, 'install-desktop-entry.sh'),
  [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"',
    'mkdir -p "${HOME}/.local/share/applications"',
    'cat > "${HOME}/.local/share/applications/nexora-ai-desktop.desktop" <<EOF',
    '[Desktop Entry]',
    'Type=Application',
    'Name=Nexora AI Desktop',
    'Comment=Your AI workforce. One powerful workspace.',
    'Exec="${DIR}/NexoraAIDesktop" %U',
    'Icon=${DIR}/nexora-ai-desktop.png',
    'Terminal=false',
    'Categories=Utility;Development;',
    'EOF',
    'chmod +x "${DIR}/NexoraAIDesktop"',
    'echo "Installed Nexora AI Desktop application entry. Launch via your app menu or: ${DIR}/NexoraAIDesktop"',
    '',
  ].join('\n'),
  'utf8',
);
try {
  fs.chmodSync(path.join(appSubdir, 'install-desktop-entry.sh'), 0o755);
} catch {
  // Ignore on non-POSIX filesystems
}

const finalTgzName = `NexoraAIDesktop-${releaseVersion}-linux-x64.tar.gz`;
const finalTgzPath = path.join(linuxReleaseDir, finalTgzName);
execFileSync('tar', ['-czf', finalTgzPath, '-C', stageDir, 'nexora-ai-desktop']);
fs.rmSync(stageDir, { recursive: true, force: true });

for (const f of [finalDebPath, finalTgzPath]) {
  const sha = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
  console.log(`Linux package ready: ${path.basename(f)} | ${fs.statSync(f).size} bytes | SHA256=${sha}`);
}
