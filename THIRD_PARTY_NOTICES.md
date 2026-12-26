# Third-Party Software Notices & SBOM (Community Source Tree)

**Scope:** Nexora AI Desktop (`Desktop/`) and Nexora CLI (`CLI/`) community source tree  
**Machine-Readable SBOM:** [sbom-community.json](./sbom-community.json) (CycloneDX `1.5`, `225` locked Desktop entries)

---

## 1. Production Runtime Dependencies Bundled in `Desktop` (`app.asar`)

Compiled into `Desktop/dist/renderer/renderer.js` by `esbuild`. Zero copyleft runtime packages.

| Package | Version | License | Bundled Output |
| --- | --- | --- | --- |
| `react` | `19.3.1` | `MIT` | `Desktop/dist/renderer/renderer.js` |
| `react-dom` | `19.3.1` | `MIT` | `Desktop/dist/renderer/renderer.js` |
| `scheduler` | `0.28.0` | `MIT` | `Desktop/dist/renderer/renderer.js` |

### MIT License Notice (`react@19.3.1`, `react-dom@19.3.1`, `scheduler@0.28.0`)

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Nexora CLI Runtime Dependencies (`CLI/dist/nexora.mjs`)

- **`0` third-party npm runtime packages.** `CLI/dist/nexora.mjs` bundles first-party TypeScript source using Node.js built-in modules (`node:sqlite`, `node:crypto`, `node:fs`, `node:os`, `node:path`) and `esbuild` bundle helpers only.

---

## 3. Desktop Build & Development Dependencies (`222` Entries — Excluded From `app.asar`)

All `225` locked entries in `Desktop/package-lock.json` (`3` runtime + `222` dev/build) carry permissive SPDX licenses (`0` copyleft, `0` unknown):

| SPDX License Expression | Count | Scope |
| --- | ---: | --- |
| `MIT` | 178 | 3 bundled runtime + 175 dev/build |
| `ISC` | 27 | Dev/build only |
| `BlueOak-1.0.0` | 9 | Dev/build only (`tar@8.2.1` via scoped `node-gyp` override) |
| `Apache-2.0` | 6 | Dev/build only |
| `BSD-2-Clause` | 4 | Dev/build only |
| `(MIT OR CC0-1.0)` | 1 | Dev/build only |
| **Total** | **225** | **0 copyleft, 0 unknown** |

Complete per-package versions, integrity hashes, and lockfile paths are recorded in [sbom-community.json](./sbom-community.json).

---

## 4. Electron `45.8.2` & Chromium Notices (Applies to Binary Distributions Only)

This source-only community tree does **not** redistribute Electron or Chromium binaries. Whenever packaged Desktop installers (Windows `.exe`, Linux `.deb`, or Linux portable `.tar.gz`) are built and distributed, they **must** use unmodified official Electron `45.8.2` binaries (never custom proprietary-codec `ffmpeg` builds) and retain unmodified official notice files:

| Platform | Required Notice File | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Windows x64 & Linux x64 | `LICENSE` (Debian: `/usr/share/doc/nexora-ai-desktop/copyright`) | `1,096` | `5154e165bd6c2cc0cfbcd8916498c7abab0497923bafcd5cb07673fe8480087d` |
| Windows x64 | `LICENSES.chromium.html` | `5,716,797` | `438eec3367c72097014af514ec0b7ddb3c8cc0830f7f699ab396931ed96ee888` |
| Linux x64 | `LICENSES.chromium.html` | `5,608,861` | `c53638bf45845d195cc3db2c21163eb4b515e7c8e4dd2d3637881d4be235f1b8` |

---

## 5. Separate Scopes (Not Redistributed in the Community Source Tree)

- **Pre-existing Release Portal Website (`src/`, `public/`, root `package.json`):** Managed separately outside the Apache-2.0 community grant (`166` locked website packages including React, Framer Motion, and Lucide icons).
- **External User-Installed Tools (`ollama`, `googlecolab/colab-mcp`, external CLIs):** Never bundled or redistributed here; model weights and external services remain governed by their respective licenses and terms.

---

## 6. Windows installer components

These notices apply to the Windows installer and its update helper. The source SBOM lists npm dependencies. Vendor executables embedded in the installer also carry their own terms.

### [Squirrel.Windows](https://github.com/Squirrel/Squirrel.Windows/blob/2.0.1/COPYING)

```text
Copyright (c) 2012 GitHub, Inc.

Permission is hereby granted,  free of charge,  to any person obtaining a
copy of this software and associated documentation files (the "Software"),
to deal in the Software without restriction, including without limitation
the rights to  use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### [electron-winstaller 5.4.4](https://github.com/electron/windows-installer/blob/v5.4.4/LICENSE)

```text
Copyright (c) 2015 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
