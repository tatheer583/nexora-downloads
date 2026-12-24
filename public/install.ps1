# Nexora AI CLI Installer for Windows PowerShell
# Verifies SHA-256 before extracting. Requires Node.js >= 22.14 (built-in node:sqlite).
$ErrorActionPreference = 'Stop'

$Version = '1.0.0-preview.2'
$ZipUrl = "https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.0-preview.2/nexora-cli-1.0.0-preview.2.zip"
$ExpectedSha256 = '7F8E044DDC1693F8DA3F930DDB30AC7034189C04886D70905856B5A68F5456A1'
$InstallDir = if ($env:NEXORA_INSTALL_DIR) { $env:NEXORA_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'NexoraCLI' }

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    throw 'Node.js >= 22.14 is required to run Nexora CLI. Install Node.js LTS from https://nodejs.org/ and retry.'
}

$tmpZip = Join-Path $env:TEMP "nexora-cli-$Version.zip"
Write-Host "Downloading Nexora CLI v$Version..." -ForegroundColor Cyan
Invoke-WebRequest -Uri $ZipUrl -OutFile $tmpZip -UseBasicParsing

$actualHash = (Get-FileHash -Path $tmpZip -Algorithm SHA256).Hash.ToUpperInvariant()
if ($actualHash -ne $ExpectedSha256) {
    Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue
    throw "SHA-256 mismatch! Expected $ExpectedSha256, got $actualHash. Aborting install."
}
Write-Host "SHA-256 verified ($actualHash)" -ForegroundColor Green

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
Expand-Archive -Path $tmpZip -DestinationPath $InstallDir -Force
Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue

# Add InstallDir to current user PATH if missing (set NEXORA_SKIP_PATH=1 to skip)
if ($env:NEXORA_SKIP_PATH -ne '1') {
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not ($userPath -split ';' | Where-Object { $_.TrimEnd('\') -ieq $InstallDir.TrimEnd('\') })) {
        $newPath = if ($userPath) { "$userPath;$InstallDir" } else { $InstallDir }
        [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
        $env:Path = "$env:Path;$InstallDir"
        Write-Host "Added $InstallDir to your User PATH." -ForegroundColor Yellow
    }
}

Write-Host "`nNexora CLI installed successfully!" -ForegroundColor Green
& (Join-Path $InstallDir 'nexora.cmd') --version
Write-Host "Try: nexora init   |   nexora doctor   |   nexora run --demo   |   nexora help"
