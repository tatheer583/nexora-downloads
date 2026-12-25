# Windows SmartScreen Guide ("Windows protected your PC")

When installing an unsigned preview release of **Nexora AI Desktop** on Windows 10 or Windows 11, Microsoft Defender SmartScreen may display:

> **"Windows protected your PC — Microsoft Defender SmartScreen prevented an unrecognized app from starting."**

## Why This Happens
Windows shows this prompt automatically for **any** new `.exe` installer downloaded from the web that has not yet been digitally signed with an Authenticode Code Signing Certificate. It indicates the installer is unsigned — always verify its SHA-256 checksum against `SHA256SUMS.txt` on the official GitHub Release page before deciding whether to run it.

## How to Verify Before Running
1. Verify the SHA-256 hash in PowerShell matches `SHA256SUMS.txt` on [GitHub Releases](https://github.com/tatheer583/nexora-downloads/releases):
   ```powershell
   Get-FileHash .\NexoraAIDesktop-Setup-<version>-x64.exe -Algorithm SHA256
   ```
2. Run the verified installer.
3. In the SmartScreen window, click **More info**, confirm the file name matches, and click **Run anyway** only if the SHA-256 hash matched `SHA256SUMS.txt`.

> **Note:** Checksum verification confirms file integrity against the release feed, not publisher code-signing identity. In the Community Preview source build, live automatic update checks and downloads remain disabled (`HOLD`) until a signed release pipeline is authorized.
