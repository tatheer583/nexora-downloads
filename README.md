# Nexora AI — Commercial AI Workforce Desktop, CLI & Release Portal

> **The best workspace to manage your AI workforce.**  
> Built by **Nexora Digital Labs** (Founder: Muhammad Tatheer) — cross-platform for **Windows**, **Linux**, and your **terminal**, designed with a pure-black high-contrast studio UI, 15-second company setup, human-in-the-loop approvals, and SHA-256 verified automatic updates.

[![Live Website](https://img.shields.io/badge/Website-Live_on_GitHub_Pages-000000?style=flat-square&logo=github)](https://tatheer583.github.io/nexora-downloads/)
[![Releases](https://img.shields.io/badge/Releases-Windows_%2B_Linux_%2B_CLI-ffffff?style=flat-square&logo=github)](https://github.com/tatheer583/nexora-downloads/releases)
[![Security](https://img.shields.io/badge/Downloads-SHA--256_Verified-4ade80?style=flat-square)](https://github.com/tatheer583/nexora-downloads/releases)

---

## About This Project

**Nexora AI** solves a core problem for modern founders, developers, and agencies: coordinating multiple AI employees, research pipelines, proposals, projects, and coding tools **without losing control of privacy, spending, or external actions**.

Instead of scattering prompts across browser tabs or trusting cloud bots with unapproved actions, Nexora AI runs a **local-first, pure-black desktop workbench and CLI** backed by crash-safe WAL SQLite:

- **15-Second Startup Company Setup:** Enter your company name and plain-English description (or pick a 1-click starter preset) and Nexora automatically extracts your industry, services, target markets, and website offline — syncing your company profile directly to every AI employee.
- **Multi-Agent Workforce with Strict Human Governance:** 13 editable AI employee templates (inactive by default), visual no-code DAG workflow studio, and immutable version-bound owner approval gates (**Zero Auto-Send**).
- **Authoritative Token & Cost Accounting:** Separates local Nexora runs from provider totals (UTC) and Google Colab hardware minutes, with transactional budget reservations and strict cost caps.
- **Cross-Platform + Automatic Updates:** Native installers for **Windows x64 (`Setup.exe`)**, **Linux x64 (`.deb` + Portable `.tar.gz`)**, and **Nexora CLI** (`nexora update --apply`), all backed by a SHA-256 verified `update-manifest.json` feed.
- **Commercial Two-Repository Architecture:** All closed-source code, backend licensing logic, and business operations stay private inside `tatheer583/TabX`, while verified public binaries, docs, and the official website publish automatically here via a restricted GitHub App.

---

## Screenshots (Real Working Builds)

### Official Website (`https://tatheer583.github.io/nexora-downloads/`)
![Nexora AI Official Website Hero](public/screenshots/website-hero.png)

### 15-Second Startup Company Setup & Auto-Fill from Description
![Nexora AI Desktop 15-Second Startup Wizard](public/screenshots/desktop-onboarding.png)

### Pure-Black Main Workspace & Multi-Agent Chat
![Nexora AI Desktop Workspace & Chat](public/screenshots/desktop-workspace-chat.png)

### Visual Multi-Agent Workflow Studio & Step Inspector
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
