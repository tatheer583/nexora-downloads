# Linux Installation & Data Storage (`.deb` & Portable `.tar.gz`)

Nexora AI Desktop supports 64-bit Linux via Debian/Ubuntu packages (`.deb`) and portable bundles (`.tar.gz`). Always verify the SHA-256 checksum against `SHA256SUMS.txt` on GitHub Releases before installing.

## Debian / Ubuntu / Mint / Pop!_OS (`.deb`)
```bash
sudo apt install ./NexoraAIDesktop-<version>-linux-amd64.deb
```

## Fedora / Arch / openSUSE / Any Linux x64 (`.tar.gz`)
```bash
tar -xzf NexoraAIDesktop-<version>-linux-x64.tar.gz
cd nexora-ai-desktop
./install-desktop-entry.sh
```

## Local Data, Keyring & Offline Update Posture
- **SQLite Workspace:** Stored safely outside the install directory at `~/.config/Nexora AI Desktop/nexora-desktop.db` across upgrades and package removals.
- **Credential Protection:** Uses OS Secret Service (`gnome_libsecret` / KWallet) when available. When only insecure `basic_text` is available, Desktop refuses insecure disk persistence and falls back to session-only memory while preserving previously OS-encrypted secrets.
- **Updates in Community Preview:** Live automatic update checks and downloads are currently disabled (`HOLD`) in the Community Preview source build. Inspect local update manifests offline via `nexora update --check --manifest ./update-manifest.json`.
