# Verifying SHA-256 Checksums Before Installing

Every Nexora AI Desktop installer and CLI archive includes a cryptographic SHA-256 checksum published in `SHA256SUMS.txt` on GitHub Releases and in `releases.json`.

## Windows (PowerShell)
```powershell
Get-FileHash .\NexoraAIDesktop-Setup-<version>-x64.exe -Algorithm SHA256
```

## Linux / macOS
```bash
sha256sum NexoraAIDesktop-<version>-linux-amd64.deb
sha256sum -c SHA256SUMS.txt --ignore-missing
```

Compare the printed hash with `SHA256SUMS.txt` on the official release page at [github.com/tatheer583/nexora-downloads/releases](https://github.com/tatheer583/nexora-downloads/releases).
