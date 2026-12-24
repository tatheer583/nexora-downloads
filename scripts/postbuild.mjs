import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');

// Generate a standalone custom 404.html that matches the Nexora twilight aesthetic
// and works reliably on GitHub Pages under /nexora-downloads/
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
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
      background: radial-gradient(circle at top, #2c1654 0%, #0a0814 68%);
      color: #f3effc;
    }
    .card {
      max-width: 520px; width: 100%; text-align: center; padding: 36px 28px;
      border-radius: 20px; background: rgba(20, 15, 38, 0.85);
      border: 1px solid rgba(196, 168, 255, 0.22); box-shadow: 0 24px 60px rgba(0,0,0,.45);
    }
    img { width: 96px; height: 96px; border-radius: 18px; border: 1px solid rgba(255,255,255,.15); margin-bottom: 16px; }
    h1 { margin: 0 0 8px; font-size: 40px; letter-spacing: -0.03em; background: linear-gradient(90deg, #fff, #f8b4d9, #f9a06b); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    p { margin: 0 0 22px; color: #bdb2d6; line-height: 1.6; }
    .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    a {
      display: inline-block; padding: 10px 18px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 14px;
      background: linear-gradient(135deg, #c084fc, #f2835b); color: #0a0814;
    }
    a.ghost { background: rgba(255,255,255,.06); color: #f3effc; border: 1px solid rgba(255,255,255,.18); }
  </style>
</head>
<body>
  <div class="card">
    <img src="/nexora-downloads/assets/mascot-robot.jpg" alt="Nexora AI robot mascot" />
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
console.log('Postbuild complete: wrote custom 404.html into dist/');
