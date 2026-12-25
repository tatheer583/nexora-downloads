# Windows SmartScreen Guide ("Windows protected your PC")

When installing a preview release of **Nexora AI Desktop** on Windows 10 or Windows 11, Microsoft Defender SmartScreen may display:

> **"Windows protected your PC — Microsoft Defender SmartScreen prevented an unrecognized app from starting."**

## Why This Happens
Windows shows this prompt automatically for **any** new `.exe` installer downloaded from the web that has not yet been digitally signed with a paid Authenticode Code Signing Certificate. It does **not** mean the installer is infected — Nexora AI Desktop is built cleanly in GitHub Actions with full SHA-256 verification and strict Electron sandbox isolation.

## How to Verify & Install Safely
1. Verify the SHA-256 hash in PowerShell matches `SHA256SUMS.txt` on the release page:
   ```powershell
   Get-FileHash .\NexoraAIDesktop-Setup-<version>-x64.exe -Algorithm SHA256
   ```
2. Run the verified installer.
3. In the SmartScreen window, click **More info**, confirm the file name matches, and click **Run anyway**.

Once installed, future updates download and verify SHA-256 automatically inside Nexora AI Desktop.
