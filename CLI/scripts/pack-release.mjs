import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'out');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = (process.env.NEXORA_RELEASE_VERSION || pkg.version).trim();

/**
 * Deterministic POSIX USTAR tar.gz archive builder so the Unix `nexora` wrapper
 * always retains executable mode 0o755 (-rwxr-xr-x) even when built on Windows.
 */
function buildPosixTarGz(entries) {
  const blocks = [];
  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content, 'utf8');
    const hdr = Buffer.alloc(512, 0);
    const writeStr = (off, len, str) => Buffer.from(str, 'ascii').copy(hdr, off, 0, len);
    const writeOct = (off, len, val) => writeStr(off, len, val.toString(8).padStart(len - 1, '0') + '\0');

    writeStr(0, 100, entry.name);
    writeOct(100, 8, entry.mode);
    writeOct(108, 8, 0);
    writeOct(116, 8, 0);
    writeOct(124, 12, data.length);
    writeOct(136, 12, 0); // Fixed epoch mtime for deterministic builds
    hdr.fill(0x20, 148, 156); // Checksum placeholder spaces
    hdr[156] = 0x30; // '0' regular file
    writeStr(257, 6, 'ustar\0');
    writeStr(263, 2, '00');
    writeOct(329, 8, 0);
    writeOct(337, 8, 0);

    let sum = 0;
    for (let i = 0; i < 512; i++) sum += hdr[i];
    writeStr(148, 8, sum.toString(8).padStart(6, '0') + '\0 ');

    blocks.push(hdr, data);
    const rem = data.length % 512;
    if (rem !== 0) blocks.push(Buffer.alloc(512 - rem, 0));
  }
  blocks.push(Buffer.alloc(1024, 0)); // End-of-archive two zero blocks
  return zlib.gzipSync(Buffer.concat(blocks), { level: 9, mtime: 0 });
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const stage = path.join(OUT, 'stage');
fs.mkdirSync(stage, { recursive: true });

const nexoraMjs = fs.readFileSync(path.join(DIST, 'nexora.mjs'));
const nexoraCmd = fs.readFileSync(path.join(DIST, 'nexora.cmd'));
const nexoraSh =
  '#!/usr/bin/env bash\nset -euo pipefail\nDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"\nexec node "$DIR/nexora.mjs" "$@"\n';
const readmeTxt = `Nexora AI CLI v${version}\nRequires Node.js >= 22.14 (built-in node:sqlite).\nRun: nexora --version | nexora init | nexora doctor | nexora agents | nexora run --demo | nexora status | nexora usage | nexora help\n`;

fs.writeFileSync(path.join(stage, 'nexora.mjs'), nexoraMjs);
fs.writeFileSync(path.join(stage, 'nexora.cmd'), nexoraCmd);
fs.writeFileSync(path.join(stage, 'nexora'), nexoraSh, 'utf8');
fs.writeFileSync(path.join(stage, 'README.txt'), readmeTxt, 'utf8');
try {
  fs.chmodSync(path.join(stage, 'nexora'), 0o755);
} catch {
  // Windows ignores POSIX chmod; buildPosixTarGz writes 0o755 directly into the tar header.
}

const zipName = `nexora-cli-${version}.zip`;
const tgzName = `nexora-cli-${version}.tar.gz`;
const zipPath = path.join(OUT, zipName);
const tgzPath = path.join(OUT, tgzName);

if (process.platform === 'win32') {
  execFileSync('tar', ['-a', '-cf', zipPath, '-C', stage, '.']);
} else {
  execFileSync('zip', ['-j', zipPath, ...fs.readdirSync(stage).map((f) => path.join(stage, f))]);
}

const tgzBytes = buildPosixTarGz([
  { name: 'README.txt', mode: 0o644, content: readmeTxt },
  { name: 'nexora', mode: 0o755, content: nexoraSh },
  { name: 'nexora.cmd', mode: 0o644, content: nexoraCmd },
  { name: 'nexora.mjs', mode: 0o644, content: nexoraMjs },
]);
fs.writeFileSync(tgzPath, tgzBytes);
fs.rmSync(stage, { recursive: true, force: true });

for (const file of [zipPath, tgzPath]) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase();
  console.log(`${path.basename(file)} | ${fs.statSync(file).size} bytes | SHA256=${hash}`);
}
