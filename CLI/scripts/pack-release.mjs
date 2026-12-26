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
  const gzip = zlib.gzipSync(Buffer.concat(blocks), { level: 9 });
  gzip[9] = 255; // neutral OS byte on Windows and POSIX
  return gzip;
}

// Fixed ZIP32 layout for this small allowlist of ASCII names. No filesystem
// timestamps, extra fields, host paths, user IDs or external archivers.
function buildZip(entries) {
  const files = [];
  const directory = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'ascii');
    const data = Buffer.from(entry.content);
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4); // minimum unzip version 2.0
    local.writeUInt16LE(8, 8); // Deflate
    local.writeUInt16LE(0x21, 12); // 1980-01-01, earliest DOS date
    local.writeUInt32LE(zlib.crc32(data), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    files.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(0x0314, 4); // Unix creator, version 2.0
    local.copy(central, 6, 4);
    central.writeUInt16LE(0o100000 | entry.mode, 40);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += local.length + name.length + compressed.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, index, end]);
}

if (version.length > 96 || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(version)) {
  throw new Error('Invalid CLI release version');
}
const actual = execFileSync(process.execPath, [path.join(DIST, 'nexora.mjs'), '--version'], {
  encoding: 'utf8', timeout: 15000,
}).trim();
if (actual !== `nexora ${version}`) throw new Error('CLI bundle version mismatch. Rebuild before packaging.');

const nexoraSh =
  '#!/usr/bin/env bash\nset -euo pipefail\nDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"\nexec node "$DIR/nexora.mjs" "$@"\n';
const readmeTxt = `Nexora AI CLI v${version}
Requires Node.js >= 22.14 (built-in node:sqlite).
Run: nexora --version | nexora init | nexora doctor | nexora agents | nexora run --demo | nexora status | nexora usage | nexora help
Keep LICENSE, NOTICE, NOTICE-Desktop and the accompanying policy and attribution files with this distribution.
`;

function document(name, source) {
  return { name, mode: 0o644, content: fs.readFileSync(path.resolve(ROOT, source), 'utf8').replace(/\r\n/g, '\n') };
}

// Both formats carry exactly this allowlist, never an entire staging directory.
const entries = [
  document('LICENSE', 'LICENSE'),
  document('NOTICE', 'NOTICE'),
  document('NOTICE-Desktop', '../Desktop/NOTICE'),
  document('THIRD_PARTY_NOTICES.md', '../THIRD_PARTY_NOTICES.md'),
  document('COMMUNITY_LICENSE_SCOPE.md', '../COMMUNITY_LICENSE_SCOPE.md'),
  document('TRADEMARKS.md', '../TRADEMARKS.md'),
  { name: 'README.txt', mode: 0o644, content: readmeTxt },
  { name: 'nexora', mode: 0o755, content: nexoraSh },
  { name: 'nexora.cmd', mode: 0o644, content: fs.readFileSync(path.join(DIST, 'nexora.cmd')) },
  { name: 'nexora.mjs', mode: 0o755, content: fs.readFileSync(path.join(DIST, 'nexora.mjs')) },
];

fs.mkdirSync(OUT, { recursive: true });
const zipPath = path.join(OUT, `nexora-cli-${version}.zip`);
const tgzPath = path.join(OUT, `nexora-cli-${version}.tar.gz`);
fs.writeFileSync(zipPath, buildZip(entries));
fs.writeFileSync(tgzPath, buildPosixTarGz(entries));

for (const file of [zipPath, tgzPath]) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase();
  console.log(`${path.basename(file)} | ${fs.statSync(file).size} bytes | SHA256=${hash}`);
}
