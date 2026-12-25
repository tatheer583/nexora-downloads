/** Community single-route policy. Only offline templates and explicit local Ollama are enabled. */
import type {
  AdapterCapabilities,
  ConnectionChecks,
  ConnectorId,
  ModelDescriptor,
  QuotaSnapshot,
  StepStatus,
} from '../../shared/types';

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ExecutionStartRequest {
  workspaceId: string;
  runId: string;
  stepId: string;
  clientRequestId: string;
  prompt: string;
  systemPrompt?: string;
  history?: ChatTurnMessage[];
  model: string;
  projectDir?: string;
  environmentId?: string;
  projectId?: string;
  accessMode: 'read_only' | 'supervised';
  onEvent?: (ev: AdapterEvent) => void;
}

export interface AdapterEvent {
  type: 'status' | 'chunk' | 'permission_request' | 'usage' | 'completed' | 'error';
  status?: StepStatus;
  text?: string;
  permissionDetail?: string;
  usage?: {
    inputTokens?: number | null;
    cachedInputTokens?: number | null;
    outputTokens?: number | null;
    reasoningTokens?: number | null;
    totalTokens?: number | null;
    model?: string | null;
  };
  error?: string;
}

export interface ExecutionHandle {
  remoteId: string | null;
  executionHost: string;
  status: StepStatus;
  output?: string;
  actualModel?: string | null;
  usage?: AdapterEvent['usage'];
  permissionRequest?: string | null;
  error?: string | null;
}

export interface ExecutionAdapter {
  readonly id: ConnectorId;
  readonly label: string;
  readonly capabilities: AdapterCapabilities;
  detect(config?: Record<string, string>): Promise<ConnectionChecks>;
  listModels(config?: Record<string, string>): Promise<ModelDescriptor[]>;
  start(req: ExecutionStartRequest, config?: Record<string, string>): Promise<ExecutionHandle>;
  readStatus(remoteId: string, config?: Record<string, string>): Promise<ExecutionHandle>;
  cancel(remoteId: string, config?: Record<string, string>): Promise<{ requested: boolean; confirmed: boolean; note: string }>;
  fetchQuotas(workspaceId: string, config?: Record<string, string>): Promise<QuotaSnapshot[]>;
}

export interface RouteDecision {
  connector: ConnectorId;
  model: string;
  executionHost: string;
  reason: string;
  blocked: boolean;
  blockReason?: string;
}

export function heldConnection(label: string): ConnectionChecks {
  const detail = label + ' is on HOLD pending provider review. No connection was attempted.';
  return {
    installed: false, signedIn: 'unknown', modelSelectable: 'no', tested: false,
    ready: false, status: 'disconnected', publisher: label,
    prerequisites: [], installSummary: detail, permissionsSummary: 'Disabled in this build.',
    officialSetupUrl: '', lastCheckedAt: null, detail, models: [],
    capabilities: {
      supportsLaunch: false, supportsStreaming: false, supportsCancel: false,
      supportsPermissionRequests: false, supportsUsageTokens: false,
      supportsQuotaSnapshots: false, supportsRemoteHost: false,
      supportsNotebookExecution: false, unsupportedNotes: [detail],
    },
  };
}

export function heldRun(label: string): ExecutionHandle {
  return {remoteId: null, executionHost: label, status: 'failed', error: heldConnection(label).detail};
}

// Do not allow saved profiles or stale connection statuses to bypass the build policy.
export function resolveSingleRoute(params: {
  requestedConnector: ConnectorId;
  requestedModel: string;
  connectionStatus: Partial<Record<ConnectorId, ConnectionChecks>>;
  allowFallbackToOffline?: boolean;
}): RouteDecision {
  const { requestedConnector, requestedModel, connectionStatus } = params;


  if (requestedConnector === 'offline_fixture') {
    return {
      connector: 'offline_fixture',
      model: requestedModel || 'offline-template',
      executionHost: 'Local Desktop (Offline Fixture Engine)',
      reason: 'Offline deterministic engine selected ($0.00 spend, zero outbound network).',
      blocked: false,
    };
  }

  const check = connectionStatus[requestedConnector];
  if (check?.status === 'quota_reached') {
    return {
      connector: requestedConnector,
      model: requestedModel,
      executionHost: 'Paused — Quota Exhausted',
      reason: `${requestedConnector} quota exhausted; refusing silent paid API fallback.`,
      blocked: true,
      blockReason: `Quota reached on ${requestedConnector}. Preserving progress — choose another authorized model manually or wait for reset.`,
    };
  }

  if (requestedConnector !== 'local_ollama') {
    const reason = heldConnection(requestedConnector).detail;
    return {connector: requestedConnector, model: requestedModel, executionHost: 'Disabled',
      blocked: true, reason, blockReason: reason};
  }
  if (!check?.ready) {
    const reason = 'Select a local Ollama profile or test the loopback endpoint first.';
    return {connector: requestedConnector, model: requestedModel, executionHost: 'Local Ollama',
      blocked: true, reason, blockReason: reason};
  }
  return {connector: requestedConnector, model: requestedModel, executionHost: 'Local Ollama',
    blocked: false, reason: 'Explicit local Ollama route. No remote fallback.'};
}
