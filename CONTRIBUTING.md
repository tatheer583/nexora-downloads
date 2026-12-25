# Contributing to Nexora AI (Community Source Tree)

**Lead Maintainer:** Muhammad Tatheer  
**Covered Source Scope:** `Desktop/`, `CLI/`, and the 11 community docs listed in [COMMUNITY_LICENSE_SCOPE.md](./COMMUNITY_LICENSE_SCOPE.md) (Apache License 2.0).

---

## 1. Open-Core & Provider Boundaries

- **In scope:** Local-first Desktop UI, SQLite persistence and reversible migrations, workflow/approval engine, token accounting, security/packaging tests, CLI workflows, and community documentation.
- **Out of scope:** Commercial licensing/entitlement systems, cloud/notebook execution templates, signing/release secrets, and private business operations (maintained privately outside this repository).
- **External AI providers & live Colab MCP (`HOLD`):** All external hosted APIs, subscription CLI wrappers (`claude_code`, `codex_cli`, `antigravity`), `t3` MCP, custom hosted endpoints, and live `colab-mcp` subprocesses are intentionally held fail-closed in this Community Preview build. Pull requests enabling external providers or removing fail-closed guards will not be merged unless explicitly cleared by the maintainer.

---

## 2. Developer Certificate of Origin (DCO)

All prospective contributions require a DCO 1.1 sign-off trailer in every commit message (`git commit -s`):

```text
Signed-off-by: Your Full Name <your.email@example.com>
```

By adding this line, you certify under [DCO 1.1](https://developercertificate.org/) that you have the right to submit the contribution under the **Apache License 2.0** (matching [COMMUNITY_LICENSE_SCOPE.md](./COMMUNITY_LICENSE_SCOPE.md)).

---

## 3. Required Offline Verification Before Submitting a PR

Run all checks locally using **fictional/synthetic inputs only** (no real API keys, no live paid API calls, no `--no-sandbox`):

```bash
# Desktop checks (Node.js >= 24)
cd Desktop
npm ci --ignore-scripts
npm run typecheck
node scripts/build.mjs
node --test tests/*.test.mjs

# CLI checks
cd ../CLI
node scripts/build.mjs
node --test tests/cli.test.mjs
```

### Mandatory Security & Hygiene Rules
- Never commit `.env*`, API keys, certificates, `.db`/`.sqlite*` files, notebooks, or real customer/personal data.
- Never weaken Electron `sandbox`, `contextIsolation`, `nodeIntegration: false`, strict CSP (`connect-src 'none'`), 76-channel IPC sender validation, or Linux `basic_text` credential refusal.
- Never introduce silent fallback from a blocked, held, or quota-exhausted model to another provider or offline template.
- Keep `Desktop/forge.config.cjs` and `Desktop/scripts/verify-package.mjs` strictly enforcing the exact 9-file `app.asar` allowlist.

---

## 4. Security Issues & Brand Policy

- Do **not** report security vulnerabilities in public issues; follow [SECURITY.md](./SECURITY.md).
- Respect the brand and fork naming boundaries in [TRADEMARKS.md](./TRADEMARKS.md).
