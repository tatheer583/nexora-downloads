# Google Colab Data-Only Job Exchange (Community Preview)

> **Live `colab-mcp` Subprocess Execution: On `HOLD` in Community Preview.**  
> Spawning live `googlecolab/colab-mcp` processes is intentionally disabled fail-closed in this Community Preview build.

## Data-Only Job JSON Exchange (Available Today)
Nexora AI supports a strictly scoped, **data-only JSON** workflow with zero embedded `.ipynb` notebooks or executable code cells:

1. **Export Job JSON:** Use **Connections → Google Colab → Export a Colab job** in Desktop or run `nexora colab export --runtime cpu --title "Task" --out ./job.json` in CLI.
   - Only strictly allowlisted fields (`schemaVersion`, job identifiers, `title`, `objective`, `runtimePreference`, optional `market`, and clean `https://` `sourceReferences`) are written to a new `.json` file (`0600` exclusive write).
   - Review all text before sharing; never include secrets or private credentials.
2. **Import Validated Result JSON:** Paste or import the result JSON in Desktop.
   - Unknown or mismatched workspace/job/step/attempt IDs and duplicate imports are rejected.
   - Any imported `approved` flag is unconditionally stripped; results are staged for manual owner review.
   - Colab GPU/CPU runtime minutes are tracked separately from AI token counts.

See [docs/colab-mcp-heavy-tasks.md](./colab-mcp-heavy-tasks.md) and [docs/colab-notebook-schema.md](./colab-notebook-schema.md) for the exact schema and boundaries.
