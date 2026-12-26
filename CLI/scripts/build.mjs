import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const CLI_VERSION = (process.env.NEXORA_RELEASE_VERSION || pkg.version).trim();
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// Reuse esbuild from Desktop/node_modules so CLI requires zero duplicate npm installs
const req = createRequire(path.resolve(ROOT, '..', 'Desktop', 'package.json'));
const esbuild = req('esbuild');

await esbuild.build({
  // Keep module paths in esbuild's comments independent of the caller's cwd.
  absWorkingDir: ROOT,
  entryPoints: [path.join(ROOT, 'src', 'nexora.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: path.join(DIST, 'nexora.mjs'),
  external: ['node:sqlite', 'electron'],
  define: {
    __NEXORA_CLI_VERSION__: JSON.stringify(CLI_VERSION),
  },
  sourcemap: false,
  minify: false,
});
fs.chmodSync(path.join(DIST, 'nexora.mjs'), 0o755);

// Create Windows shim alongside nexora.mjs
fs.writeFileSync(
  path.join(DIST, 'nexora.cmd'),
  '@echo off\r\nnode "%~dp0nexora.mjs" %*\r\n',
  'utf8',
);

console.log(`Built Nexora CLI bundle: ${path.join(DIST, 'nexora.mjs')} (${fs.statSync(path.join(DIST, 'nexora.mjs')).size} bytes)`);
