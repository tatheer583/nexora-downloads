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
  communityManifestUrl?: string;
  ffmpegNotice?: {
    text: string;
    sourceArchive: string;
    sourceArchiveUrl: string;
    sourceArchiveBytes: number;
    sourceArchiveSizeLabel: string;
    sourceArchiveSha256: string;
    lgplUrl: string;
    noticesUrl: string;
  };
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
  status: 'Implemented' | 'Optional / User-Verified' | 'On HOLD (Community Source)' | 'Planned';
  category: string;
}

export const PRODUCT_FEATURES: FeatureItem[] = [
  { title: 'Multi-agent AI workforce', description: 'Coordinate specialized manager, researcher, analyst, developer, QA, and proposal roles across a local-first workspace.', status: 'Implemented', category: 'Workforce' },
  { title: 'AI employee management', description: '13 editable templates plus plain-language & form employee creation. New profiles start inactive with minimal permissions, version history, rollback, and mid-run revocation.', status: 'Implemented', category: 'Workforce' },
  { title: 'Optional Local Ollama (Loopback Only)', description: 'Restricted to 127.0.0.1 / localhost / [::1] with /api/show metadata verification blocking :cloud tags. Set OLLAMA_NO_CLOUD=1 and verify offline egress on your hardware.', status: 'Optional / User-Verified', category: 'Models' },
  { title: 'Google Colab Data-Only JSON Exchange', description: 'Export strictly allowlisted plain .json job packages (zero .ipynb notebooks) and import validated result JSON with forged approval flags stripped and runtime minutes separated from tokens.', status: 'Implemented', category: 'Cloud Compute' },
  { title: 'Hosted AI APIs & Custom Endpoints', description: 'Gemini API, OpenAI API, Anthropic API, and custom OpenAI-compatible gateways are intentionally disabled fail-closed (HOLD) in the Community Preview source pending provider terms clearance.', status: 'On HOLD (Community Source)', category: 'Models' },
  { title: 'Subscription CLIs & MCP Connectors', description: 'Claude Code, OpenAI Codex CLI, Antigravity ACP, and T3 Code MCP connectors fail closed (HOLD) in the Community Preview source pending provider OAuth/terms clearance.', status: 'On HOLD (Community Source)', category: 'Tools' },
  { title: 'Live Google Colab MCP Subprocess', description: 'Spawning live googlecolab/colab-mcp subprocesses is intentionally disabled fail-closed (HOLD) in the Community Preview source.', status: 'On HOLD (Community Source)', category: 'Cloud Compute' },
  { title: 'Local-first offline architecture', description: 'Orchestration, approvals, and crash-safe WAL SQLite stay local on your machine with strict Electron sandboxing, CSP (connect-src none), and zero unsolicited outbound calls.', status: 'Implemented', category: 'Architecture' },
  { title: 'Manual workflow execution & monitoring', description: 'Connected workflow graph, synchronized step list, timeline inspector, pause, cancel, and resume. Workflows run on manual trigger only (no unattended background scheduler in Community Preview).', status: 'Implemented', category: 'Workflows' },
  { title: 'Token consumption tracking', description: 'Authoritative deduplicated ledger separating Nexora runs (local timezone) from Provider totals (UTC) and Colab runtime minutes with unmetered coverage indicators.', status: 'Implemented', category: 'Analytics' },
  { title: 'Model usage comparison', description: 'Rank models by known tokens and cost separately, normalize cache & reasoning overlap, and export CSV reports.', status: 'Implemented', category: 'Analytics' },
  { title: 'Task management', description: 'Structured @employee chat routing and DAG no-code workflow builder with cycle, duplicate-ID, depth, and permission validation.', status: 'Implemented', category: 'Operations' },
  { title: 'Human approval system', description: 'Immutable version-bound approvals invalidated automatically on any edit. Proposal approval unlocks manual copy/export only — zero auto-send.', status: 'Implemented', category: 'Governance' },
  { title: 'Project management', description: 'Only founder-confirmed wins create linked delivery workspaces with milestones, review notes, QA evidence, and checklists.', status: 'Implemented', category: 'Delivery' },
  { title: 'Research & opportunity separation', description: 'Separates active posted projects from speculative business prospects, checks remote eligibility, deduplicates amendments, and rejects closed notices.', status: 'Implemented', category: 'Sales' },
  { title: 'Client memory isolation & OS secrets', description: 'Scoped company memory with prompt-injection stripping, permanent Do-Not-Contact suppression, Windows DPAPI, and Linux Secret Service (refusing insecure basic_text disk storage).', status: 'Implemented', category: 'Security' },
  { title: 'Cost monitoring & finance ledger', description: 'Exact decimal micro-USD estimation with effective-dated price rules, transactional budget reservations, and multi-currency integer-cents finance ledgers.', status: 'Implemented', category: 'Analytics' },
];

export interface CliCommandDoc {
  cmd: string;
  summary: string;
  sampleOutput: string;
}

export const CLI_COMMANDS: CliCommandDoc[] = [
  { cmd: 'nexora --version', summary: 'Print the installed Nexora CLI version.', sampleOutput: 'nexora 1.0.1-preview.9' },
  { cmd: 'nexora init', summary: 'Initialize local OS app-data SQLite workspace, 13 inactive employee templates, and default workflow.', sampleOutput: 'Initialized Nexora workspace "My Company" (Asia/Karachi)\nEmployees: 13 seeded (all inactive by default)\nSafety:    Manual owner approval required · Zero auto-send' },
  { cmd: 'nexora doctor', summary: 'Passive local diagnostics for Node.js, SQLite integrity, offline engine, and held connector status (zero network calls).', sampleOutput: 'Nexora Doctor (passive local status · Node v24.19.0)\nSQLite: integrity=ok | schema=v4\n  - offline_fixture  ready=true   status=ready\n  - local_ollama     status=optional (loopback only)\n  - external routes  status=HOLD (fail-closed in Community Preview)' },
  { cmd: 'nexora agents', summary: 'List AI employees with system role, active/inactive/revoked state, tool count, and version.', sampleOutput: 'AI Employees in "My Company" (13 total):\n  - Company Manager          role=manager   status=inactive tools=1  v1\n  - Opportunity Researcher   role=member    status=inactive tools=1  v1\n  - Eligibility Checker      role=reviewer  status=inactive tools=1  v1\n  - Proposal Writer          role=member    status=inactive tools=1  v1' },
  { cmd: 'nexora run --demo', summary: 'Run the labeled offline Dubai restaurant workflow (zero external messages sent).', sampleOutput: 'Run run_a49c21 (waiting_for_owner) — [OFFLINE FIXTURE DEMO]\n  Posted eligible projects: 1\n  Speculative prospects:    1 (kept separate)\n  Closed notices rejected:  1\n  Duplicates skipped:       1\n  Pending proposal drafts:  1 (waiting for owner approval)\n  External messages sent:   0' },
  { cmd: 'nexora status', summary: 'Inspect active employees, posted projects vs prospects, pending approvals, runs, and manual-only schedule.', sampleOutput: 'Nexora Workspace Status — My Company (Asia/Karachi)\n  Emergency Pause:  Active\n  AI Employees:     3 active / 13 total\n  Opportunities:    1 posted open · 1 separate prospects · 1 closed rejected\n  Proposals:        1 pending approval · 0 approved (manual only)\n  Scheduler:        Manual execution only (no background daemon)' },
  { cmd: 'nexora usage', summary: 'Display reconciled token totals (Nexora runs vs Provider totals vs Colab minutes). Pass --fixture to verify accounting.', sampleOutput: 'Nexora Usage Summary (My Company)\n  Top Model Answer: B leads with 2,500 known tokens across 1 request(s).\n  Nexora Runs:      4,250 known tokens (1/4 unmetered)\n  Provider Totals:  T3/A=9,000 (2026-12-24 UTC)\n  Colab Runtime:    12 minutes (tracked separately from tokens)' },
  { cmd: 'nexora models list', summary: 'Manage local model profiles (loopback local_ollama; hosted/custom presets fail closed on HOLD in Community Preview).', sampleOutput: 'User AI Models (1):\n  [enabled ] um_local_qwen  Local Qwen (local_ollama / qwen2.5:7b) [default]' },
  { cmd: 'nexora colab status', summary: 'Report Colab HOLD status (live colab-mcp disabled) and export/import strictly allowlisted data-only JSON jobs (zero .ipynb).', sampleOutput: 'Google Colab Exchange (Community Preview):\n  Live MCP Bridge:  On HOLD (fail-closed)\n  Job Exchange:     Data-only JSON ready (zero .ipynb notebooks)' },
  { cmd: 'nexora license --json', summary: 'Inspect local community_preview capabilities and provider HOLD flags (zero network calls).', sampleOutput: '{"tier":"community_preview","externalProviders":"HOLD"}' },
  { cmd: 'nexora update --check --manifest FILE.json', summary: 'Inspect a local update manifest offline (<= 1 MiB). Live update download/apply is on HOLD in Community Preview.', sampleOutput: 'Offline manifest inspection complete (live --apply on HOLD).' },
  { cmd: 'nexora help', summary: 'Show full command reference, global flags (--db, --json), and safety guarantees.', sampleOutput: 'Nexora AI CLI — Community Preview Source\nUSAGE: nexora <command> [options]\nGLOBAL OPTIONS: --db <path> | --json' },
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
    title: 'Introduction & Scope',
    category: 'Getting Started',
    summary: 'How the unsigned Community Preview v1.0.1-preview.9 builds, Apache-2.0 community source, and earlier preview.8 releases relate.',
    body: [
      'Nexora AI is a local-first AI workforce management and multi-agent orchestration workspace operated by Muhammad Tatheer (individual operator, Pakistan; working names Nexora AI and Nexora Digital Labs — no corporate incorporation asserted).',
      'This repository separates two distinct scopes: (1) the Apache-2.0 Community Preview source tree (Desktop/, CLI/, and 11 community docs in docs/; see COMMUNITY_LICENSE_SCOPE.md) used to build unsigned Community Preview v1.0.1-preview.9, and (2) the release portal website (src/, public/) and earlier historical preview.1–preview.8 binaries (preserved untouched on GitHub Releases, excluded from Apache-2.0). Third-party software retains its own licenses (see THIRD_PARTY_NOTICES.md and LGPL-2.1 FFmpeg corresponding source).',
      'Every consequential action — external messages, proposals, spending, and workflow approvals — requires explicit owner approval with zero auto-send.',
    ],
  },
  {
    id: 'system-requirements',
    title: 'System requirements',
    category: 'Getting Started',
    summary: 'Hardware and runtime requirements for Community Preview v1.0.1-preview.9 packages and building from source.',
    body: [
      'Community Preview v1.0.1-preview.9 Desktop packages (Windows x64 .exe, Linux x64 .deb / .tar.gz): 64-bit OS, 4 GB RAM minimum (8 GB recommended), 450 MB disk space. No Node, Python, Git, or Docker needed. Automated hosted checks covered Windows x64 and Ubuntu 22.04 x64 (Xvfb + GNOME Keyring); physical interactive Windows setup, physical Linux desktops, Wayland, and KDE KWallet remain unverified.',
      'Building the Apache-2.0 Community Preview source (Desktop/ on Electron 45.8.2 + CLI/): Node.js >= 24 (uses built-in node:sqlite with zero native C++ addons). Standalone published CLI archives require Node.js >= 22.14.',
    ],
  },
  {
    id: 'desktop-installation',
    title: 'Desktop installation & source build',
    category: 'Getting Started',
    summary: 'Verify SHA-256 on unsigned v1.0.1-preview.9 packages or build the Apache-2.0 Community Preview source locally.',
    body: [
      'Back up your closed workspace before upgrading, download the v1.0.1-preview.9 package from GitHub Releases, and verify the SHA-256 checksum against SHA256SUMS.txt (confirming file integrity only, not publisher identity). Unsigned Windows builds may trigger SmartScreen; keep Defender and SmartScreen protections enabled.',
      'To build and test the Apache-2.0 Community Preview source locally, run npm ci --ignore-scripts inside Desktop/ followed by build and offline tests (for packaging, supply the matching official Electron 45.8.2 non-proprietary Chromium FFmpeg binary via NEXORA_CHROMIUM_FFMPEG_FILE). Local SQLite data stays outside the install directory in %APPDATA%\\Nexora AI Desktop\\nexora-desktop.db (Windows) or ~/.config/Nexora AI Desktop/nexora-desktop.db (Linux).',
    ],
    code: 'cd Desktop && npm ci --ignore-scripts && npm run typecheck && node scripts/build.mjs && node --test tests/*.test.mjs',
  },
  {
    id: 'cli-installation',
    title: 'CLI installation',
    category: 'Getting Started',
    summary: 'Install v1.0.1-preview.9 CLI with SHA-256 verification or build CLI/ from the Apache-2.0 source.',
    body: [
      'The PowerShell and Bash scripts in the CLI section download the pinned v1.0.1-preview.9 GitHub Release archive, verify its SHA-256 checksum, and install into your user directory. The standalone CLI bundles zero FFmpeg or npm runtime dependencies.',
      'To run the Apache-2.0 Community Preview CLI source directly, keep Desktop/ and CLI/ as sibling directories and run node scripts/build.mjs inside CLI/. Nexora CLI is not published to the npm registry.',
    ],
    code: 'irm https://tatheer583.github.io/nexora-downloads/install.ps1 | iex\nnexora --version && nexora doctor',
  },
  {
    id: 'first-time-setup',
    title: 'First-time setup',
    category: 'Getting Started',
    summary: 'Complete local company onboarding and run the labeled offline demo safely.',
    body: [
      'On first launch, set your workspace name, company profile, language (English, Urdu RTL, or Roman Urdu), timezone (default Asia/Karachi), target markets, and optional approved project directory.',
      'Start immediately with the deterministic offline engine or configure optional loopback-only Local Ollama. In the Community Preview source, external AI providers are clearly marked HOLD and never contacted passively.',
    ],
    code: 'nexora init --company "My Studio" --timezone "Asia/Karachi"\nnexora run --demo',
  },
  {
    id: 'connecting-ai-tools',
    title: 'AI providers & Local Ollama (Community Preview)',
    category: 'Connectors',
    summary: 'Provider HOLD boundary for external APIs/CLIs and loopback-only setup for optional Local Ollama.',
    body: [
      'External AI providers on HOLD: In the Apache-2.0 Community Preview source, hosted APIs (Gemini, OpenAI, Anthropic, custom OpenAI-compatible gateways), subscription CLIs (Claude Code, Codex CLI, Antigravity), and T3 Code MCP are intentionally disabled fail-closed (HOLD) pending provider terms and account-scope clearance.',
      'Optional Local Ollama (loopback only): Restricted to http://127.0.0.1:11434, http://localhost:11434, or http://[::1]:11434. Nexora checks /api/show metadata before dispatching prompts and blocks :cloud tags and remote-host aliases. Set OLLAMA_NO_CLOUD=1 on your local Ollama server and verify offline egress on your own hardware before processing sensitive data.',
      'Credentials stay local: Windows uses DPAPI (safeStorage); Linux uses OS Secret Service (gnome_libsecret / KWallet) and refuses insecure basic_text disk storage (session-memory fallback preserving previously encrypted rows).',
    ],
  },
  {
    id: 'google-colab-setup',
    title: 'Google Colab data-only JSON exchange',
    category: 'Connectors',
    summary: 'Data-only JSON job export/import (zero .ipynb notebooks) with live colab-mcp on HOLD.',
    body: [
      'Live colab-mcp subprocess execution is intentionally disabled fail-closed (HOLD) in the Apache-2.0 Community Preview source.',
      'Data-only JSON exchange is available today: export a strictly allowlisted plain .json job file (zero .ipynb notebooks or executable cells, written with 0600 permissions), review all fields before sharing, and import validated result JSON back into Desktop. Mismatched IDs and duplicate imports are rejected, forged approval flags are stripped unconditionally, and Colab runtime minutes stay separate from AI tokens.',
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
    summary: 'Connect triggers, employees, tools, and approval gates with manual execution.',
    body: [
      'Open Workflows -> No-Code Workflow Builder to chain triggers, employees, tools, conditions, and owner approval gates. Before saving, Nexora runs DFS cycle detection, duplicate-ID validation, depth/retry/runtime checks, and verifies every employee holds permission for its assigned tool.',
      'In the Community Preview source, workflows run only when manually triggered (no unattended background scheduler daemon).',
    ],
  },
  {
    id: 'managing-token-usage',
    title: 'Managing token usage',
    category: 'Operations',
    summary: 'Inspect Nexora runs, Provider totals, Colab minutes, and transactional budgets.',
    body: [
      'Open Usage & Quotas to see which model consumed the most known tokens and how many requests were unmetered or unpriced. Nexora runs (local timezone) and Provider totals (UTC account aggregates) are never summed together.',
      'Colab hardware minutes are tracked separately from tokens, and concurrent budget reservations run under atomic SQLite BEGIN IMMEDIATE transactions.',
    ],
    code: 'nexora usage --fixture\nnexora usage --json',
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    category: 'Maintenance',
    summary: 'Run passive local diagnostics and verify SQLite integrity without unsolicited network calls.',
    body: [
      'Run nexora doctor to inspect Node.js, SQLite schema/integrity, offline engine readiness, and connector HOLD status passively with zero outbound network probes.',
      'If a requested model is blocked, held, or unavailable, Nexora fails clearly without silently falling back to another provider or template.',
    ],
    code: 'nexora doctor --json',
  },
  {
    id: 'updating-nexora',
    title: 'Updating Nexora & offline manifest checks',
    category: 'Maintenance',
    summary: 'Manual installation only: live automatic updates are disabled in Community Preview.',
    body: [
      'In Community Preview v1.0.1-preview.9, live background update checks, downloads, and self-apply remain intentionally disabled (HOLD), and the legacy update-manifest.json feed stays pinned on v1.0.0-preview.8. Download community-manifest.json to inspect the preview.9 release manifest offline using nexora update --check --manifest ./community-manifest.json.',
      'Before installing any release manually, create a SQLite backup from Settings -> Create Verified SQLite Backup and close the app. User data stays outside the install folder in %APPDATA%\\Nexora AI Desktop\\ (Windows) or ~/.config/Nexora AI Desktop/ (Linux).',
    ],
    code: 'nexora update --check --manifest ./community-manifest.json',
  },
  {
    id: 'uninstalling-nexora',
    title: 'Uninstalling Nexora',
    category: 'Maintenance',
    summary: 'Remove Nexora Desktop or CLI cleanly without silently deleting your local database.',
    body: [
      'Windows Desktop: Uninstall via Windows Settings -> Apps -> Installed apps -> Nexora AI Desktop. Linux (.deb): sudo apt remove nexora-ai-desktop. Your local database stays intact unless you explicitly wipe workspace data from Settings first.',
      'CLI: Delete %LOCALAPPDATA%\\NexoraCLI (Windows) or ~/.local/share/nexora-cli and ~/.local/bin/nexora (macOS/Linux).',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'How does Community Preview v1.0.1-preview.9 differ from earlier v1.0.0-preview.8 releases?',
    a: 'Community Preview v1.0.1-preview.9 is built from the reviewed Apache-2.0 community source tree (Desktop/, CLI/, and 11 community docs in COMMUNITY_LICENSE_SCOPE.md) with official non-proprietary Chromium FFmpeg (LGPL-2.1 corresponding source included), aligned Desktop and CLI versions, and disabled live auto-updates. External AI providers and live colab-mcp remain fail-closed (HOLD), Google Colab is JSON-only, and Local Ollama is optional and uncertified. Earlier v1.0.0-preview.1–preview.8 releases and the legacy update-manifest.json feed remain untouched on GitHub Releases.',
  },
  {
    q: 'Does Nexora AI ever send emails, bids, or spend API money automatically?',
    a: 'No. Proposal approval unlocks manual copy/export only, workflows execute manually in Community Preview, and Nexora never silently falls back to another provider or sends external messages automatically.',
  },
  {
    q: 'Can I use Claude Code, OpenAI Codex, Gemini, OpenAI, Anthropic, or custom APIs in the Community Preview source?',
    a: 'Not in this Community Preview source build. All external hosted AI APIs, custom gateways, subscription CLIs (Claude Code, Codex CLI, Antigravity), and T3 Code MCP are intentionally disabled fail-closed (HOLD) pending provider terms and account-scope clearance. Use the built-in offline deterministic engine or optional loopback-only Local Ollama (with OLLAMA_NO_CLOUD=1).',
  },
  {
    q: 'How does Google Colab work in the Community Preview source?',
    a: 'Live googlecolab/colab-mcp subprocess execution is on HOLD. Instead, the Community Preview source provides strictly allowlisted data-only JSON job export and validated result JSON import (zero .ipynb notebooks or executable cells), with forged approval flags stripped and runtime minutes tracked separately from tokens.',
  },
  {
    q: 'Why does the Windows installer say "Preview (Unsigned Build)"?',
    a: 'Existing preview binaries on GitHub Releases do not yet carry a commercial Authenticode code-signing certificate, so Windows Defender SmartScreen shows an unrecognized-app prompt. Always verify the SHA-256 checksum against SHA256SUMS.txt before deciding whether to run any preview installer.',
  },
  {
    q: 'Is my private data uploaded to GitHub, and how do I report security issues?',
    a: 'Never. Your workspaces, SQLite database, OS-protected secrets (Windows DPAPI or Linux Secret Service), and approvals stay strictly local. For security or privacy reports, use GitHub Private Vulnerability Reporting on tatheer583/nexora-downloads (see SECURITY.md and PRIVACY.md).',
  },
];
