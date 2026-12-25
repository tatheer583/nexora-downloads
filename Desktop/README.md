# Nexora AI Desktop & CLI (Community Preview Candidate)

Local-first AI workforce workspace, multi-step workflow orchestrator, immutable approval queue, and token accounting ledger built on Electron 45, React 19, and built-in Node 24 SQLite (`node:sqlite`).

> **Status & License:** Community Preview source release licensed under the **Apache License 2.0** (Copyright 2026 Muhammad Tatheer; see [LICENSE](./LICENSE), [NOTICE](./NOTICE), and [COMMUNITY_LICENSE_SCOPE.md](../COMMUNITY_LICENSE_SCOPE.md)). External AI providers, subscription CLI logins, live Colab MCP subprocesses, and live update downloads are intentionally held fail-closed (`HOLD`) in this build.

## Architecture & Safety Posture

- **Offline-first & passive discovery:** Startup, `nexora doctor`, and connector checks perform zero unsolicited outbound network calls and never probe external services or read saved credentials passively.
- **Strict sandbox & IPC isolation:** Renderer runs with `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, strict CSP (`connect-src 'none'`), and 76 sender-validated `file://`-only IPC handlers.
- **OS-protected credentials:** Windows uses DPAPI (`safeStorage`). Linux uses `gnome_libsecret` / KWallet when available and refuses insecure `basic_text` disk storage (falling back to session memory while preserving existing encrypted rows).
- **Supported local execution paths:** Deterministic offline templates (`offline_fixture`), data-only Google Colab job JSON exchange (zero notebook generation), and optional loopback-only Local Ollama (`127.0.0.1` / `localhost` / `[::1]` with `/api/show` local metadata verification; set `OLLAMA_NO_CLOUD=1` on your Ollama server).
- **Manual execution & human approvals:** Workflows run only when manually triggered (no background scheduler daemon is active in Community Preview). Editing a proposal creates a new version and invalidates any prior approval; zero external messages are sent automatically.

## Building & Testing From Source

Keep `Desktop/` and `CLI/` as sibling directories. `Desktop/` owns `package-lock.json` and the `esbuild` toolchain reused by `CLI/scripts/build.mjs`.

```bash
# 1. Install Desktop dependencies (Node.js >= 24)
cd Desktop
npm ci --ignore-scripts

# 2. Typecheck, build, and run offline Desktop tests
npm run typecheck
node scripts/build.mjs
node --test tests/*.test.mjs

# 3. Build and test the sibling CLI
cd ../CLI
node scripts/build.mjs
node --test tests/cli.test.mjs
```

Use `nexora license --json` to inspect local community capabilities and `nexora update --check --manifest FILE.json` to inspect a local update manifest offline.
