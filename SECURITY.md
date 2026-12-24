# Security Policy — Nexora AI

## Verifying Downloads

Every public Nexora AI Desktop installer and Nexora CLI archive published on [GitHub Releases](https://github.com/tatheer583/nexora-downloads/releases) ships with a `SHA256SUMS.txt` file.

### Windows (PowerShell)

```powershell
Get-FileHash .\NexoraAIDesktop-Setup-1.0.0-x64.exe -Algorithm SHA256
```

Compare the output hash against `SHA256SUMS.txt` on the corresponding GitHub Release page before executing any installer.

### macOS / Linux

```bash
sha256sum nexora-cli-1.0.0-preview.1.tar.gz
# or on macOS:
shasum -a 256 nexora-cli-1.0.0-preview.1.tar.gz
```

The official `install.ps1` and `install.sh` scripts verify the downloaded archive's SHA-256 against the pinned checksum before extracting.

## Preview Build Signing Disclosure

`v1.0.0-preview.1` Windows installers are currently **unsigned preview builds**. Windows SmartScreen may display an "Unknown publisher" warning until Authenticode code signing is added. Always verify the SHA-256 checksum against the official GitHub Release before running an unsigned preview build.

## Reporting a Vulnerability

Please report security issues privately using **GitHub Security Advisories** on `tatheer583/nexora-downloads` (`Security` → `Advisories` → `Report a vulnerability`). Do not post active exploits, API keys, or private workspace dumps in public issues.
