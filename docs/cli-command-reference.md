# Nexora CLI Command Reference

Requires Node.js >= 22.14 (Node 24 recommended, built-in `node:sqlite`). Pass `--db <path>` to target a custom or disposable SQLite database. The CLI cannot persist credentials through Desktop's OS keychain — manage keys in Desktop. Passing `--api-key` in CLI arguments is rejected. Removing a model profile deletes only its dedicated local slot and leaves remote keys and CLI sessions unchanged.

> **Community Preview Provider Policy:** Only deterministic offline mode (`offline_fixture`) and explicit loopback-only Local Ollama (`local_ollama`) are enabled for execution. All external hosted APIs (`gemini_api`, `openai_api`, `anthropic_api`, `openai_compatible`), subscription CLIs (`claude_code`, `codex_cli`, `antigravity`), `t3` MCP, live `colab-mcp`, and live update downloads are on **`HOLD`** and fail closed.

## Core Commands
```bash
nexora --version
nexora init --company "Acme Studio" --timezone "Asia/Karachi"
nexora doctor [--json]
nexora status [--json]
nexora company [--name "Acme"] [--description "..."] [--auto-fill] [--json]
nexora activity [--limit 20] [--json]
```

## AI Model Profiles (Local Ollama Recommended)
```bash
nexora models list [--json]
nexora models add --connector local_ollama --model qwen2.5:7b --base-url http://127.0.0.1:11434 --label "Local Ollama" --default
nexora models enable <id-or-label>
nexora models disable <id-or-label>
nexora models remove <id-or-label>
```
*(External connectors such as `claude_code`, `codex_cli`, `gemini_api`, `openai_api`, `anthropic_api`, `openai_compatible`, `t3`, and `antigravity` may be stored as local profile entries, but execution remains on **`HOLD`** until cleared.)*

## Google Colab (Data-Only JSON), Workflows, Approvals & Offline Manifest Inspection
```bash
nexora colab status [--json]
nexora colab export --runtime cpu --title "Synthetic job" --out ./job.json
nexora workflows [--json]
nexora workflows run [workflow-id] --input "Review requirements" [--json]
nexora approvals [--json]
nexora run --demo [--json]
nexora usage [--fixture] [--json]
nexora license [--json]
nexora update --check --manifest ./update-manifest.json [--json]
```
*(Live update checks without `--manifest` and `--apply` are disabled in Community Preview.)*
