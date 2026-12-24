# Linux Installation & Verified Auto-Updates (`.deb` & Portable `.tar.gz`)

Nexora AI Desktop publishes native 64-bit Linux packages alongside Windows x64 on every release.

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

## Verified Updates & Data Location
- Your SQLite workspace lives safely in `~/.config/Nexora AI Desktop/nexora-desktop.db` across upgrades.
- Built-in updater checks `update-manifest.json`, downloads the matching Linux package, verifies its **SHA-256** checksum, and provides the exact upgrade command.
