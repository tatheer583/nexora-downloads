# Security Policy — Nexora AI

**Operator / Lead Maintainer:** Muhammad Tatheer (individual operator, Pakistan)

---

## 1. Reporting a Vulnerability

Please do **not** report security vulnerabilities, active exploits, API keys, or confidential data in public GitHub issues.

- **Proposed Private Reporting Channel:** Use **GitHub Private Vulnerability Reporting** on `tatheer583/nexora-downloads` (`Security` → `Advisories` → `Report a vulnerability`).
- **Target Acknowledgment:** Within 3 business days (best effort by individual maintainer).
- **Coordinated Disclosure Target:** 90 days after fix verification.

---

## 2. Supported Scope & Security Boundaries (Community Preview)

| Component | Posture | Key Security Invariants |
| --- | --- | --- |
| **Nexora AI Desktop (`Desktop/`)** | Community Preview (`Electron 45` / `Node 24`) | `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, strict CSP (`connect-src 'none'`), popup/navigation/`<webview>` denial, camera/mic/USB/HID lockdown, 76 sender-validated `file://`-only IPC handlers. |
| **Nexora CLI (`CLI/`)** | Community Preview (`Node >= 22.14`, `24` recommended) | Offline-first, zero third-party npm runtime deps, rejects `--api-key` CLI arguments, local manifest inspection (`--check --manifest FILE.json` <= 1 MiB) only. |
| **External Providers & Live Colab MCP** | **Intentionally Disabled (`HOLD`)** | Fail-closed in code across adapters, IPC, and CLI. Any bypass that triggers an external request, native CLI login spawn, or live MCP subprocess in this build is treated as a **High-Severity security bug**. |

### Additional Core Protections
- **Credential Storage:** Windows DPAPI (`safeStorage`); Linux Secret Service (`gnome_libsecret`/KWallet) with strict refusal of `basic_text` disk storage (session-memory fallback preserving existing encrypted rows); transactional profile deletion with rollback; zero cross-profile key inheritance.
- **Workflow & Approval Integrity:** Owner-only approval gates bound to immutable proposal versions; editing invalidates prior approvals automatically; zero auto-sending of external emails, DMs, bids, or payments; no silent fallback when a requested model is blocked or unavailable.
- **Packaging Allowlist:** `Desktop/forge.config.cjs` and `Desktop/scripts/verify-package.mjs` enforce an **exact 9-file `app.asar` allowlist** and scan for secrets, `.env*`, databases, certificates, keys, notebooks, and private paths.

---

## 3. Verifying Published Downloads (SHA-256)

Every binary release published on [GitHub Releases](https://github.com/tatheer583/nexora-downloads/releases) includes a `SHA256SUMS.txt` file. Always verify checksums before running any installer or archive:

### Windows (PowerShell)
```powershell
Get-FileHash .\NexoraAIDesktop-Setup-<version>-x64.exe -Algorithm SHA256
```

### Linux / macOS
```bash
sha256sum NexoraAIDesktop-<version>-linux-amd64.deb
sha256sum NexoraAIDesktop-<version>-linux-x64.tar.gz
sha256sum nexora-cli-<version>.tar.gz
```

The official `install.ps1` and `install.sh` CLI installers verify the downloaded archive's SHA-256 against the pinned checksum before extracting.

## 4. Unsigned Preview Binary Disclosure

Previously published preview builds on GitHub Releases are **unsigned preview builds** (no Authenticode code-signing certificate has been applied yet). Windows Defender SmartScreen may display an *"Unknown publisher"* warning. Always verify the SHA-256 checksum against the official GitHub Release page (`SHA256SUMS.txt`) before executing any preview binary. Checksum verification confirms file integrity against the release feed; it does not substitute for code-signing publisher identity.

## 5. Out of Scope

- Running Electron with `--no-sandbox` or modifying local SQLite files with already-obtained OS user privileges.
- Third-party model outputs, misconfigured upstream Ollama servers (e.g., running without `OLLAMA_NO_CLOUD=1`), or upstream third-party service outages.
