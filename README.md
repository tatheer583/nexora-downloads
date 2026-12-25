# Nexora AI — Commercial AI Workforce Desktop, CLI & Release Portal

> **The best workspace to manage your AI workforce.**  
> Built by **Nexora Digital Labs** (Founder: Muhammad Tatheer) — cross-platform for **Windows**, **Linux**, and your **terminal**, designed with a pure-black high-contrast studio UI, 15-second company setup, human-in-the-loop approvals, and SHA-256 verified automatic updates.

[![Live Website](https://img.shields.io/badge/Website-Live_on_GitHub_Pages-000000?style=flat-square&logo=github)](https://tatheer583.github.io/nexora-downloads/)
[![Releases](https://img.shields.io/badge/Releases-Windows_%2B_Linux_%2B_CLI-ffffff?style=flat-square&logo=github)](https://github.com/tatheer583/nexora-downloads/releases)
[![Security](https://img.shields.io/badge/Downloads-SHA--256_Verified-4ade80?style=flat-square)](https://github.com/tatheer583/nexora-downloads/releases)

---

## Nexora on your phone

[Open My tasks](https://tatheer583.github.io/nexora-downloads/?mobile) in a phone browser. Create a task or import a Desktop Markdown export (up to 64 KB). Select ChatGPT, Claude or Gemini for that task. **Copy brief** puts the instructions on your clipboard. Open the chosen app, paste the brief yourself, and verify the answer before marking the task done.

Tasks stay in browser storage on this device. Clearing site data removes them. Export important notes first. Keep confidential information out of this public website. Desktop accounts, model credentials and approvals do not sync to the phone.

<img src="public/screenshots/mobile-tasks.png" width="270" alt="Task progress and filters on a phone"> <img src="public/screenshots/mobile-brief.png" width="270" alt="Editing a mobile task and choosing an AI app">

Screenshots use sample tasks in Chrome at a 390 px phone viewport.



## About This Project

**Nexora AI** solves a core problem for modern founders, developers, and agencies: coordinating multiple AI employees, research pipelines, proposals, projects, and coding tools **without losing control of privacy, spending, or external actions**.

Instead of scattering prompts across browser tabs or trusting cloud bots with unapproved actions, Nexora AI runs a **local-first, pure-black desktop workbench and CLI** backed by crash-safe WAL SQLite:

- **Zero Lock-In Pluggable AI Providers (Add / Sign In / Remove Freely):** Connect **Claude Code** (`claude auth login`), **OpenAI Codex** (`codex login`), **Google Gemini**, **OpenAI**, **Anthropic Claude**, **OpenRouter**, **Groq**, **DeepSeek**, **Local Ollama**, **T3 Code**, **Antigravity**, or **any custom OpenAI-compatible URL** — toggle or remove any model anytime (removing automatically wipes its OS-encrypted API key).
- **Google Colab Heavy-Task Engine (Live MCP + `.ipynb` Fallback):** Offload heavy GPU/ML/data work to **Google Colab** via official `googlecolab/colab-mcp` live stdio bridge (with prerequisite detection & `mcp.json` generator) or zero-setup `.ipynb` notebook export + validated JSON import.
- **Clutter-Free Studio UI & Guided Setup:** Pure-black (`#000000`) & crisp white (`#FFFFFF`) workspace with top-corner `← Back` navigation, 2-step onboarding with company description auto-fill, 1-click workflow templates, human approval gates (**Zero Auto-Send**), and SHA-256 verified automatic updates for **Windows x64** and **Linux x64**.

---

## Screenshots (Real Working Builds)

### Official Website (`https://tatheer583.github.io/nexora-downloads/`)
![Nexora AI Official Website Hero](public/screenshots/website-hero.png)

### Minimal 2-Step Company & AI Setup (With Top-Corner Back Navigation)
![Nexora AI Desktop 2-Step Startup Wizard](public/screenshots/desktop-onboarding.png)

### Clutter-Free Pure-Black Chat Workspace
![Nexora AI Desktop Workspace & Chat](public/screenshots/desktop-workspace-chat.png)

### Pluggable AI Models Hub (Claude Code, OpenAI Codex, OpenRouter, Groq, Ollama & Custom)
![Nexora AI Dynamic Models Hub](public/screenshots/desktop-models-hub.png)

### Google Colab Heavy-Task MCP & GPU Account Setup
![Nexora AI Google Colab MCP](public/screenshots/desktop-colab-mcp.png)

### Guided Workflows & Live Step Inspector
![Nexora AI Desktop Workflow Studio](public/screenshots/desktop-workflow.png)

### Security Posture & SHA-256 Verified Automatic Updates
![Nexora AI Desktop Security & Auto-Updates](public/screenshots/desktop-security-updates.png)

---

## 30-Second Installation

### Windows (x64 Desktop)
1. Download **`NexoraAIDesktop-Setup-<version>-x64.exe`** from [GitHub Releases](https://github.com/tatheer583/nexora-downloads/releases) or [tatheer583.github.io/nexora-downloads](https://tatheer583.github.io/nexora-downloads/#downloads).
2. Verify checksum (`Get-FileHash .\NexoraAIDesktop-Setup-*.exe -Algorithm SHA256` against `SHA256SUMS.txt`).
3. Run the installer — future updates download and verify automatically inside the app.

### Linux (x64 Desktop — `.deb` & Portable `.tar.gz`)
- **Debian / Ubuntu / Mint / Pop!_OS:**
  ```bash
  sudo apt install ./NexoraAIDesktop-<version>-linux-amd64.deb
  ```
- **Any 64-bit Linux Distro (Fedora / Arch / openSUSE):**
  ```bash
  tar -xzf NexoraAIDesktop-<version>-linux-x64.tar.gz
  ./nexora-ai-desktop/install-desktop-entry.sh
  ```

### Nexora CLI (Windows, Linux & macOS · Node.js >= 22.14)
- **Windows PowerShell:**
  ```powershell
  irm https://tatheer583.github.io/nexora-downloads/install.ps1 | iex
  ```
- **Linux / macOS:**
  ```bash
  curl -fsSL https://tatheer583.github.io/nexora-downloads/install.sh | bash
  ```
- **Self-Update Anytime:**
  ```bash
  nexora update --check
  nexora update --apply
  ```

---

## Automated Commercial Release Flow

```mermaid
flowchart LR
  A["Private Repo: tatheer583/TabX<br/>npm run release -- 1.0.x"] --> B["GitHub Actions (Parallel)<br/>Windows x64 + Linux .deb/.tar.gz + CLI"]
  B --> C["Commercial Security Audit<br/>Allowlist + Archive Scan + app.asar + SHA-256"]
  C --> D["Restricted GitHub App<br/>Scoped ONLY to nexora-downloads"]
  D --> E["Public GitHub Release<br/>Verified Binaries + SHA256SUMS.txt"]
  E --> F["publish-release.yml<br/>Syncs releases.json, update-manifest.json & Installers"]
  F --> G["GitHub Pages Live<br/>tatheer583.github.io/nexora-downloads"]
```

---

## Public Portal Links & Security

- **Live Website:** https://tatheer583.github.io/nexora-downloads/
- **GitHub Releases:** https://github.com/tatheer583/nexora-downloads/releases
- **Release Feed:** https://tatheer583.github.io/nexora-downloads/releases.json
- **Auto-Update Manifest:** https://tatheer583.github.io/nexora-downloads/update-manifest.json
- **Security Policy:** [SECURITY.md](./SECURITY.md)
- **Privacy Policy:** [PRIVACY.md](./PRIVACY.md)
- **Setup Guides:** [Claude Code & Codex](./docs/CLAUDE_CODE_AND_CODEX.md) · [Custom AI Providers](./docs/CUSTOM_AI_PROVIDERS.md) · [Google Colab MCP](./docs/GOOGLE_COLAB_MCP.md) · [Linux Install](./docs/LINUX_INSTALL.md) · [Keyboard Shortcuts](./docs/KEYBOARD_SHORTCUTS.md) · [SHA-256 Verification](./docs/CHECKSUM_VERIFICATION.md)
