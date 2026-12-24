export interface DesktopPlatformAsset {
  label: string;
  available: boolean;
  preview: boolean;
  signed: boolean;
  fileName: string | null;
  downloadUrl: string | null;
  sizeBytes: number | null;
  sizeLabel: string;
  sha256: string | null;
  secondaryPackage?: {
    label: string;
    fileName: string;
    downloadUrl: string;
    sizeBytes: number;
    sizeLabel: string;
    sha256: string;
  } | null;
  requirements: string;
  installSteps: string[];
}

export interface ReleasesManifest {
  product: string;
  company: string;
  latestVersion: string;
  tag: string;
  releaseStatus: string;
  releaseDate: string;
  releasesUrl: string;
  releaseTagUrl: string;
  checksumsUrl: string;
  desktop: Record<'windows-x64' | 'windows-arm64' | 'macos' | 'linux', DesktopPlatformAsset>;
  cli: {
    version: string;
    npmPublished: boolean;
    nodeRequirement: string;
    windowsZip: { fileName: string; downloadUrl: string; sizeBytes: number; sizeLabel: string; sha256: string };
    unixTarball: { fileName: string; downloadUrl: string; sizeBytes: number; sizeLabel: string; sha256: string };
    installScripts: { powershell: string; bash: string };
  };
  changelog: Array<{ version: string; date: string; status: string; highlights: string[] }>;
}

export const FALLBACK_MANIFEST: ReleasesManifest = {
  product: 'Nexora AI',
  company: 'Nexora Digital Labs',
  latestVersion: '1.0.0-preview.1',
  tag: 'v1.0.0-preview.1',
  releaseStatus: 'Preview (Unsigned Build)',
  releaseDate: '2026-12-25',
  releasesUrl: 'https://github.com/tatheer583/nexora-downloads/releases',
  releaseTagUrl: 'https://github.com/tatheer583/nexora-downloads/releases/tag/v1.0.0-preview.1',
  checksumsUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.0-preview.1/SHA256SUMS.txt',
  desktop: {
    'windows-x64': {
      label: 'Windows (x64)',
      available: true,
      preview: true,
      signed: false,
      fileName: 'NexoraAIDesktop-Setup-1.0.0-x64.exe',
      downloadUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.0-preview.1/NexoraAIDesktop-Setup-1.0.0-x64.exe',
      sizeBytes: 117865472,
      sizeLabel: '112.4 MB',
      sha256: '3D94D845335F8382FDE7F55A085F97E64ED6FB7BA24511A086B3F427E4E6D2BD',
      requirements: 'Windows 10 or Windows 11 (64-bit x64), 4 GB RAM, 400 MB disk space. No Node, Python, Git, or Docker needed.',
      installSteps: [
        'Download NexoraAIDesktop-Setup-1.0.0-x64.exe and optionally verify its SHA-256 checksum.',
        'Run the installer (unsigned preview build — confirm Windows SmartScreen after verifying SHA-256).',
        'Complete the 4-step setup wizard (defaults to Asia/Karachi; skip optional connectors to start offline).',
      ],
    },
    'windows-arm64': {
      label: 'Windows (ARM64)',
      available: false,
      preview: true,
      signed: false,
      fileName: null,
      downloadUrl: null,
      sizeBytes: null,
      sizeLabel: 'Planned',
      sha256: null,
      requirements: 'Native Windows ARM64 installer is planned. Windows x64 preview installer runs under Windows 11 emulation.',
      installSteps: ['Native ARM64 build is not yet published. Check GitHub Releases for upcoming assets.'],
    },
    macos: {
      label: 'macOS (Apple Silicon & Intel)',
      available: false,
      preview: true,
      signed: false,
      fileName: null,
      downloadUrl: null,
      sizeBytes: null,
      sizeLabel: 'Planned',
      sha256: null,
      requirements: 'macOS 13+ signed DMG is planned. Nexora CLI (.tar.gz) runs on macOS today with Node.js >= 22.14.',
      installSteps: ['macOS Desktop DMG is not yet published. Use the macOS Terminal CLI tab below.'],
    },
    linux: {
      label: 'Linux (AppImage / .deb)',
      available: false,
      preview: true,
      signed: false,
      fileName: null,
      downloadUrl: null,
      sizeBytes: null,
      sizeLabel: 'Planned',
      sha256: null,
      requirements: 'Linux AppImage/.deb desktop packages are planned. Nexora CLI (.tar.gz) runs natively today with Node.js >= 22.14.',
      installSteps: ['Linux desktop packages are not yet published. Use the Linux Terminal CLI tab below.'],
    },
  },
  cli: {
    version: '1.0.0-preview.1',
    npmPublished: false,
    nodeRequirement: 'Node.js >= 22.14 (built-in node:sqlite)',
    windowsZip: {
      fileName: 'nexora-cli-1.0.0-preview.1.zip',
      downloadUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.0-preview.1/nexora-cli-1.0.0-preview.1.zip',
      sizeBytes: 44609,
      sizeLabel: '43.6 KB',
      sha256: '687ED083AE33DA8230BB6114D3DF3529D18DC7C199789CF0C4067997FABD1DC8',
    },
    unixTarball: {
      fileName: 'nexora-cli-1.0.0-preview.1.tar.gz',
      downloadUrl: 'https://github.com/tatheer583/nexora-downloads/releases/download/v1.0.0-preview.1/nexora-cli-1.0.0-preview.1.tar.gz',
      sizeBytes: 44365,
      sizeLabel: '43.3 KB',
      sha256: 'BFC7F7EB4A0C0EA9BBB7A4292329F8A119916E9215BD2EB207F3E0A6ECA6CAA3',
    },
    installScripts: {
      powershell: 'irm https://tatheer583.github.io/nexora-downloads/install.ps1 | iex',
      bash: 'curl -fsSL https://tatheer583.github.io/nexora-downloads/install.sh | bash',
    },
  },
  changelog: [
    {
      version: '1.0.0-preview.1',
      date: '2026-12-25',
      status: 'Preview (Unsigned)',
      highlights: [
        'First public Windows x64 Desktop preview installer (Electron 35 + local WAL SQLite + 4-step resumable onboarding wizard).',
        'Real Nexora CLI package (nexora --version, init, doctor, agents, run, status, usage, help) with verified SHA-256 install scripts.',
        'Authoritative token accounting engine separating Nexora runs, Provider totals (UTC), and Colab hardware minutes.',
        'T3 Code outside-agent MCP connector, Antigravity ACP connector, and zero-bridge Google Colab .ipynb job exchange.',
        '13 inactive-by-default AI employee templates, no-code workflow builder with cycle/permission checks, and immutable version-bound owner approvals.',
      ],
    },
  ],
};

export interface FeatureItem {
  title: string;
  description: string;
  status: 'Implemented' | 'Optional / Policy-Gated' | 'Planned';
  category: string;
}

export const PRODUCT_FEATURES: FeatureItem[] = [
  { title: 'Multi-agent AI workforce', description: 'Coordinate specialized manager, researcher, analyst, developer, QA, and proposal roles across a unified workspace.', status: 'Implemented', category: 'Workforce' },
  { title: 'AI employee management', description: '13 editable templates plus plain-language & form employee creation. New profiles start inactive with minimal permissions, version history, rollback, and mid-run revocation.', status: 'Implemented', category: 'Workforce' },
  { title: 'Gemini integration', description: 'Supports Gemini Neon via T3 Code or Antigravity ACP plus direct Gemini API with exact usageMetadata accounting.', status: 'Implemented', category: 'Models' },
  { title: 'Antigravity integration', description: 'Detects standalone agy CLI, runs JSON-RPC over stdio (agy acp), and reads quota snapshots via agy usage --json.', status: 'Implemented', category: 'Tools' },
  { title: 'Pluggable AI Models (Zero Lock-In)', description: 'Add, sign in to, toggle, or remove Claude Code, OpenAI Codex, Gemini, OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, Ollama, or any custom endpoint.', status: 'Implemented', category: 'Models' },
  { title: 'Google Colab integration', description: 'Live official googlecolab/colab-mcp stdio bridge (uvx + GPU/CPU account setup) plus zero-bridge .ipynb export & validated result JSON import.', status: 'Implemented', category: 'Cloud Compute' },
  { title: 'Codex integration', description: 'Optional provider slot with explicit owner opt-in; disabled by default when quota is unavailable and never invoked silently.', status: 'Optional / Policy-Gated', category: 'Models' },
  { title: 'Local and cloud execution', description: 'Orchestration, approvals, and WAL SQLite stay local on your laptop while heavy notebooks or model inference run remotely with clear host labels.', status: 'Implemented', category: 'Architecture' },
  { title: 'Real-time workflow monitoring', description: 'Connected workflow graph, synchronized step list, timeline inspector, pause, cancel, and first-class waiting/quota/reconciliation states.', status: 'Implemented', category: 'Workflows' },
  { title: 'Token consumption tracking', description: 'Authoritative deduplicated ledger separating Nexora runs (local timezone) from Provider totals (UTC) with unmetered coverage indicators.', status: 'Implemented', category: 'Analytics' },
  { title: 'Model usage comparison', description: 'Rank models by known tokens and cost separately, normalize OpenAI/Anthropic/Gemini cache & reasoning overlap, and export CSV reports.', status: 'Implemented', category: 'Analytics' },
  { title: 'Task management', description: 'Structured @employee chat routing, DAG no-code workflow builder with cycle/depth/permission validation, and missed-run catch-up.', status: 'Implemented', category: 'Operations' },
  { title: 'Human approval system', description: 'Immutable version-bound approvals invalidated automatically on any edit. Proposal approval unlocks manual copy/export only — zero auto-send.', status: 'Implemented', category: 'Governance' },
  { title: 'Project management', description: 'Only founder-confirmed wins create linked delivery workspaces with milestones, design preview notes, code review, QA evidence, and checklists.', status: 'Implemented', category: 'Delivery' },
  { title: 'Research automation', description: 'Separates active posted projects from speculative business prospects, checks remote eligibility, deduplicates amendments, and rejects closed notices.', status: 'Implemented', category: 'Sales' },
  { title: 'Client management', description: 'Private workspace isolation, scoped company memory with prompt-injection stripping, permanent Do-Not-Contact suppression, and CRM JSON export.', status: 'Implemented', category: 'Sales' },
  { title: 'Cost monitoring', description: 'Exact decimal micro-USD estimation with effective-dated price rules, transactional concurrent budget reservations, and multi-currency finance ledgers.', status: 'Implemented', category: 'Analytics' },
];

export interface CliCommandDoc {
  cmd: string;
  summary: string;
  sampleOutput: string;
}

export const CLI_COMMANDS: CliCommandDoc[] = [
  { cmd: 'nexora --version', summary: 'Print the installed Nexora CLI version.', sampleOutput: 'nexora 1.0.0-preview.1' },
  { cmd: 'nexora init', summary: 'Initialize local OS app-data SQLite workspace, 13 inactive employee templates, and default workflow.', sampleOutput: 'Initialized Nexora workspace "My Company" (Asia/Karachi)\nEmployees: 13 seeded (all inactive by default)\nSafety:    Manual owner approval required · Zero auto-send' },
  { cmd: 'nexora doctor', summary: 'Run live read-only diagnostics for Node.js, SQLite integrity, T3, Antigravity, Colab, Ollama, and offline engine.', sampleOutput: 'Nexora Doctor (CLI v1.0.0-preview.1 · Node v24.19.0 · win32/x64)\nSQLite: integrity=ok | schema=v2\n  - t3               installed=true  status=installed\n  - antigravity      installed=true  status=installed\n  - colab            ready=true      status=ready (manual exchange)\n  - offline_fixture  ready=true      status=ready' },
  { cmd: 'nexora agents', summary: 'List AI employees with system role, active/inactive/revoked state, tool count, and version.', sampleOutput: 'AI Employees in "My Company" (13 total):\n  - Company Manager          role=manager   status=inactive tools=1  v1\n  - Opportunity Researcher   role=member    status=inactive tools=1  v1\n  - Eligibility Checker      role=reviewer  status=inactive tools=1  v1\n  - Proposal Writer          role=member    status=inactive tools=1  v1' },
  { cmd: 'nexora run --demo', summary: 'Run the labeled offline Dubai restaurant workflow (or pass a custom instruction string).', sampleOutput: 'Run run_a49c21 (waiting_for_owner) — [OFFLINE FIXTURE DEMO]\n  Posted eligible projects: 1\n  Speculative prospects:    1 (kept separate)\n  Closed notices rejected:  1\n  Duplicates skipped:       1\n  Pending proposal drafts:  1 (waiting for owner approval)\n  External messages sent:   0' },
  { cmd: 'nexora status', summary: 'Inspect active employees, posted projects vs prospects, pending approvals, runs, and schedule.', sampleOutput: 'Nexora Workspace Status — My Company (Asia/Karachi)\n  Emergency Pause:  Active\n  AI Employees:     3 active / 13 total\n  Opportunities:    1 posted open · 1 separate prospects · 1 closed rejected\n  Proposals:        1 pending approval · 0 approved (manual only)\n  Scheduler:        Manual only (disabled)' },
  { cmd: 'nexora usage', summary: 'Display reconciled token totals (Nexora runs vs Provider totals vs Colab minutes). Pass --fixture to verify accounting.', sampleOutput: 'Nexora Usage Summary (My Company)\n  Top Model Answer: B leads with 2,500 known tokens across 1 request(s).\n  Nexora Runs:      4,250 known tokens (1/4 unmetered)\n  Provider Totals:  T3/A=9,000 (2026-12-24 UTC)\n  Colab Runtime:    12 minutes (tracked separately from tokens)' },
  { cmd: 'nexora models list', summary: 'List, add, enable, disable, or remove Claude Code, Codex, OpenRouter, Ollama, and custom models.', sampleOutput: 'User AI Models (2):\n  [enabled ] um_8a12c9f01b  Claude Code (claude_code / claude-sonnet-4-5) [default]\n  [enabled ] um_4f9b21e0a3  OpenRouter (openai_compatible / deepseek/deepseek-r1)' },
  { cmd: 'nexora colab status', summary: 'Check uvx/Python/Git readiness for googlecolab/colab-mcp or export a zero-secret .ipynb heavy GPU task.', sampleOutput: 'Google Colab Heavy-Task Environment:\n  Live MCP Bridge:  Not connected (zero-bridge .ipynb ready)\n  uvx (uv):         Ready\n  Default Runtime:  T4' },
  { cmd: 'nexora update --apply', summary: 'Download, verify SHA-256 checksum, and self-update Nexora CLI in place.', sampleOutput: 'Updated Nexora CLI to v1.0.0-preview.6 (SHA-256 verified).' },
  { cmd: 'nexora help', summary: 'Show full command reference, global flags (--db, --json), and safety guarantees.', sampleOutput: 'Nexora AI CLI v1.0.0-preview.6 — AI Workforce & Multi-Agent Operations\nUSAGE: nexora <command> [options]\nGLOBAL OPTIONS: --db <path> | --json' },
];

export interface DocArticle {
  id: string;
  title: string;
  category: 'Getting Started' | 'Connectors' | 'Operations' | 'Maintenance';
  summary: string;
  body: string[];
  code?: string;
}

export const DOC_ARTICLES: DocArticle[] = [
  {
    id: 'introduction',
    title: 'Introduction',
    category: 'Getting Started',
    summary: 'How Nexora AI Desktop and Nexora CLI work together with local-first governance.',
    body: [
      'Nexora AI is an AI workforce management and multi-agent orchestration workspace built by Nexora Digital Labs. Your laptop runs the desktop shell, SQLite storage, approval gates, and local connectors, while heavy notebook jobs or remote AI models execute cleanly on authorized hosts.',
      'Every consequential action — external messages, proposals, spending, production pushes, and untrusted notebook cells — stays under explicit owner approval.',
    ],
  },
  {
    id: 'system-requirements',
    title: 'System requirements',
    category: 'Getting Started',
    summary: 'Hardware and OS requirements for Desktop and CLI.',
    body: [
      'Nexora AI Desktop (Windows x64 preview): Windows 10 or Windows 11 (64-bit x64), 4 GB RAM minimum (8 GB recommended), 400 MB free disk space. Bundles Electron 35 + built-in SQLite — no Node, Python, Git, or Docker required.',
      'Nexora CLI (Windows, macOS, Linux): Node.js 22.14 or newer (uses Node built-in node:sqlite with zero native C++ addons).',
    ],
  },
  {
    id: 'desktop-installation',
    title: 'Desktop installation',
    category: 'Getting Started',
    summary: 'Download, verify SHA-256, and install Nexora AI Desktop on Windows x64.',
    body: [
      'Download NexoraAIDesktop-Setup-1.0.0-x64.exe from the Downloads section or GitHub Releases. Verify the SHA-256 checksum in PowerShell before running.',
      'Because v1.0.0-preview.1 is an unsigned preview build, Windows SmartScreen may show a warning until code-signing is configured in release CI. Once installed, Nexora adds a Start Menu entry and stores all user data outside the install folder in %APPDATA%\\Nexora AI Desktop\\nexora-desktop.db.',
    ],
    code: 'Get-FileHash .\\NexoraAIDesktop-Setup-1.0.0-x64.exe -Algorithm SHA256',
  },
  {
    id: 'cli-installation',
    title: 'CLI installation',
    category: 'Getting Started',
    summary: 'Install Nexora CLI with SHA-256 verification on Windows, macOS, or Linux.',
    body: [
      'Use the official PowerShell or Bash installer script from the CLI section. Each installer downloads the pinned GitHub Release archive, verifies its SHA-256 checksum, installs into your user directory, and runs nexora --version.',
      'Nexora CLI is not yet published to the npm registry; always install from official GitHub Releases.',
    ],
    code: 'irm https://tatheer583.github.io/nexora-downloads/install.ps1 | iex\nnexora --version && nexora doctor',
  },
  {
    id: 'first-time-setup',
    title: 'First-time setup',
    category: 'Getting Started',
    summary: 'Complete the 4-step resumable setup wizard and optional offline tour.',
    body: [
      'On first launch, set your workspace name, company name, language (English, Urdu RTL, or Roman Urdu), timezone (default Asia/Karachi), target markets, and optional approved project directory.',
      'Review detected tools (any optional connector can be skipped), set daily token and monthly USD spending caps, run the harmless diagnostic, and either take the labeled offline Dubai demo tour or open a clean workspace. Subsequent launches restore everything automatically.',
    ],
    code: 'nexora init --company "My Studio" --timezone "Asia/Karachi"\nnexora run --demo',
  },
  {
    id: 'connecting-ai-tools',
    title: 'Connecting AI tools',
    category: 'Connectors',
    summary: 'Configure T3 Code MCP, direct Antigravity ACP, Ollama, or direct provider API keys.',
    body: [
      'T3 Code: Enable outside-agent access in T3 Settings -> Sharing & access, copy your loopback or verified HTTPS endpoint and token into Nexora Connections (stored in Windows DPAPI safeStorage), and click Test Connection. Starts read-only; switch to supervised only when ready.',
      'Direct Antigravity CLI: Sign in inside standalone agy CLI (separate from T3 sign-in), then click Test Connection in Nexora to probe agy acp and agy usage --json.',
      'Direct API keys (Gemini, OpenAI, Anthropic) and Local Ollama are optional and never used as silent fallbacks when a subscription reaches quota.',
    ],
  },
  {
    id: 'google-colab-setup',
    title: 'Google Colab setup',
    category: 'Connectors',
    summary: 'Use the official colab-mcp bridge or the built-in zero-bridge .ipynb job exchange.',
    body: [
      'Live MCP bridge: Install googlecolab/colab-mcp and connect in your normal system browser. Nexora discovers tools dynamically and requires explicit owner approval before running newly proposed notebook cells.',
      'Zero-bridge fallback: Open Connections -> Google Colab Manual Notebook Exchange, export a self-contained .ipynb job (zero secrets or CRM dumps included), run Cells 1-3 in Google Colab, and import nexora-colab-result-<jobId>.json back. Nexora rejects wrong-workspace, wrong-job, and duplicate imports and strips any forged approval flags.',
    ],
  },
  {
    id: 'creating-ai-employees',
    title: 'Creating AI employees',
    category: 'Operations',
    summary: 'Build custom employees from 13 templates, forms, or plain-language briefs.',
    body: [
      'Open Employees -> Employee Studio to create an employee via plain language, form, or by duplicating one of the 13 seeded templates. Every new employee starts inactive with minimal tools.',
      'A custom display role label never grants extra permissions. All edits create immutable snapshots supporting one-click rollback, pause, and instant mid-run revocation.',
    ],
    code: 'nexora agents\nnexora agents activate "Opportunity Researcher"',
  },
  {
    id: 'building-workflows',
    title: 'Building workflows',
    category: 'Operations',
    summary: 'Connect triggers, employees, tools, and approval gates without writing code.',
    body: [
      'Open Workflows -> No-Code Workflow Builder to chain triggers, employees, tools, conditions, and owner approval gates. Before saving, Nexora runs DFS cycle detection, checks delegation depth/retry/runtime limits, and verifies every employee holds permission for its assigned tool.',
      'Running workflows display actual step status, execution host, requested vs actual model, elapsed time, and permission prompts.',
    ],
  },
  {
    id: 'managing-token-usage',
    title: 'Managing token usage',
    category: 'Operations',
    summary: 'Inspect Nexora runs, Provider totals, Colab minutes, and transactional budgets.',
    body: [
      'Open Usage & Quotas to see which model consumed the most known tokens and how many requests were unmetered or unpriced. Nexora runs (Asia/Karachi local dates) and Provider totals (UTC account aggregates) are never summed together.',
      'Colab hardware minutes are tracked separately from tokens, and quota percentages from agy usage --json are never converted into token counts. Concurrent paid requests reserve budget atomically under SQLite BEGIN IMMEDIATE transactions.',
    ],
    code: 'nexora usage --fixture\nnexora usage --json',
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    category: 'Maintenance',
    summary: 'Diagnose missing connectors, expired sign-in, quota exhaustion, or lost launches.',
    body: [
      'Run nexora doctor or click Rescan All Local Tools in Connections to inspect Installed, Signed in, Model selectable, Tested, and Ready separately.',
      'If a T3 launch response is lost due to a network drop, Nexora reconciles via clientRequestId before retrying to avoid duplicate threads. If a provider hits quota, work pauses safely without silent API fallback.',
    ],
    code: 'nexora doctor --json',
  },
  {
    id: 'updating-nexora',
    title: 'Updating Nexora',
    category: 'Maintenance',
    summary: 'Upgrade safely while preserving your local SQLite workspace and settings.',
    body: [
      'Download the latest verified installer from GitHub Releases, verify its SHA-256 checksum against SHA256SUMS.txt, and run Setup.exe. Because user data lives in %APPDATA%\\Nexora AI Desktop\\ outside the install directory, all workspaces, employees, chat history, and approvals survive upgrades cleanly.',
      'Create a verified backup first from Settings -> Create Verified SQLite Backup.',
    ],
  },
  {
    id: 'uninstalling-nexora',
    title: 'Uninstalling Nexora',
    category: 'Maintenance',
    summary: 'Remove Nexora Desktop or CLI cleanly without silently deleting your data.',
    body: [
      'Desktop: Open Windows Settings -> Apps -> Installed apps -> Nexora AI Desktop -> Uninstall. Squirrel removes binaries and Start Menu shortcuts while keeping your database intact in %APPDATA%\\Nexora AI Desktop\\. Wipe data separately from Settings -> Delete Local Workspace Data before uninstalling if desired.',
      'CLI: Delete %LOCALAPPDATA%\\NexoraCLI (Windows) or ~/.local/share/nexora-cli and ~/.local/bin/nexora (macOS/Linux).',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Does Nexora AI ever send emails, bids, or spend API money automatically?',
    a: 'No. Proposal approval unlocks manual copy/export only. Strict cost mode blocks unpriced paid calls, scheduled triggers start disabled, and Nexora never silently switches to a paid API when a subscription hits quota.',
  },
  {
    q: 'Why does the Windows installer say "Preview (Unsigned Build)"?',
    a: 'v1.0.0-preview.1 is built cleanly with Electron Forge and Squirrel.Windows without a commercial code-signing certificate yet. Always verify the published SHA-256 checksum before installing.',
  },
  {
    q: 'Do I need to install Node.js, Python, or Git to run Nexora AI Desktop?',
    a: 'No. Nexora AI Desktop bundles its Electron runtime and built-in SQLite engine. Node.js >= 22.14 is only required if you also install the standalone Nexora CLI.',
  },
  {
    q: 'Is my private company data uploaded to GitHub or this website?',
    a: 'Never. This public repository (tatheer583/nexora-downloads) hosts only the public website, documentation, and approved release binaries. Your workspaces, SQLite database, secrets (Windows DPAPI safeStorage), and approvals remain strictly local on your machine.',
  },
  {
    q: 'Can I add or remove Claude Code, OpenAI Codex, OpenRouter, Groq, or Local Ollama?',
    a: 'Yes. Open Connections -> AI Models to add, sign in to (claude auth login / codex login), toggle, or remove any provider freely. Removing a model wipes its OS-encrypted API key immediately.',
  },
  {
    q: 'Can I use Google Colab for heavy GPU tasks via MCP or without installing a local bridge?',
    a: 'Both are built in. Connect live via the official googlecolab/colab-mcp stdio bridge (uvx git+https://github.com/googlecolab/colab-mcp), or use the built-in zero-bridge .ipynb exporter (zero secrets embedded) and import validated result JSON back into Nexora.',
  },
];
