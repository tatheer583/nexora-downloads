import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const desktopPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const PRODUCT_VERSION = process.env.NEXORA_RELEASE_VERSION || desktopPkg.version;
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'main'), { recursive: true });
fs.mkdirSync(path.join(DIST, 'preload'), { recursive: true });
fs.mkdirSync(path.join(DIST, 'renderer'), { recursive: true });

// 1. Main process bundle (CommonJS for Electron, externalizes 'electron' and Node builtins)
await esbuild.build({
  absWorkingDir: ROOT,
  entryPoints: [path.join(ROOT, 'src', 'main', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outfile: path.join(DIST, 'main', 'index.cjs'),
  external: ['electron'],
  define: {
    __NEXORA_DESKTOP_VERSION__: JSON.stringify(PRODUCT_VERSION),
  },
  sourcemap: false,
  minify: false,
});

// 2. Shared + Main headless library bundle for fast Node.js unit & integration testing (no Electron runtime required)
await esbuild.build({
  absWorkingDir: ROOT,
  entryPoints: [path.join(ROOT, 'src', 'main', 'core-exports.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: path.join(DIST, 'main', 'core-exports.mjs'),
  external: ['electron', 'node:sqlite'],
  define: {
    __NEXORA_DESKTOP_VERSION__: JSON.stringify(PRODUCT_VERSION),
  },
  sourcemap: false,
});

// 3. Preload bridge bundle (CommonJS, sandbox-safe)
await esbuild.build({
  absWorkingDir: ROOT,
  entryPoints: [path.join(ROOT, 'src', 'preload', 'index.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outfile: path.join(DIST, 'preload', 'index.cjs'),
  external: ['electron'],
  sourcemap: false,
});

// 4. Renderer React bundle (browser ESM/IIFE, completely self-contained, zero Node APIs)
await esbuild.build({
  absWorkingDir: ROOT,
  entryPoints: [path.join(ROOT, 'src', 'renderer', 'main.tsx')],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'chrome130',
  outfile: path.join(DIST, 'renderer', 'renderer.js'),
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  sourcemap: false,
  minify: true,
});

// 5. Copy renderer static HTML & CSS
fs.copyFileSync(path.join(ROOT, 'src', 'renderer', 'index.html'), path.join(DIST, 'renderer', 'index.html'));
fs.copyFileSync(path.join(ROOT, 'src', 'renderer', 'styles.css'), path.join(DIST, 'renderer', 'styles.css'));

console.log('Built Nexora AI Desktop bundles into', DIST);
