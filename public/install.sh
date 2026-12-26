#!/usr/bin/env bash
# Nexora AI CLI Installer for macOS and Linux
# Verifies SHA-256 before extracting. Requires Node.js >= 22.14 (built-in node:sqlite).
set -euo pipefail

VERSION="1.0.1-preview.9"
TARBALL_URL="https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.1-preview.9/nexora-cli-1.0.1-preview.9.tar.gz"
EXPECTED_SHA256="82139DC193108A3B31736FF75F7C11689CD1427633E52DEF9AE81C854DBE2CAF"
INSTALL_DIR="${NEXORA_INSTALL_DIR:-${HOME}/.local/share/nexora-cli}"
BIN_DIR="${NEXORA_BIN_DIR:-${HOME}/.local/bin}"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js >= 22.14 is required. Install from https://nodejs.org/ and retry." >&2
  exit 1
fi

TMP_FILE="$(mktemp -t nexora-cli.XXXXXX.tar.gz)"
trap 'rm -f "$TMP_FILE"' EXIT

echo "Downloading Nexora CLI v${VERSION}..."
curl -fsSL "$TARBALL_URL" -o "$TMP_FILE"

if command -v sha256sum >/dev/null 2>&1; then
  ACTUAL_SHA256="$(sha256sum "$TMP_FILE" | awk '{print toupper($1)}')"
elif command -v shasum >/dev/null 2>&1; then
  ACTUAL_SHA256="$(shasum -a 256 "$TMP_FILE" | awk '{print toupper($1)}')"
else
  echo "Error: sha256sum or shasum is required to verify download integrity." >&2
  exit 1
fi

if [ "$ACTUAL_SHA256" != "$EXPECTED_SHA256" ]; then
  echo "Error: SHA-256 mismatch! Expected ${EXPECTED_SHA256}, got ${ACTUAL_SHA256}." >&2
  exit 1
fi
echo "SHA-256 verified (${ACTUAL_SHA256})"

mkdir -p "$INSTALL_DIR" "$BIN_DIR"
tar -xzf "$TMP_FILE" -C "$INSTALL_DIR"
chmod +x "${INSTALL_DIR}/nexora" "${INSTALL_DIR}/nexora.mjs"
ln -sf "${INSTALL_DIR}/nexora" "${BIN_DIR}/nexora"

echo ""
echo "Nexora CLI installed to ${BIN_DIR}/nexora"
"${BIN_DIR}/nexora" --version
echo "Ensure ${BIN_DIR} is in your PATH, then run: nexora init && nexora doctor"
