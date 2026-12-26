/** T3 contracts, usage imports and injected tests only. No HTTP or local CLI transport. */
import { heldConnection, heldRun } from './base';
import type {
  AdapterCapabilities,
  ConnectionChecks,
  MeterReadingInput,
  ModelDescriptor,
  QuotaSnapshot,
} from '../../shared/types';
import type { ExecutionAdapter, ExecutionHandle, ExecutionStartRequest } from './base';
import type { DesktopDatabase } from '../db';
import type { SecretStore } from '../secrets';

export interface T3RpcTransport {
  call(endpoint: string, token: string | null, method: string, params: Record<string, unknown>): Promise<unknown>;
}

export function validateT3Endpoint(endpoint: string): void {
  if (!endpoint || !URL.canParse(endpoint)) {
    throw new Error('Provide a valid T3 outside-agent MCP URL (https://... or http://127.0.0.1:...).');
  }
  const u = new URL(endpoint);
  const isLoopback = u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]';
  if (u.protocol === 'http:' && !isLoopback) {
    throw new Error('Non-loopback T3 MCP endpoints must use verified HTTPS.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('Unsupported T3 endpoint scheme.');
  }
  if (u.search || u.hash || u.username || u.password) {
    throw new Error('Never embed credentials in the T3 endpoint URL.');
  }
}

export class T3Adapter implements ExecutionAdapter {
  public readonly id = 't3' as const;
  public readonly label = 'T3 Code (Outside-Agent MCP)';
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: false,
    supportsCancel: true,
    supportsPermissionRequests: true,
    supportsUsageTokens: false,
    supportsQuotaSnapshots: false,
    supportsRemoteHost: true,
    supportsNotebookExecution: false,
    unsupportedNotes: [
      'Event streaming depends on the connected T3 server version; Nexora refreshes full snapshots via t3_thread_read after gaps.',
      'Local T3 v0.1.17 CLI does not expose t3 usage subcommands; use owner-imported T3 UTC usage JSON reports.',
    ],
  };

  private readonly db: DesktopDatabase;
  private readonly secrets: SecretStore;
  private readonly transport?: T3RpcTransport;
  private readonly blockedParentThreadIds: Set<string>;
  private discoveredTools: string[] = [];

  constructor(
    db: DesktopDatabase,
    secrets: SecretStore,
    transport?: T3RpcTransport,
    blockedParentThreadIds: string[] = [],
  ) {
    this.db = db;
    this.secrets = secrets;
    this.transport = transport;
    this.blockedParentThreadIds = new Set(blockedParentThreadIds.filter(Boolean));
  }

  private tokenFor(workspaceId: string, config: Record<string, string>): string | null {
    // A model with a custom endpoint must never inherit a saved connection token.
    if (config.profileId) {
      if (config.secretKeyName !== 'um_key_' + config.profileId) return null;
      return this.secrets.getSecret(workspaceId, config.secretKeyName);
    }
    return this.secrets.getSecret(workspaceId, 't3_mcp_token');
  }

  public isRecursiveTarget(threadId: string | null | undefined): boolean {
    if (!threadId) return false;
    return this.blockedParentThreadIds.has(threadId);
  }

  public async detect(config: Record<string, string> = {}): Promise<ConnectionChecks> {
    if (!this.transport) return heldConnection(this.label);
    const endpoint = (config.endpoint || '').trim();
    const workspaceId = config.workspaceId || '';
    const token = workspaceId ? this.tokenFor(workspaceId, config) : config.token || null;
    const now = new Date().toISOString();

    if (!endpoint) {
      return {
        installed: false,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: 'T3 Code',
        prerequisites: ['Enable outside-agent access in T3 Settings > Sharing & access'],
        installSummary: 'Connect via T3 outside-agent MCP endpoint.',
        permissionsSummary: 'Starts read-only; supervised execution requires explicit opt-in.',
        officialSetupUrl: 'https://t3.codes/docs/outside-agents',
        lastCheckedAt: now,
        detail: 'No T3 outside-agent MCP endpoint saved yet.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    try {
      validateT3Endpoint(endpoint);
      const listRes = (await this.transport.call(endpoint, token, 'tools/list', {})) as {
        tools?: Array<{ name?: string }>;
      };
      this.discoveredTools = (listRes?.tools ?? []).map((t) => String(t.name ?? '')).filter(Boolean);
      const models = await this.listModels(config);
      const hasLaunch = this.discoveredTools.includes('t3_thread_launch');
      const hasRead = this.discoveredTools.includes('t3_thread_read');

      return {
        installed: true,
        signedIn: 'yes',
        modelSelectable: models.length > 0 ? 'yes' : 'unknown',
        tested: true,
        ready: hasRead && models.length > 0,
        status: hasRead ? 'ready' : 'connected' as unknown as ConnectionChecks['status'],
        publisher: 'T3 Code (Outside-Agent MCP)',
        prerequisites: ['User-approved endpoint in T3 Settings > Sharing & access'],
        installSummary: `Discovered ${this.discoveredTools.length} MCP tool(s) at runtime.`,
        permissionsSummary: hasLaunch
          ? 'Supervised thread launch & read enabled.'
          : 'Read-only discovery active (enable supervised mode in T3 to launch runs).',
        officialSetupUrl: 'https://t3.codes/docs/outside-agents',
        lastCheckedAt: now,
        detail: `Connected to ${endpoint}. Discovered tools: ${this.discoveredTools.slice(0, 8).join(', ') || 'none'}. Models: ${models.length}.`,
        models,
        capabilities: {
          ...this.capabilities,
          supportsLaunch: hasLaunch,
        },
      };
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      const status =
        e.code === 'AUTH_EXPIRED' ? 'expired' : e.code === 'QUOTA_EXHAUSTED' ? 'quota_reached' : 'disconnected';
      return {
        installed: true,
        signedIn: e.code === 'AUTH_EXPIRED' ? 'expired' : 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status,
        publisher: 'T3 Code (Outside-Agent MCP)',
        prerequisites: ['Valid T3 OAuth/Bearer token and reachable endpoint'],
        installSummary: 'Reconnect in T3 Settings > Sharing & access.',
        permissionsSummary: 'Disconnected — no remote actions permitted.',
        officialSetupUrl: 'https://t3.codes/docs/outside-agents',
        lastCheckedAt: now,
        detail: 'T3 request failed',
        models: [],
        capabilities: this.capabilities,
      };
    }
  }

  public async listModels(config: Record<string, string> = {}): Promise<ModelDescriptor[]> {
    if (!this.transport) return [];
    const endpoint = (config.endpoint || '').trim();
    if (!endpoint) return [];
    const workspaceId = config.workspaceId || '';
    const token = workspaceId ? this.tokenFor(workspaceId, config) : config.token || null;

    if (this.discoveredTools.length === 0) {
      const listRes = (await this.transport.call(endpoint, token, 'tools/list', {})) as {
        tools?: Array<{ name?: string }>;
      };
      this.discoveredTools = (listRes?.tools ?? []).map((t) => String(t.name ?? '')).filter(Boolean);
    }

    if (!this.discoveredTools.includes('orchestrator_capabilities') && !this.discoveredTools.includes('t3_capabilities')) {
      return [];
    }
    const toolName = this.discoveredTools.includes('orchestrator_capabilities')
      ? 'orchestrator_capabilities'
      : 't3_capabilities';

    const cap = (await this.transport.call(endpoint, token, 'tools/call', {
      name: toolName,
      arguments: {},
    })) as {
      providers?: Array<{ provider?: string; models?: Array<{ id?: string; label?: string }> }>;
      models?: Array<{ id?: string; label?: string; provider?: string }>;
    };

    const models: ModelDescriptor[] = [];
    for (const p of cap?.providers ?? []) {
      for (const m of p.models ?? []) {
        if (!m.id) continue;
        // Never include Codex models when owner excluded Codex due to exhausted quota
        if (/codex/i.test(String(p.provider || '')) || /codex/i.test(String(m.id))) continue;
        models.push({
          id: m.id,
          label: m.label || m.id,
          provider: p.provider || 'T3 Provider',
          connector: 't3',
          mode: 'subscription',
          executionHost: `T3 Host (${new URL(endpoint).host})`,
        });
      }
    }
    for (const m of cap?.models ?? []) {
      if (!m.id || /codex/i.test(m.id)) continue;
      if (!models.some((x) => x.id === m.id)) {
        models.push({
          id: m.id,
          label: m.label || m.id,
          provider: m.provider || 'T3 Provider',
          connector: 't3',
          mode: 'subscription',
          executionHost: `T3 Host (${new URL(endpoint).host})`,
        });
      }
    }

    // Prefer Gemini Neon first when returned by the server
    models.sort((a, b) => {
      const aNeon = /gemini.*neon/i.test(a.id + ' ' + a.label) ? 0 : 1;
      const bNeon = /gemini.*neon/i.test(b.id + ' ' + b.label) ? 0 : 1;
      return aNeon - bNeon;
    });
    return models;
  }

  public async start(req: ExecutionStartRequest, config: Record<string, string> = {}): Promise<ExecutionHandle> {
    if (!this.transport) return heldRun(this.label);
    const endpoint = (config.endpoint || '').trim();
    const token = req.workspaceId ? this.tokenFor(req.workspaceId, config) : config.token || null;
    if (!endpoint) {
      return {
        remoteId: null,
        executionHost: 'T3 Code (Unconfigured)',
        status: 'failed',
        error: 'T3 endpoint is not configured.',
      };
    }

    if (req.accessMode === 'read_only') {
      return {
        remoteId: null,
        executionHost: `T3 Host (${new URL(endpoint).host})`,
        status: 'waiting_for_owner',
        permissionRequest: 'T3 connector is in read-only mode. Enable supervised execution in Connections to launch runs.',
      };
    }

    // Recursion guard: prevent delegating back into the thread building Nexora
    if (this.isRecursiveTarget(config.targetThreadId) || /delegate into the thread building nexora/i.test(req.prompt)) {
      return {
        remoteId: null,
        executionHost: `T3 Host (${new URL(endpoint).host})`,
        status: 'failed',
        error: 'Blocked recursive delegation into the thread building Nexora.',
      };
    }

    // Record clientRequestId in sync_checkpoints BEFORE dispatching so a lost launch response can be reconciled without duplicates
    const checkpointKey = `t3_launch::${req.workspaceId}::${req.clientRequestId}`;
    this.db.conn
      .prepare('INSERT OR REPLACE INTO sync_checkpoints(key, workspace_id, value_json, updated_at) VALUES(?,?,?,?)')
      .run(
        checkpointKey,
        req.workspaceId,
        JSON.stringify({
          clientRequestId: req.clientRequestId,
          environmentId: req.environmentId || config.selectedEnvironment || '',
          projectId: req.projectId || config.selectedProject || '',
          model: req.model,
          state: 'dispatching',
        }),
        new Date().toISOString(),
      );

    // Check whether an earlier attempt with this clientRequestId already created a thread (lost-response reconciliation!)
    const reconciled = await this.reconcileExistingLaunch(endpoint, token, req.clientRequestId, req.projectId || config.selectedProject);
    if (reconciled) {
      return this.readStatus(reconciled, { ...config, workspaceId: req.workspaceId });
    }

    try {
      const launchRes = (await this.transport.call(endpoint, token, 'tools/call', {
        name: 't3_thread_launch',
        arguments: {
          clientRequestId: req.clientRequestId,
          environmentId: req.environmentId || config.selectedEnvironment || undefined,
          projectId: req.projectId || config.selectedProject || undefined,
          model: req.model,
          prompt: req.prompt,
          runtimeMode: 'approval-required',
        },
      })) as { threadId?: string; status?: string; permissionRequest?: string; output?: string; actualModel?: string };

      const threadId = launchRes?.threadId ?? null;
      if (threadId && this.isRecursiveTarget(threadId)) {
        return {
          remoteId: threadId,
          executionHost: `T3 Host (${new URL(endpoint).host})`,
          status: 'failed',
          error: 'Returned threadId matched protected parent thread; refusing recursive operation.',
        };
      }

      this.db.conn
        .prepare('INSERT OR REPLACE INTO sync_checkpoints(key, workspace_id, value_json, updated_at) VALUES(?,?,?,?)')
        .run(
          checkpointKey,
          req.workspaceId,
          JSON.stringify({
            clientRequestId: req.clientRequestId,
            threadId,
            environmentId: req.environmentId || config.selectedEnvironment || '',
            projectId: req.projectId || config.selectedProject || '',
            state: 'launched',
          }),
          new Date().toISOString(),
        );

      if (launchRes?.permissionRequest) {
        return {
          remoteId: threadId,
          executionHost: `T3 Host (${new URL(endpoint).host})`,
          status: 'waiting_for_owner',
          actualModel: launchRes.actualModel ?? null,
          permissionRequest: launchRes.permissionRequest,
        };
      }

      return {
        remoteId: threadId,
        executionHost: `T3 Host (${new URL(endpoint).host})`,
        status: launchRes?.status === 'completed' ? 'completed' : 'running',
        output: launchRes?.output,
        actualModel: launchRes?.actualModel ?? null,
      };
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      if (e.code === 'AUTH_EXPIRED') {
        return {
          remoteId: null,
          executionHost: `T3 Host (${new URL(endpoint).host})`,
          status: 'waiting_for_owner',
          error: 'T3 sign-in expired or revoked. Reauthorize in Connections — no silent API fallback performed.',
        };
      }
      if (e.code === 'QUOTA_EXHAUSTED') {
        return {
          remoteId: null,
          executionHost: `T3 Host (${new URL(endpoint).host})`,
          status: 'quota_exhausted',
          error: 'T3 provider quota exhausted. Preserved progress — choose another authorized model or wait.',
        };
      }
      // Network/lost response: try reconciling immediately before marking needs_reconciliation
      const recoveredId = await this.reconcileExistingLaunch(endpoint, token, req.clientRequestId, req.projectId || config.selectedProject);
      if (recoveredId) {
        return this.readStatus(recoveredId, { ...config, workspaceId: req.workspaceId });
      }
      return {
        remoteId: null,
        executionHost: `T3 Host (${new URL(endpoint).host})`,
        status: 'needs_reconciliation',
        error: `Launch response lost. Reconcile before retrying to prevent duplicate threads.`,
      };
    }
  }

  public async reconcileExistingLaunch(
    endpoint: string,
    token: string | null,
    clientRequestId: string,
    projectId?: string,
  ): Promise<string | null> {
    if (!this.transport) return null;
    try {
      const list = (await this.transport.call(endpoint, token, 'tools/call', {
        name: 't3_thread_list',
        arguments: { projectId: projectId || undefined, clientRequestId },
      })) as { threads?: Array<{ threadId?: string; id?: string; clientRequestId?: string }> };
      const match = (list?.threads ?? []).find((t) => t.clientRequestId === clientRequestId);
      return match?.threadId || match?.id || null;
    } catch {
      return null;
    }
  }

  public async readStatus(remoteId: string, config: Record<string, string> = {}): Promise<ExecutionHandle> {
    if (!this.transport) return heldRun(this.label);
    const endpoint = (config.endpoint || '').trim();
    const workspaceId = config.workspaceId || '';
    const token = workspaceId ? this.tokenFor(workspaceId, config) : config.token || null;
    try {
      const res = (await this.transport.call(endpoint, token, 'tools/call', {
        name: 't3_thread_read',
        arguments: { threadId: remoteId },
      })) as {
        status?: string;
        output?: string;
        actualModel?: string;
        permissionRequest?: string;
        usage?: ExecutionHandle['usage'];
      };

      const status =
        res?.permissionRequest
          ? 'waiting_for_owner'
          : res?.status === 'completed'
            ? 'completed'
            : res?.status === 'failed'
              ? 'failed'
              : res?.status === 'cancelled'
                ? 'cancelled'
                : 'running';

      return {
        remoteId,
        executionHost: endpoint ? `T3 Host (${new URL(endpoint).host})` : 'T3 Host',
        status,
        output: res?.output,
        actualModel: res?.actualModel ?? null,
        permissionRequest: res?.permissionRequest ?? null,
        usage: res?.usage,
      };
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      return {
        remoteId,
        executionHost: endpoint ? `T3 Host (${new URL(endpoint).host})` : 'T3 Host',
        status: e.code === 'QUOTA_EXHAUSTED' ? 'quota_exhausted' : 'unknown_remote_state',
        error: 'T3 request failed',
      };
    }
  }

  public async cancel(
    remoteId: string,
    config: Record<string, string> = {},
  ): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    if (!this.transport) return { requested: false, confirmed: false, note: 'T3 is on HOLD.' };
    const endpoint = (config.endpoint || '').trim();
    const workspaceId = config.workspaceId || '';
    const token = workspaceId ? this.tokenFor(workspaceId, config) : config.token || null;
    if (!endpoint) {
      return { requested: false, confirmed: false, note: 'No T3 endpoint configured.' };
    }
    try {
      const res = (await this.transport.call(endpoint, token, 'tools/call', {
        name: 't3_thread_cancel',
        arguments: { threadId: remoteId },
      })) as { cancelled?: boolean };
      return {
        requested: true,
        confirmed: Boolean(res?.cancelled),
        note: res?.cancelled
          ? 'Cancellation confirmed by T3 host.'
          : 'Cancellation requested; remote T3 thread may still be finishing.',
      };
    } catch (err: unknown) {
      return {
        requested: true,
        confirmed: false,
        note: `Cancellation requested but unconfirmed. Remote provider may still be working.`,
      };
    }
  }

  public async fetchQuotas(_workspaceId: string): Promise<QuotaSnapshot[]> {
    // T3 outside-agent quota snapshots are imported explicitly when supported by the connected host.
    return [];
  }

  public async probeLocalCli(): Promise<{ installed: boolean; version?: string; subcommands: string[] }> {
    return { installed: false, subcommands: [] };
  }
}

/**
 * Parse an owner-imported T3 UTC usage report JSON into Provider Totals meter readings.
 * Never invents employee or per-task allocations, and preserves UTC date boundaries strictly.
 */
export function parseT3UsageReportJson(
  workspaceId: string,
  rawJson: string,
  accountAlias = 'T3 Host',
): MeterReadingInput[] {
  const parsed = JSON.parse(rawJson) as {
    date?: string;
    utcDate?: string;
    models?: Array<{ model?: string; totalTokens?: number; total?: number; inputTokens?: number; outputTokens?: number }>;
    entries?: Array<{ id?: string; utcDate?: string; model?: string; totalTokens?: number; total?: number }>;
  };

  const out: MeterReadingInput[] = [];
  const baseDate = parsed.utcDate || parsed.date || new Date().toISOString().slice(0, 10);

  for (const [idx, m] of (parsed.models ?? []).entries()) {
    const model = String(m.model || 'Unknown model');
    const total = m.totalTokens ?? m.total;
    if (typeof total !== 'number' || !Number.isFinite(total)) continue;
    out.push({
      id: `t3-utc-${baseDate}-${model}-${idx}`,
      workspaceId,
      source: 'T3',
      scope: 'provider_total',
      aggregationInterval: 'utc_day',
      utcDate: baseDate,
      connector: 't3',
      accountAlias,
      provider: 'T3 Aggregate',
      requestedModel: model,
      actualModel: model,
      executionHost: accountAlias,
      kind: 'account_day',
      usageBasis: 'reported',
      inputTokens: m.inputTokens ?? null,
      outputTokens: m.outputTokens ?? null,
      totalTokens: total,
      chargeType: 'unknown',
      timestamp: `${baseDate}T23:59:59Z`,
    });
  }

  for (const [idx, e] of (parsed.entries ?? []).entries()) {
    const model = String(e.model || 'Unknown model');
    const total = e.totalTokens ?? e.total;
    const utcDate = e.utcDate || baseDate;
    if (typeof total !== 'number' || !Number.isFinite(total)) continue;
    out.push({
      id: e.id || `t3-utc-${utcDate}-${model}-${idx}`,
      workspaceId,
      source: 'T3',
      scope: 'provider_total',
      aggregationInterval: 'utc_day',
      utcDate,
      connector: 't3',
      accountAlias,
      provider: 'T3 Aggregate',
      requestedModel: model,
      actualModel: model,
      executionHost: accountAlias,
      kind: 'account_day',
      usageBasis: 'reported',
      totalTokens: total,
      chargeType: 'unknown',
      timestamp: `${utcDate}T23:59:59Z`,
    });
  }

  return out;
}
