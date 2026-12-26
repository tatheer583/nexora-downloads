# SQLite Storage, Performance PRAGMAs & Reversible Migrations (`v1`–`v4`)

Nexora stores all local workspace state in `nexora-desktop.db` inside the OS application data directory (`%APPDATA%\Nexora AI Desktop` on Windows, `~/.config/Nexora AI Desktop` on Linux) — strictly outside the application install directory so upgrades never wipe user data.

## Performance & Crash-Safety PRAGMAs
Applied automatically on every database open (`Desktop/src/main/db.ts`):
- `PRAGMA journal_mode = WAL` — concurrent reads + atomic writes
- `PRAGMA synchronous = NORMAL` — fast WAL commits safe against process crashes
- `PRAGMA cache_size = -16000` — 16 MB in-memory page cache
- `PRAGMA temp_store = MEMORY` — zero temp disk churn for queries/sorting
- `PRAGMA busy_timeout = 5000` & `PRAGMA foreign_keys = ON`

## Reversible Schema Versions
| Version | Migration Name | Purpose |
| --- | --- | --- |
| `v1` | `core_workspace_employees_chat_workflows_business` | Workspaces, employees, conversations, messages, workflows, runs, sales, proposals, approvals, projects, finance, knowledge, activity |
| `v2` | `usage_ledger_prices_quotas_budgets_colab_sync` | Authoritative token meter, price rules, quota snapshots, transactional budget reservations, Colab jobs, protected secrets |
| `v3` | `workspace_company_profile_details` | Company description, industry, website, and leadership/contact fields |
| `v4` | `user_ai_models_and_colab_profile` | Dynamic `user_ai_models` table + Colab account email, default runtime, and MCP command |

## Verified Backups & Restore
Backups use SQLite `VACUUM INTO` followed immediately by `PRAGMA integrity_check`. Corrupt backups are rejected before touching the live database.
