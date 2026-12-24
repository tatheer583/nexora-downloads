# Nexora AI — Official Product Website & Public Release Portal

Official public website, documentation hub, interactive workflow demo, and binary release portal for **Nexora AI Desktop** and **Nexora CLI** by **Nexora Digital Labs**.

- **Live Website:** https://tatheer583.github.io/nexora-downloads/
- **GitHub Releases:** https://github.com/tatheer583/nexora-downloads/releases
- **Release Metadata API:** https://tatheer583.github.io/nexora-downloads/releases.json
- **Windows CLI Installer:** `irm https://tatheer583.github.io/nexora-downloads/install.ps1 | iex`
- **macOS / Linux CLI Installer:** `curl -fsSL https://tatheer583.github.io/nexora-downloads/install.sh | bash`

> **Repository Separation:** This repository (`tatheer583/nexora-downloads`) is strictly the **public distribution portal** (website source, verified install scripts, release metadata, and public GitHub Release binaries). Internal Nexora Digital Labs source code, credentials, client records, and private databases stay strictly private and are never committed here.

---

## Tech Stack

- **React 19 + TypeScript + Vite 6** (configured with `base: '/nexora-downloads/'` for GitHub Pages subpath deployment)
- **Tailwind CSS v4**
- **Framer Motion** (subtle floating mascot & section transitions)
- **Lucide React** (crisp developer iconography)
- **Node built-in test runner** (`npm test`) for automated dist, subpath, checksum, and privacy/secret audits

---

## Local Development

```bash
npm install
npm run dev
```

Run checks locally before pushing:

```bash
npm run typecheck
npm run build
npm test
```

---

## How Future Releases Work (Automated)

1. **Build binaries in the private repository** using `.github/workflows/desktop-windows-manual.yml` (or locally via `Desktop/npm run make` and `CLI/npm run pack:release`), producing:
   - `NexoraAIDesktop-Setup-<version>-x64.exe`
   - `nexora-cli-<version>.zip`
   - `nexora-cli-<version>.tar.gz`
   - `SHA256SUMS.txt`
2. **Publish a GitHub Release** in `tatheer583/nexora-downloads` (for example `v1.0.1` or `v1.1.0`) and attach those 4 files (or trigger automated dispatch from the private workflow with a scoped `NEXORA_RELEASES_TOKEN`).
3. **Automatic Website Sync & Redeploy:**
   - `.github/workflows/publish-release.yml` automatically fires when a release is published/edited (or via manual `workflow_dispatch`), reads the release assets and `SHA256SUMS.txt`, runs `scripts/update-release-manifest.mjs`, updates:
     - `public/releases.json`
     - `public/install.ps1` (pinned version + SHA-256)
     - `public/install.sh` (pinned version + SHA-256)
     - `public/sitemap.xml`
   - Commits the updated manifest, builds and tests `dist/`, and redeploys GitHub Pages automatically.

---

## Security & Privacy

- See [SECURITY.md](./SECURITY.md) for checksum verification and vulnerability reporting.
- See [PRIVACY.md](./PRIVACY.md) for the website and Nexora AI local-first privacy policy.
