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

## 4. Electron `45.8.2`, Chromium & FFmpeg Notices (Applies to Binary Distributions Only)

This source-only community tree does **not** redistribute Electron, Chromium, or FFmpeg binaries.

### A. Official Electron `45.8.2` Non-Proprietary Chromium FFmpeg Replacement

Official default Electron `45.8.2` archives (`electron-v45.8.2-*.zip`, built via `build/args/release.gn` importing `build/args/all.gn`) ship FFmpeg compiled with `ffmpeg_branding = "Chrome"` and `proprietary_codecs = true` (enabling H.264 and AAC decoders). Because Nexora AI Desktop does not require proprietary H.264/AAC codecs, packaged Desktop candidate builds replace the bundled FFmpeg shared library with Electron's official non-proprietary drop-in FFmpeg archives built via `build/args/ffmpeg.gn` (`ffmpeg_branding = "Chromium"`, `proprietary_codecs = false`, `is_component_ffmpeg = true`, `CONFIG_GPL = 0`, `CONFIG_NONFREE = 0`, `CONFIG_LGPLV3 = 0`):

- **Upstream Provenance:** Electron `v45.8.2` (`829b69e8cb3579771a0412e5ba35f46aabc55de8`) → Chromium `156.0.8078.159` (`cabfd9f86d24cac5d80b14fe5922086df8517f4d`) → `chromium/third_party/ffmpeg@9db86ce5b5b454dfc96c435f9f0723012980c37f` (upstream FFmpeg merge `a1050d48b0df3f7c3fa1c631ec8e82528b3f7c85`, Aug 25, 2026) plus the 9 official Electron `v45.8.2` patches (`patches/ffmpeg/.patches`).
- **License & Relinking:** This software uses libraries from the FFmpeg project licensed under the **GNU Lesser General Public License v2.1 or later (LGPL-2.1-or-later)** (with permissive BSD-2-Clause, BSD-3-Clause, ISC, and MIT subcomponents listed in `CREDITS.chromium` inside `LICENSES.chromium.html`). FFmpeg is dynamically linked as an independent shared library (`ffmpeg.dll` / `libffmpeg.so`) so users may replace or relink compatible builds per LGPL-2.1 §§4–6.
- **Corresponding Source Obligation (LGPL-2.1 §6(a)):** Any distributed Desktop binary release must be accompanied on the same download host by the exact matching corresponding-source archive (`ffmpeg-source-electron-v45.8.2-chromium-9db86ce5.tar.gz`) containing `chromium/third_party/ffmpeg@9db86ce5b5b454dfc96c435f9f0723012980c37f`, all 9 Electron `v45.8.2` FFmpeg patches, `build/args/ffmpeg.gn` + `build/args/all.gn`, `COPYING.LGPLv2.1`, `CREDITS.chromium`, and build instructions. Standalone Nexora CLI archives contain **no** Electron, Chromium, or FFmpeg binaries.

| Platform | Required Official File | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Windows x64 & Linux x64 | `LICENSE` (Debian: `/usr/share/doc/nexora-ai-desktop/copyright`) | `1,096` | `5154e165bd6c2cc0cfbcd8916498c7abab0497923bafcd5cb07673fe8480087d` |
| Windows x64 | `LICENSES.chromium.html` | `5,716,797` | `438eec3367c72097014af514ec0b7ddb3c8cc0830f7f699ab396931ed96ee888` |
| Linux x64 | `LICENSES.chromium.html` | `5,608,861` | `c53638bf45845d195cc3db2c21163eb4b515e7c8e4dd2d3637881d4be235f1b8` |
| Windows x64 | `ffmpeg.dll` from official `ffmpeg-v45.8.2-win32-x64.zip` (`4b751554...`) | `1,676,288` | `22996d33741bc8eeea2417d739d22b73fe810647303c14b5843196268c8ba4d7` |
| Linux x64 | `libffmpeg.so` from official `ffmpeg-v45.8.2-linux-x64.zip` (`65ff7234...`) | `4,530,464` | `3e3c1777b268e76a7433e778f0a0e9668e468f70368f5efc0f64266d1f1d587c` |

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
