export type LanguageCode = 'en' | 'ur' | 'ur-Latn';

export const ALL_TOOLS = [
  'research.search',
  'research.verify_evidence',
  'eligibility.check_pakistan_remote',
  'opportunities.stage',
  'proposals.draft',
  'pricing.estimate',
  'projects.plan',
  'design.mockup_preview',
  'dev.patch_proposal',
  'qa.verify_evidence',
  'marketing.draft_copy',
  'finance.summarize_ledger',
  'automation.orchestrate',
  'colab.prepare_job',
] as const;
export type ThemeMode = 'dark' | 'light';
export type WorkspaceRole = 'owner' | 'manager' | 'member' | 'reviewer' | 'read_only';

export type ConnectionCheckStatus =
  | 'installed'
  | 'missing'
  | 'signed_in'
  | 'expired'
  | 'quota_reached'
  | 'disconnected'
  | 'unknown'
  | 'ready';

export interface ConnectionChecks {
  installed: boolean;
  signedIn: 'yes' | 'no' | 'expired' | 'unknown';
  modelSelectable: 'yes' | 'no' | 'unknown';
  tested: boolean;
  ready: boolean;
  status: ConnectionCheckStatus;
  version?: string;
  executablePath?: string;
  publisher: string;
  prerequisites: string[];
  installSummary: string;
  permissionsSummary: string;
  officialSetupUrl: string;
  lastCheckedAt: string | null;
  detail: string;
  models: ModelDescriptor[];
  capabilities: AdapterCapabilities;
}

export interface AdapterCapabilities {
  supportsLaunch: boolean;
  supportsStreaming: boolean;
  supportsCancel: boolean;
  supportsPermissionRequests: boolean;
  supportsUsageTokens: boolean;
  supportsQuotaSnapshots: boolean;
  supportsRemoteHost: boolean;
  supportsNotebookExecution: boolean;
  unsupportedNotes: string[];
}

export interface ModelDescriptor {
  id: string;
  label: string;
  provider: string;
  connector: ConnectorId;
  mode: 'subscription' | 'api' | 'local' | 'colab' | 'offline';
  executionHost: string;
  contextWindow?: number;
  notes?: string;
}

export type ConnectorId =
  | 't3'
  | 'antigravity'
  | 'claude_code'
  | 'codex_cli'
  | 'colab'
  | 'gemini_api'
  | 'openai_api'
  | 'anthropic_api'
  | 'openai_compatible'
  | 'local_ollama'
  | 'codex_probe'
  | 'offline_fixture';

export type UserModelAuthMode = 'cli_login' | 'api_key' | 'local' | 'mcp';

export interface UserModelProfile {
  id: string;
  workspaceId: string;
  label: string;
  connector: ConnectorId;
  modelId: string;
  baseUrl: string;
  authMode: UserModelAuthMode;
  secretKeyName: string;
  hasSecret?: boolean;
  enabled: boolean;
  isDefault: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ColabEnvironmentStatus {
  mcpConnected: boolean;
  mcpCommand: string;
  mcpArgs: string[];
  discoveredTools: Array<{ name: string; description?: string }>;
  activeNotebook: { title: string; runtime: string; accelerator: string | null; connectedAt: string } | null;
  manualFallbackReady: true;
  prerequisites: {
    uvx: { ok: boolean; version?: string; path?: string };
    python: { ok: boolean; version?: string; path?: string };
    git: { ok: boolean; version?: string; path?: string };
    colabMcpBinary: { ok: boolean; path?: string };
  };
  accountEmail: string;
  defaultRuntime: 'cpu' | 't4' | 'l4';
  mcpConfigSnippet: string;
  lastError: string | null;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  companyName: string;
  companyDescription: string;
  companyIndustry: string;
  companyWebsite: string;
  companyContact: string;
  language: LanguageCode;
  timezone: string;
  serviceAreas: string[];
  preferredMarkets: string[];
  approvedProjectDir: string;
  theme: ThemeMode;
  role: WorkspaceRole;
  onboardingCompleted: boolean;
  onboardingStep: number;
  defaultConnector: ConnectorId;
  defaultModel: string;
  colabAccountEmail?: string;
  colabDefaultRuntime?: 'cpu' | 't4' | 'l4';
  colabMcpCommand?: string;
  hourlyRateUsd: number;
  dailyTokenBudget: number;
  monthlyBudgetUsd: number;
  strictCostMode: boolean;
  maxDelegationDepth: number;
  maxRetries: number;
  globalPaused: boolean;
  scheduleTime: string;
  scheduleTimezone: string;
  scheduleEnabled: boolean;
  catchUpPolicy: 'single_catchup' | 'skip_missed';
  autostartEnabled: boolean;
  minimizeToTray: boolean;
  notificationsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeProfile {
  id: string;
  workspaceId: string;
  name: string;
  roleLabel: string;
  systemRole: WorkspaceRole;
  responsibilities: string;
  instructions: string;
  allowedTools: string[];
  allowedKnowledgeScopes: string[];
  connector: ConnectorId | 'workspace_default';
  model: string;
  maxTokensPerRun: number;
  maxSpendUsdPerRun: number;
  maxRuntimeSec: number;
  scheduleEnabled: boolean;
  scheduleCron: string;
  outputFormat: string;
  requiresApproval: boolean;
  active: boolean;
  revoked: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeVersionRecord {
  id: string;
  employeeId: string;
  version: number;
  snapshotJson: string;
  changeNote: string;
  createdAt: string;
}

export type StepStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'waiting_for_owner'
  | 'waiting_for_colab'
  | 'quota_exhausted'
  | 'unknown_remote_state'
  | 'needs_reconciliation'
  | 'cancel_requested'
  | 'cancelled'
  | 'revoked';

export interface WorkflowStepNode {
  id: string;
  order: number;
  kind: 'trigger' | 'employee' | 'tool' | 'condition' | 'approval' | 'retry' | 'transform' | 'destination';
  title: string;
  employeeId?: string;
  employeeName?: string;
  toolName?: string;
  connector?: ConnectorId;
  requestedModel?: string;
  actualModel?: string | null;
  executionHost: string;
  dependsOn: string[];
  dataMapping?: string;
  maxRetries?: number;
  requiresApproval?: boolean;
  status: StepStatus;
  startedAt?: string | null;
  finishedAt?: string | null;
  elapsedMs?: number | null;
  knownTokens?: number | null;
  costUsd?: number | null;
  costBasis?: UsageBasis;
  sourceLinks?: string[];
  permissionRequest?: string | null;
  toolSummary?: string;
  output?: string;
  fileChanges?: string[];
  testStatus?: string;
  artifactId?: string;
  error?: string | null;
  attempt?: number;
}

export interface WorkflowDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  triggerType: 'manual' | 'scheduled' | 'event';
  scheduleTime: string;
  scheduleTimezone: string;
  enabled: boolean;
  version: number;
  maxDepth: number;
  maxRuntimeSec: number;
  maxRetries: number;
  maxConcurrency: number;
  nodes: WorkflowStepNode[];
  createdAt: string;
  updatedAt: string;
}

export interface RunRecord {
  id: string;
  workspaceId: string;
  workflowId: string | null;
  conversationId: string | null;
  instruction: string;
  route: ConnectorId;
  requestedModel: string;
  actualModel: string | null;
  executionHost: string;
  clientRequestId: string;
  remoteThreadId: string | null;
  status: StepStatus;
  isDemoFixture: boolean;
  startedAt: string;
  finishedAt: string | null;
  steps: WorkflowStepNode[];
  summary: string;
  error: string | null;
}

export interface ChatConversation {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  pinned: boolean;
  temporary: boolean;
  connector: ConnectorId;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  workspaceId: string;
  role: 'owner' | 'assistant' | 'system';
  employeeName?: string | null;
  connector?: ConnectorId | null;
  model?: string | null;
  executionHost?: string | null;
  content: string;
  attachments?: { name: string; path?: string; excerpt?: string }[];
  evidenceLinks?: { title: string; url: string; note?: string }[];
  runId?: string | null;
  partial?: boolean;
  interrupted?: boolean;
  createdAt: string;
}

export type UsageBasis = 'reported' | 'locally_measured' | 'estimated' | 'unavailable';
export type UsageScope = 'nexora_run' | 'provider_total' | 'colab_runtime';
export type ChargeType = 'actual' | 'estimated_api' | 'api_equivalent_subscription' | 'unknown';
export type MeterEventKind = 'incremental' | 'cumulative' | 'final' | 'billed_retry' | 'unavailable' | 'account_day' | 'runtime';

export interface MeterReadingInput {
  id: string;
  workspaceId: string;
  source: string;
  scope: UsageScope;
  aggregationInterval?: 'request' | 'utc_day' | 'session';
  utcDate?: string;
  localDate?: string;
  requestId?: string | null;
  runId?: string | null;
  stepId?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  workflowName?: string | null;
  connector: string;
  accountAlias?: string | null;
  provider: string;
  requestedModel?: string | null;
  actualModel?: string | null;
  executionHost?: string | null;
  kind: MeterEventKind;
  usageBasis: UsageBasis;
  inputTokens?: number | null;
  cachedInputTokens?: number | null;
  cacheWriteTokens?: number | null;
  outputTokens?: number | null;
  reasoningTokens?: number | null;
  toolUsageCount?: number | null;
  totalTokens?: number | null;
  runtimeMinutes?: number | null;
  accelerator?: string | null;
  computeUnits?: number | null;
  actualChargeUsd?: number | null;
  currency?: string;
  chargeType?: ChargeType;
  latencyMs?: number | null;
  missingReason?: string | null;
  timestamp: string;
}

export interface PriceRule {
  model: string;
  provider: string;
  effectiveDate: string;
  sourceUrl: string;
  currency: string;
  uncachedInputPerMillion: number;
  cachedInputPerMillion: number;
  cacheWritePerMillion?: number;
  outputPerMillion: number;
  regionOrTier?: string;
}

export interface QuotaSnapshot {
  id: string;
  workspaceId: string;
  provider: string;
  connector: string;
  pool: string;
  accountAlias: string;
  remainingUnits: number | null;
  remainingFraction: number | null;
  unitLabel: string;
  resetAt: string | null;
  asOf: string;
  status: 'ok' | 'warning' | 'exhausted' | 'unknown';
  note: string;
}

export interface OpportunityRecord {
  id: string;
  workspaceId: string;
  kind: 'posted' | 'prospect' | 'inbound';
  title: string;
  buyer: string;
  country: string;
  industry: string;
  sourceUrl: string;
  publishedAt: string | null;
  lastCheckedAt: string;
  deadline: string | null;
  eligibility: 'confirmed' | 'unclear' | 'ineligible' | 'not_applicable';
  remoteRestrictions: string;
  budgetText: string;
  currency: string;
  score: number;
  matchReason: string;
  unknowns: string[];
  evidence: string;
  status: 'open' | 'needs_verification' | 'closed_rejected' | 'suppressed' | 'won' | 'lost';
  isDemoFixture: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalDraft {
  id: string;
  workspaceId: string;
  opportunityId: string;
  title: string;
  targetBuyer: string;
  targetUrl: string;
  scopeSummary: string;
  milestones: string[];
  estimatedPriceUsd: number;
  currency: string;
  assumptions: string[];
  clarifyingQuestions: string[];
  portfolioDemo: string;
  body: string;
  sideEffectsNote: string;
  version: number;
  status: 'pending_approval' | 'approved_manual_only' | 'rejected' | 'snoozed' | 'manually_sent';
  approvedVersion: number | null;
  approvedAt: string | null;
  approvedBy: string | null;
  snoozeUntil: string | null;
  isDemoFixture: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalAuditRecord {
  id: string;
  workspaceId: string;
  itemType: 'proposal' | 'code_diff' | 'colab_cell' | 'permission';
  itemId: string;
  itemVersion: number;
  decision: 'approved' | 'rejected' | 'snoozed' | 'invalidated';
  actor: string;
  note: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  opportunityId: string | null;
  name: string;
  client: string;
  scope: string;
  status: 'active' | 'qa_review' | 'completed' | 'paused';
  milestones: { title: string; due: string; done: boolean }[];
  designPreviewNote: string;
  codeReviewNote: string;
  qaEvidence: string;
  deliveryChecklist: { item: string; done: boolean }[];
  invoiceDraftRef: string;
  isDemoFixture: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceEntry {
  id: string;
  workspaceId: string;
  projectId: string | null;
  kind: 'receipt' | 'expense' | 'model_cost' | 'invoice_draft';
  amountCents: number;
  currency: string;
  reference: string;
  note: string;
  recordedAt: string;
  isDemoFixture: boolean;
}

export interface KnowledgeDocument {
  id: string;
  workspaceId: string;
  scope: 'owner_fact' | 'imported_source' | 'ai_suggestion' | 'restricted_client';
  title: string;
  sourceRef: string;
  content: string;
  trusted: boolean;
  revoked: boolean;
  createdAt: string;
}

export interface ColabJobPackage {
  schemaVersion: 1;
  workspaceId: string;
  jobId: string;
  stepId: string;
  attemptId: string;
  title: string;
  objective: string;
  runtimePreference: 'cpu' | 't4' | 'l4';
  approvedFields: Record<string, unknown>;
  createdAt: string;
}

export interface ColabResultPackage {
  schemaVersion: 1;
  workspaceId: string;
  jobId: string;
  stepId: string;
  attemptId: string;
  sourceReferences: string[];
  model: string | null;
  tokenizerVersion?: string | null;
  runtime: string;
  accelerator?: string | null;
  runtimeMinutes: number;
  startedAt: string;
  finishedAt: string;
  promptTokens?: number | null;
  generatedTokens?: number | null;
  tokenBasis?: 'locally_measured' | 'unavailable';
  result: Record<string, unknown>;
  errors: string[];
  approved?: boolean; // Explicitly stripped/ignored on import; never trusted.
}

export interface ActivityLogEntry {
  id: string;
  workspaceId: string;
  category: 'system' | 'connector' | 'workflow' | 'approval' | 'usage' | 'security' | 'colab';
  level: 'info' | 'warn' | 'error';
  message: string;
  detail: string;
  createdAt: string;
}
