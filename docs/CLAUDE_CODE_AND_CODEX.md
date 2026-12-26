# Claude Code & OpenAI Codex Status (Community Preview)

> **Status: On `HOLD` in Community Preview.**  
> Automated sign-in launch (`claude auth login`, `codex login`) and automated CLI execution are intentionally disabled fail-closed in the current Nexora AI Community Preview source build pending provider terms and account-scope clearance.

## Available Today in Community Preview
- **Offline Deterministic Engine (`offline_fixture`):** Works immediately with zero external accounts or API spend.
- **Optional Local Ollama (`local_ollama`):** Loopback-only (`127.0.0.1` / `localhost` / `[::1]`) with `/api/show` local metadata verification. Set `OLLAMA_NO_CLOUD=1` on your Ollama server for strict offline operation.

See [docs/models-claude-code.md](./models-claude-code.md), [docs/models-codex-cli.md](./models-codex-cli.md), and [docs/models-local-ollama.md](./models-local-ollama.md) for detailed boundaries.
