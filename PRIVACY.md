# Privacy Policy — Nexora AI & Release Portal

**Effective Date:** December 25, 2026  
**Publisher:** Nexora Digital Labs

## 1. Public Website (`tatheer583.github.io/nexora-downloads`)

- This documentation and download website is a static site hosted on GitHub Pages.
- It uses **no third-party analytics trackers, advertising pixels, or tracking cookies**.
- Downloading releases or install scripts serves files directly from GitHub Pages and GitHub Releases subject to GitHub's standard hosting logs.
- The interactive workflow simulator on the website runs 100% client-side in your browser using clearly labeled **DEMONSTRATION DATA** and sends nothing to external servers.

## 2. Nexora AI Desktop & Nexora CLI

- **Local-First Storage:** Workspaces, AI employee state, task queues, approval records, and token ledgers are stored locally on your machine in SQLite (`%LOCALAPPDATA%` / `~/.nexora`).
- **Offline Capable:** Both Desktop and CLI can run offline without connecting to external model providers.
- **No Unsolicited Telemetry:** Nexora AI does not collect background usage analytics or transmit local workspace data without explicit user configuration.
- **Optional External Connectors:** If you explicitly configure an external AI provider (for example OpenAI, Google Gemini, Anthropic, T3 Code MCP, Antigravity ACP, or Google Colab `.ipynb` export), prompts and payloads are transmitted only to the endpoint you configure using credentials you supply.
- **Secret Handling:** Nexora Desktop uses OS-level secret encryption (`safeStorage` on Windows DPAPI) and redacts secrets from logs and exports.
