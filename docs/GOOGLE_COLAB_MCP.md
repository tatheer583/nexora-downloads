# Running Heavy GPU / ML Tasks on Google Colab

Offload heavy workloads to **Google Colab** (CPU, Tesla T4 GPU, or NVIDIA L4 GPU) right from Nexora AI Desktop or Nexora CLI.

## Option A: Live Official `googlecolab/colab-mcp` Bridge
1. Ensure `uv` is installed (`pip install uv`).
2. Open **Connections → ☁ Google Colab (Heavy Tasks)** in Nexora AI Desktop.
3. Choose your default hardware (`CPU`, `T4 GPU`, or `L4 GPU`) and click **Open Google Colab & Sign In ↗**.
4. Click **Connect Colab MCP** to connect via `uvx git+https://github.com/googlecolab/colab-mcp` and view live Colab tools.

## Option B: Zero-Setup `.ipynb` Heavy-Task Export
Click **☁ Heavy Task → Colab** from Chat (or run `nexora colab export --runtime t4`) to generate a self-contained `.ipynb` notebook with zero secrets embedded, run Cells 1–3 in Google Colab, and import the validated result JSON back into Nexora.
