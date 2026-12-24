import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');

const notFoundHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>404 — Page Not Found · Nexora AI</title>
  <link rel="icon" type="image/svg+xml" href="/nexora-downloads/favicon.svg" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', system-ui, sans-serif;
      background: #000000; color: #ffffff;
    }
    .card {
      max-width: 480px; width: 100%; text-align: center; padding: 36px 28px;
      border-radius: 16px; background: #0d0d0d; border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .badge {
      width: 44px; height: 44px; border-radius: 10px; background: #ffffff; color: #000000;
      font-weight: 800; font-size: 20px; display: inline-grid; place-items: center; margin-bottom: 16px;
    }
    h1 { margin: 0 0 8px; font-size: 40px; letter-spacing: -0.04em; color: #ffffff; }
    p { margin: 0 0 24px; color: #a3a3a3; line-height: 1.6; font-size: 14px; }
    .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    a {
      display: inline-block; padding: 10px 18px; border-radius: 10px; text-decoration: none;
      font-weight: 600; font-size: 13.5px; background: #ffffff; color: #000000;
    }
    a.ghost { background: #141416; color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.16); }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">N</div>
    <h1>404</h1>
    <p>That route does not exist on the Nexora AI portal. Head back to downloads, documentation, or GitHub Releases.</p>
    <div class="row">
      <a href="/nexora-downloads/">Return Home</a>
      <a class="ghost" href="/nexora-downloads/#downloads">Downloads</a>
      <a class="ghost" href="https://github.com/tatheer583/nexora-downloads/releases">GitHub Releases</a>
    </div>
  </div>
</body>
</html>
`;

fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');
console.log('Postbuild complete: wrote pure-black custom 404.html into dist/');
