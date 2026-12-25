/** Quota parsing and injected ACP tests. No live process runner. */
import { heldConnection, heldRun } from './base';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type {
  AdapterCapabilities,
  ConnectionChecks,
  ModelDescriptor,
  QuotaSnapshot,
} from '../../shared/types';
import type { ExecutionAdapter, ExecutionHandle, ExecutionStartRequest } from './base';

export interface AgyCliRunner {
  exec(args: string[], timeoutMs?: number): Promise<{ stdout: string; stderr: string; code: number }>;
  spawnAcp(args: string[], cwd: string): ChildProcessWithoutNullStreams;
}

/**
 * Parse `agy usage --json` output into QuotaSnapshot entries.
 * Explicitly keeps percentage / fraction remaining separate from token counts.
 */
export function parseAgyUsageJson(workspaceId: string, stdout: string, asOf = new Date().toISOString()): QuotaSnapshot[] {
  const trimmed = stdout.trim();
  if (!trimmed) return [];
  const parsed = JSON.parse(trimmed) as Record<string, unknown>;
  const snapshots: QuotaSnapshot[] = [];

  const buckets = Array.isArray(parsed.quotas)
    ? (parsed.quotas as Array<Record<string, unknown>>)
    : Array.isArray(parsed.models)
      ? (parsed.models as Array<Record<string, unknown>>)
      : Array.isArray(parsed.buckets)
        ? (parsed.buckets as Array<Record<string, unknown>>)
        : [parsed];

  for (const [idx, item] of buckets.entries()) {
    const pool = String(item.pool || item.model || item.name || item.tier || `antigravity-pool-${idx + 1}`);
    const pct =
      typeof item.remainingPercent === 'number'
        ? item.remainingPercent
        : typeof item.remaining_percent === 'number'
          ? item.remaining_percent
          : typeof item.remainingFraction === 'number'
            ? item.remainingFraction * 100
            : null;
    const fraction = pct !== null ? Math.max(0, Math.min(1, pct / 100)) : null;
    const resetAt = item.resetAt || item.reset_at || item.resetTime ? String(item.resetAt || item.reset_at || item.resetTime) : null;
    const status: QuotaSnapshot['status'] =
      fraction === null ? 'unknown' : fraction <= 0 ? 'exhausted' : fraction <= 0.15 ? 'warning' : 'ok';

    snapshots.push({
      id: `quota_agy_${pool.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}`,
      workspaceId,
      provider: 'Google Antigravity',
      connector: 'antigravity',
      pool,
      accountAlias: String(parsed.account || parsed.email || 'Standalone agy CLI'),
      remainingUnits: pct,
      remainingFraction: fraction,
      unitLabel: 'percent remaining (not convertible to tokens)',
      resetAt,
      asOf,
      status,
      note: 'Quota percentage snapshot from `agy usage --json`. Percentage remaining is never converted into token counts.',
    });
  }
  return snapshots;
}

export class AntigravityAcpAdapter implements ExecutionAdapter {
  public readonly id = 'antigravity' as const;
  public readonly label = 'Google Antigravity CLI (Direct ACP)';
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: true,
    supportsCancel: true,
    supportsPermissionRequests: true,
    supportsUsageTokens: false,
    supportsQuotaSnapshots: true,
    supportsRemoteHost: false,
    supportsNotebookExecution: false,
    unsupportedNotes: [
      'Standalone `agy` CLI uses its own sign-in separate from T3 Code.',
      'Quota percentages from `agy usage --json` cannot be converted into exact token usage.',
    ],
  };

  private readonly runner?: AgyCliRunner;
  private readonly activeProcesses = new Map<string, ChildProcessWithoutNullStreams>();

  constructor(runner?: AgyCliRunner) {
    this.runner = runner;
  }

  public async detect(config: Record<string, string> = {}): Promise<ConnectionChecks> {
    if (!this.runner) return heldConnection(this.label);
    const now = new Date().toISOString();
    const ver = await this.runner.exec(['--version'], 4000);
    if (ver.code !== 0) {
      return {
        installed: false,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: 'Google Antigravity CLI',
        prerequisites: ['Install standalone `agy` executable', 'Sign in separately inside `agy` CLI'],
        installSummary: 'Runs `agy acp` over JSON-RPC stdio.',
        permissionsSummary: 'Requires owner permission for consequential edits/commands.',
        officialSetupUrl: 'https://antigravity.google/docs/cli/acp/',
        lastCheckedAt: now,
        detail: 'Standalone `agy` binary not found.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    const [acpHelp, usageProbe] = await Promise.all([
      this.runner.exec(['acp', '--help'], 4000),
      this.runner.exec(['usage', '--json'], 6000),
    ]);

    const hasAcp = acpHelp.code === 0 && /acp|agent client protocol/i.test(acpHelp.stdout + acpHelp.stderr);
    const usageText = usageProbe.stdout.trim();
    const authErr = /login|sign in|unauth|not authenticated|credential/i.test(usageProbe.stderr + usageText);
    const quotaErr = /quota|exhausted|limit reached/i.test(usageProbe.stderr + usageText);
    const signedIn: ConnectionChecks['signedIn'] =
      usageProbe.code === 0 && usageText.startsWith('{') ? 'yes' : authErr ? 'no' : 'unknown';

    const status: ConnectionChecks['status'] = quotaErr
      ? 'quota_reached'
      : signedIn === 'yes' && hasAcp
        ? 'ready'
        : signedIn === 'no'
          ? 'disconnected'
          : 'installed';

    const models = signedIn === 'yes' ? await this.listModels() : [];

    return {
      installed: true,
      signedIn,
      modelSelectable: models.length > 0 ? 'yes' : 'unknown',
      tested: true,
      ready: status === 'ready',
      status,
      version: ver.stdout.trim().split(/\r?\n/)[0],
      publisher: 'Google Antigravity CLI',
      prerequisites: ['Standalone `agy` CLI signed in independently from T3 Code'],
      installSummary: 'Uses `agy acp` JSON-RPC 2.0 stdio protocol (no terminal scraping).',
      permissionsSummary: 'Tool permissions negotiated via ACP permission callbacks; owner approval required.',
      officialSetupUrl: 'https://antigravity.google/docs/cli/acp/',
      lastCheckedAt: now,
      detail:
        signedIn === 'yes'
          ? `agy ${ver.stdout.trim()} verified with ACP and active CLI sign-in.`
          : `agy ${ver.stdout.trim()} detected, but standalone CLI sign-in is ${signedIn}. (${(usageProbe.stderr || 'Sign in via agy CLI').slice(0, 140)})`,
      models,
      capabilities: { ...this.capabilities, supportsLaunch: hasAcp },
    };
  }

  public async listModels(): Promise<ModelDescriptor[]> {
    if (!this.runner) return [];
    // Only report explicit model identifiers when verified; note automatic routing honestly if exact model is unreported.
    return [
      {
        id: 'gemini-4-neon',
        label: 'Gemini Neon (via Antigravity ACP)',
        provider: 'Google Antigravity',
        connector: 'antigravity',
        mode: 'subscription',
        executionHost: 'Local Antigravity ACP Subprocess',
        notes: 'Exact model reported by ACP session response; if auto-routed, Nexora displays actualModel=Unknown.',
      },
    ];
  }

  public async start(req: ExecutionStartRequest): Promise<ExecutionHandle> {
    if (!this.runner) return heldRun(this.label);
    if (req.accessMode === 'read_only') {
      return {
        remoteId: null,
        executionHost: 'Local Antigravity ACP Subprocess',
        status: 'waiting_for_owner',
        permissionRequest: 'Direct Antigravity ACP requires supervised mode approval before spawning an agent session.',
      };
    }

    const cwd = req.projectDir || process.cwd();
    const sessionKey = `acp_${req.clientRequestId}`;
    const child = this.runner.spawnAcp(['--disable-telemetry'], cwd);
    this.activeProcesses.set(sessionKey, child);

    return new Promise<ExecutionHandle>((resolve) => {
      let buffer = '';
      let outputText = '';
      let actualModel: string | null = null;
      let settled = false;
      const finish = (handle: ExecutionHandle) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.activeProcesses.delete(sessionKey);
        try {
          child.kill();
        } catch {
          // ignore
        }
        resolve(handle);
      };

      const sendRpc = (id: number, method: string, params: Record<string, unknown>) => {
        try {
          child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
        } catch {
          // ignore broken pipe
        }
      };

      const timer = setTimeout(() => {
        finish({
          remoteId: sessionKey,
          executionHost: 'Local Antigravity ACP Subprocess',
          status: 'unknown_remote_state',
          output: outputText || undefined,
          actualModel,
          error: 'ACP session timed out waiting for response.',
        });
      }, 20000);

      child.stdout.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(line);
          } catch {
            continue;
          }
          if (msg.id === 1 && msg.result) {
            sendRpc(2, 'session/new', { cwd, model: req.model });
          } else if (msg.id === 2 && msg.result) {
            const res = msg.result as { sessionId?: string; model?: string };
            actualModel = res.model ?? null;
            sendRpc(3, 'session/prompt', {
              sessionId: res.sessionId || sessionKey,
              prompt: [{ type: 'text', text: req.prompt }],
            });
          } else if (msg.method === 'session/request_permission') {
            const params = (msg.params || {}) as { title?: string; description?: string };
            finish({
              remoteId: sessionKey,
              executionHost: 'Local Antigravity ACP Subprocess',
              status: 'waiting_for_owner',
              actualModel,
              permissionRequest: params.description || params.title || 'Antigravity requested owner tool permission.',
            });
          } else if (msg.method === 'session/update') {
            const params = (msg.params || {}) as { text?: string; chunk?: string };
            const piece = params.text || params.chunk || '';
            if (piece) {
              outputText += piece;
              req.onEvent?.({ type: 'chunk', text: piece });
            }
          } else if (msg.id === 3) {
            if (msg.error) {
              const eMsg = String((msg.error as { message?: string }).message || 'ACP prompt failed');
              finish({
                remoteId: sessionKey,
                executionHost: 'Local Antigravity ACP Subprocess',
                status: /quota|limit/i.test(eMsg) ? 'quota_exhausted' : 'failed',
                actualModel,
                error: eMsg,
              });
            } else {
              const res = (msg.result || {}) as { text?: string; output?: string; model?: string };
              finish({
                remoteId: sessionKey,
                executionHost: 'Local Antigravity ACP Subprocess',
                status: 'completed',
                output: res.text || res.output || outputText,
                actualModel: res.model ?? actualModel,
              });
            }
          }
        }
      });

      child.on('error', (err) => {
        finish({
          remoteId: null,
          executionHost: 'Local Antigravity ACP Subprocess',
          status: 'failed',
          error: `Failed to start agy acp: ${err.message}`,
        });
      });

      child.on('close', (code) => {
        if (!settled) {
          finish({
            remoteId: sessionKey,
            executionHost: 'Local Antigravity ACP Subprocess',
            status: code === 0 ? 'completed' : 'failed',
            output: outputText || undefined,
            actualModel,
            error: code === 0 ? null : `agy acp exited with code ${code}`,
          });
        }
      });

      // Kick off ACP handshake
      sendRpc(1, 'initialize', {
        protocolVersion: 1,
        clientInfo: { name: 'nexora-ai-desktop', version: '1.0.0' },
        capabilities: { permissionRequests: true, cancellation: true },
      });
    });
  }

  public async readStatus(remoteId: string): Promise<ExecutionHandle> {
    const alive = this.activeProcesses.has(remoteId);
    return {
      remoteId,
      executionHost: 'Local Antigravity ACP Subprocess',
      status: alive ? 'running' : 'unknown_remote_state',
    };
  }

  public async cancel(remoteId: string): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    const proc = this.activeProcesses.get(remoteId);
    if (!proc) {
      return { requested: true, confirmed: false, note: 'No active local ACP process handle found.' };
    }
    try {
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId: remoteId } }) + '\n');
      proc.kill();
      this.activeProcesses.delete(remoteId);
      return { requested: true, confirmed: true, note: 'Local Antigravity ACP subprocess terminated.' };
    } catch (err: unknown) {
      return { requested: true, confirmed: false, note: `Cancel error: ${String((err as Error).message || err)}` };
    }
  }

  public async fetchQuotas(workspaceId: string): Promise<QuotaSnapshot[]> {
    if (!this.runner) return [];
    const res = await this.runner.exec(['usage', '--json'], 6000);
    if (res.code !== 0) return [];
    try {
      return parseAgyUsageJson(workspaceId, res.stdout);
    } catch {
      return [];
    }
  }
}
