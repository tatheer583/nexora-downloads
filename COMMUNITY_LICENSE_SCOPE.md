# Community Source License Scope

**Copyright Holder:** Muhammad Tatheer (individual, 2026)  
**Community Source License:** Apache License, Version 2.0 ([LICENSE-COMMUNITY-APACHE-2.0](./LICENSE-COMMUNITY-APACHE-2.0))

This repository hosts two clearly separated scopes: (1) the **Nexora AI Community Preview source tree** licensed under Apache-2.0, and (2) the **pre-existing website and release download portal**, which is **not** covered by that Apache-2.0 grant.

---

## 1. Covered by Apache License 2.0 (77 Reviewed Community Files + License/Notice Files)

The Apache License 2.0 grant (`Copyright 2026 Muhammad Tatheer`) applies **strictly** to the following community source tree:

1. **`Desktop/`** — All files under `Desktop/` (`Desktop/LICENSE`, `Desktop/NOTICE`, `Desktop/README.md`, `Desktop/package.json`, `Desktop/package-lock.json`, `Desktop/tsconfig.json`, `Desktop/forge.config.cjs`, `Desktop/assets/icon.ico`, `Desktop/assets/icon.png`, `Desktop/scripts/*`, `Desktop/src/**`, `Desktop/tests/*`).
2. **`CLI/`** — All files under `CLI/` (`CLI/LICENSE`, `CLI/NOTICE`, `CLI/package.json`, `CLI/scripts/*`, `CLI/src/**`, `CLI/tests/*`).
3. **11 Community Technical Documentation Files under `docs/`:**
   - `docs/cli-command-reference.md`
   - `docs/colab-mcp-heavy-tasks.md`
   - `docs/colab-notebook-schema.md`
   - `docs/desktop-navigation-shortcuts.md`
   - `docs/models-claude-code.md`
   - `docs/models-codex-cli.md`
   - `docs/models-custom-providers.md`
   - `docs/models-local-ollama.md`
   - `docs/security-architecture.md`
   - `docs/sqlite-schema-migrations.md`
   - `docs/workflows-and-approvals.md`

---

## 2. Explicitly Excluded From the Apache License 2.0 Grant

The following materials are **not** licensed under Apache-2.0 (all rights reserved by Muhammad Tatheer unless separately licensed by their respective third-party owners):

- The pre-existing static website & release portal (`src/`, `public/`, `index.html`, `scripts/`, `tests/`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `.github/workflows/`).
- The 7 pre-existing release-portal guides under `docs/` (`CHECKSUM_VERIFICATION.md`, `CLAUDE_CODE_AND_CODEX.md`, `CUSTOM_AI_PROVIDERS.md`, `GOOGLE_COLAB_MCP.md`, `KEYBOARD_SHORTCUTS.md`, `LINUX_INSTALL.md`, `WINDOWS_SMARTSCREEN.md`).
- Pre-existing site artwork, hero imagery, mascot artwork, and screenshots (`public/assets/*`, `public/screenshots/*`, `public/favicon.svg`).
- Previously published unsigned release binaries on GitHub Releases (`v1.0.0-preview.1` through `v1.0.0-preview.8`).
- Private company operations, commercial licensing infrastructure, notebooks, training data, customer records, signing keys, and release workflows retained strictly outside this repository.

---

## 3. Trademarks & Third-Party Notices

- **Trademarks:** Apache License 2.0 Section 6 grants no trademark rights. Use of the **Nexora AI** and **Nexora Digital Labs** working names and brand icons is governed separately by [TRADEMARKS.md](./TRADEMARKS.md).
- **Third-Party Software:** Runtime and build dependency notices and the CycloneDX 1.5 SBOM are published in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) and [sbom-community.json](./sbom-community.json).
