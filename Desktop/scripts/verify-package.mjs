/**
 * Inspect packaged Electron app directory (`Nexora AI Desktop-win32-x64` or `Nexora AI Desktop-linux-x64`)
 * and `resources/app.asar` header + files to verify ZERO private workspace data, secrets,
 * .env files, DBs, Git history, Backend licensing keys, founder client records, or canary leaks entered the build.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'out');
const platIdx = process.argv.indexOf('--platform');
const targetPlatform = platIdx >= 0 && process.argv[platIdx + 1] ? process.argv[platIdx + 1] : process.platform;
const dirName = targetPlatform === 'linux' ? 'Nexora AI Desktop-linux-x64' : 'Nexora AI Desktop-win32-x64';
const PACKAGED_DIR = path.join(OUT_DIR, dirName);
const ASAR_PATH = path.join(PACKAGED_DIR, 'resources', 'app.asar');

if (!fs.existsSync(ASAR_PATH)) {
  console.error(`Packaged app.asar not found at ${ASAR_PATH}. Run "npm run make" first.`);
  process.exit(1);
}

// Parse ASAR JSON header directly (Chromium/Electron ASAR format: 16-byte pickle header + JSON string)
const fd = fs.openSync(ASAR_PATH, 'r');
const hdr = Buffer.alloc(16);
fs.readSync(fd, hdr, 0, 16, 0);
const jsonLen = hdr.readUInt32LE(12);
const jsonBuf = Buffer.alloc(jsonLen);
fs.readSync(fd, jsonBuf, 0, jsonLen, 16);
fs.closeSync(fd);
const tree = JSON.parse(jsonBuf.toString('utf8'));

const asarFiles = [];
function walk(node, prefix = '') {
  if (!node.files) return;
  for (const [name, entry] of Object.entries(node.files)) {
    const full = prefix ? `${prefix}/${name}` : name;
    if (entry.files) walk(entry, full);
    else asarFiles.push(full);
  }
}
walk(tree);

const errors = [];
const EXPECTED_ASAR_FILES = new Set([
  'assets/icon.ico',
  'assets/icon.png',
  'dist/main/core-exports.mjs',
  'dist/main/index.cjs',
  'dist/preload/index.cjs',
  'dist/renderer/index.html',
  'dist/renderer/renderer.js',
  'dist/renderer/styles.css',
  'package.json',
]);
const seenAsarFiles = new Set(asarFiles);
for (const expected of EXPECTED_ASAR_FILES) {
  if (!seenAsarFiles.has(expected)) errors.push(`Missing required allowlisted entry in app.asar: ${expected}`);
}
for (const f of asarFiles) {
  if (!EXPECTED_ASAR_FILES.has(f)) errors.push(`Non-allowlisted entry in app.asar: ${f}`);
  if (/\.(env|db|sqlite|pem|key|log|ipynb|map)$/i.test(f)) errors.push(`Forbidden file extension in app.asar: ${f}`);
  if (/Clients|Finance|Reports|Backend|release\/|\.git|seed\.json|NEXORA_PASSWORD|issuer\.mjs/i.test(f)) {
    errors.push(`Private repo path in app.asar: ${f}`);
  }
}

// Also verify raw ASAR payload contains zero founder private client/email/token/key leaks
const asarRaw = fs.readFileSync(ASAR_PATH, 'utf8');
const forbiddenContent = [
  /synthetic-contact@example\.invalid/i,
  /\b(ghp_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|AIza[0-9A-Za-z_-]{28,}|sk-[A-Za-z0-9]{24,}|sk_live_[A-Za-z0-9]{16,})\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /SYNTHETIC_SIGNING_SECRET/,
  /NEXORA_CANARY_LEAK_TOKEN/,
];
for (const re of forbiddenContent) {
  if (re.test(asarRaw)) {
    errors.push(`Forbidden content matched ${re} inside app.asar`);
  }
}

// Verify unpacked resources dir has no stray .env or .db files
for (const entry of fs.readdirSync(PACKAGED_DIR)) {
  if (/\.env|\.db$|\.sqlite$/i.test(entry)) {
    errors.push(`Forbidden file in unpacked app directory: ${entry}`);
  }
}

if (errors.length > 0) {
  console.error(`PACKAGE VERIFICATION FAILED (${targetPlatform}):\n- ` + errors.join('\n- '));
  process.exit(1);
}

console.log(`PACKAGE VERIFICATION PASSED (${targetPlatform}): ${asarFiles.length} allowlisted files in app.asar (${fs.statSync(ASAR_PATH).size} bytes), no prohibited patterns matched.`);
console.log('ASAR entries:', asarFiles.join(', '));
