/** Native account and custom remote routes are disabled. Only test doubles may supply transports. */
import { heldConnection, heldRun } from './base';
import type { ChildProcess } from 'node:child_process';
import type {
  AdapterCapabilities,
  ConnectionChecks,
  ModelDescriptor,
  QuotaSnapshot,
} from '../../shared/types';
import type { SecretStore } from '../secrets';
import type { ExecutionAdapter, ExecutionHandle, ExecutionStartRequest } from './base';



export interface CliExecFn {
  (cmd: string, args: string[], opts?: { stdin?: string; timeoutMs?: number; env?: NodeJS.ProcessEnv; cwd?: string }): Promise<{
    ok: boolean;
    code: number;
    stdout: string;
    stderr: string;
    path?: string;
  }>;
}

export const defaultCliExec: CliExecFn = async () => ({
  ok: false, code: 1, stdout: '', stderr: 'CLI subprocesses are on HOLD in this build.',
});

export function launchInteractiveCliLogin(_command: 'claude' | 'codex', _args: string[]) {
  return { launched: false, commandLine: '', message: 'Native account automation is on HOLD. No sign-in was started.' };
}

// ==================== 1. CLAUDE CODE CLI ADAPTER ====================
export class ClaudeCodeAdapter implements ExecutionAdapter {
  public readonly id = 'claude_code' as const;
  public readonly label = 'Claude Code CLI';
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: false,
    supportsCancel: true,
    supportsPermissionRequests: true,
    supportsUsageTokens: true,
    supportsQuotaSnapshots: false,
    supportsRemoteHost: false,
    supportsNotebookExecution: false,
    unsupportedNotes: ['Use the official CLI only under an authorized account.'],
  };

  private readonly execFn: CliExecFn;
  private readonly activeProcs = new Map<string, ChildProcess>();

  constructor(execFn: CliExecFn = defaultCliExec) {
    this.execFn = execFn;
  }

  public async detect(): Promise<ConnectionChecks> {
    if (this.execFn === defaultCliExec) return heldConnection(this.label);
    const now = new Date().toISOString();
    const ver = await this.execFn('claude', ['--version'], { timeoutMs: 4500 });
    if (!ver.ok) {
      return {
        installed: false,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: 'Anthropic Claude Code CLI',
        prerequisites: ['Install Claude Code (`npm i -g @anthropic-ai/claude-code`)', 'Sign in with `claude auth login`'],
        installSummary: 'Runs official `claude -p --output-format json` using your signed-in Claude account.',
        permissionsSummary: 'Check native CLI account permissions and project scope.',
        officialSetupUrl: 'https://docs.anthropic.com/en/docs/claude-code',
        lastCheckedAt: now,
        detail: 'Claude Code CLI (`claude`) not found in PATH. Install it or add an API key model instead.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    const auth = await this.execFn('claude', ['auth', 'status'], { timeoutMs: 5000 });
    let signedIn = false;
    try { signedIn = auth.ok && JSON.parse(auth.stdout).loggedIn === true; } catch { /* no verified session */ }
    const models = await this.listModels();

    return {
      installed: true,
      signedIn: signedIn ? 'yes' : 'no',
      modelSelectable: signedIn ? 'yes' : 'no',
      tested: true,
      ready: signedIn,
      status: signedIn ? 'ready' : 'installed',
      version: ver.stdout.split(/\r?\n/)[0],
      executablePath: ver.path,
      publisher: 'Anthropic Claude Code CLI',
      prerequisites: ['Claude Code CLI installed', 'Authenticated via `claude auth login`'],
      installSummary: 'Native CLI. Verify provider terms and permissions before use.',
      permissionsSummary: 'Scoped read-only print mode (`-p --output-format json`) by default.',
      officialSetupUrl: 'https://docs.anthropic.com/en/docs/claude-code',
      lastCheckedAt: now,
      detail: signedIn
        ? `Claude Code ${ver.stdout.split(/\r?\n/)[0]} signed in and ready.`
        : `Claude Code ${ver.stdout.split(/\r?\n/)[0]} installed — click Sign In to run \`claude auth login\`.`,
      models,
      capabilities: this.capabilities,
    };
  }

  public async listModels(): Promise<ModelDescriptor[]> {
    if (this.execFn === defaultCliExec) return [];
    return [
      {
        id: 'default',
        label: 'Account default',
        provider: 'Claude Code',
        connector: 'claude_code',
        mode: 'subscription',
        executionHost: 'Local Claude Code CLI',
      },
    ];
  }

  public async start(req: ExecutionStartRequest): Promise<ExecutionHandle> {
    if (this.execFn === defaultCliExec) return heldRun(this.label);
    const contextParts: string[] = [];
    if (req.systemPrompt?.trim()) contextParts.push(`[Workspace Context]\n${req.systemPrompt.trim()}`);
    if (req.history && req.history.length > 0) {
      const recent = req.history.slice(-6).map((h) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${h.content}`).join('\n');
      contextParts.push(`[Recent Conversation]\n${recent}`);
    }
    contextParts.push(req.prompt);
    const fullPrompt = contextParts.join('\n\n');

    const args = ['-p', '--output-format', 'json', '--tools', '', '--no-session-persistence'];
    if (req.model && req.model !== 'default') {
      args.push('--model', req.model);
    }
    const res = await this.execFn('claude', args, { stdin: fullPrompt, timeoutMs: 120000, cwd: req.projectDir });
    if (!res.ok) {
      const combined = `${res.stderr} ${res.stdout}`.trim();
      const isAuth = /login|auth|unauthenticated|unauthorized|401/i.test(combined);
      const isQuota = /quota|rate.?limit|429|limit reached/i.test(combined);
      return {
        remoteId: req.clientRequestId,
        executionHost: 'Local Claude Code CLI',
        status: isQuota ? 'quota_exhausted' : isAuth ? 'waiting_for_owner' : 'failed',
        error: isAuth
          ? 'Claude Code sign-in required. Click Sign In in Connections (`claude auth login`).'
          : `Claude Code exited with code ${res.code}.`,
      };
    }

    let output = '';
    let actualModel: string | null = req.model || 'default';
    let usage: ExecutionHandle['usage'];
    try {
      const parsed = JSON.parse(res.stdout) as {
        is_error?: boolean;
        result?: string;
        model?: string;
        usage?: {
          input_tokens?: number;
          cache_read_input_tokens?: number;
          output_tokens?: number;
        };
      };
      if (parsed.is_error) throw new Error('Claude rejected the request');
      if (typeof parsed.result === 'string') output = parsed.result;
      if (parsed.model) actualModel = parsed.model;
      if (parsed.usage) {
        const inp = typeof parsed.usage.input_tokens === 'number' ? parsed.usage.input_tokens : null;
        const out = typeof parsed.usage.output_tokens === 'number' ? parsed.usage.output_tokens : null;
        usage = {
          inputTokens: inp,
          cachedInputTokens: typeof parsed.usage.cache_read_input_tokens === 'number' ? parsed.usage.cache_read_input_tokens : null,
          outputTokens: out,
          totalTokens: inp !== null && out !== null ? inp + out : null,
          model: actualModel,
        };
      }
    } catch {
      output = '';
    }

    return {
      remoteId: req.clientRequestId,
      executionHost: 'Local Claude Code CLI',
      status: output.trim() ? 'completed' : 'failed',
      error: output.trim() ? undefined : 'Claude returned no valid answer. Check the selected model and account.',
      output,
      actualModel,
      usage,
    };
  }

  public async readStatus(remoteId: string): Promise<ExecutionHandle> {
    return { remoteId, executionHost: 'Local Claude Code CLI', status: 'unknown_remote_state' };
  }

  public async cancel(remoteId: string): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    const proc = this.activeProcs.get(remoteId);
    if (proc) {
      proc.kill();
      this.activeProcs.delete(remoteId);
      return { requested: true, confirmed: true, note: 'Terminated local Claude Code process.' };
    }
    return { requested: true, confirmed: false, note: 'No running Claude Code process found.' };
  }

  public async fetchQuotas(): Promise<QuotaSnapshot[]> {
    return [];
  }
}

// ==================== 2. OPENAI CODEX CLI ADAPTER ====================
export class CodexCliAdapter implements ExecutionAdapter {
  public readonly id = 'codex_cli' as const;
  public readonly label = 'OpenAI Codex CLI';
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: false,
    supportsCancel: true,
    supportsPermissionRequests: true,
    supportsUsageTokens: true,
    supportsQuotaSnapshots: false,
    supportsRemoteHost: false,
    supportsNotebookExecution: false,
    unsupportedNotes: ['Opt-in only — requires user installation and `codex login` (ChatGPT account or API key).'],
  };

  private readonly execFn: CliExecFn;

  constructor(execFn: CliExecFn = defaultCliExec) {
    this.execFn = execFn;
  }

  public async detect(): Promise<ConnectionChecks> {
    if (this.execFn === defaultCliExec) return heldConnection(this.label);
    const now = new Date().toISOString();
    const ver = await this.execFn('codex', ['--version'], { timeoutMs: 4500 });
    if (!ver.ok) {
      return {
        installed: false,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: 'OpenAI Codex CLI',
        prerequisites: ['Install Codex CLI (`npm i -g @openai/codex`)', 'Sign in with `codex login`'],
        installSummary: 'Runs official `codex exec --json` in read-only mode using your own ChatGPT or OpenAI sign-in.',
        permissionsSummary: 'Read-only sandbox by default (`codex exec`). Only runs when explicitly chosen by the user.',
        officialSetupUrl: 'https://github.com/openai/codex',
        lastCheckedAt: now,
        detail: 'OpenAI Codex CLI (`codex`) not found in PATH. Install it or choose another provider.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    const auth = await this.execFn('codex', ['login', 'status'], { timeoutMs: 5000 });
    const signedIn = auth.ok && auth.code === 0 && !/not logged in|logged out/i.test(auth.stdout + auth.stderr);
    const models = await this.listModels();

    return {
      installed: true,
      signedIn: signedIn ? 'yes' : 'no',
      modelSelectable: signedIn ? 'yes' : 'no',
      tested: true,
      ready: signedIn,
      status: signedIn ? 'ready' : 'installed',
      version: ver.stdout.split(/\r?\n/)[0],
      executablePath: ver.path,
      publisher: 'OpenAI Codex CLI',
      prerequisites: ['Codex CLI installed', 'Signed in via `codex login`'],
      installSummary: 'Native CLI. Verify provider terms and permissions before use.',
      permissionsSummary: 'Runs safely in read-only mode by default.',
      officialSetupUrl: 'https://github.com/openai/codex',
      lastCheckedAt: now,
      detail: signedIn
        ? `Codex CLI ${ver.stdout.split(/\r?\n/)[0]} signed in and ready.`
        : `Codex CLI ${ver.stdout.split(/\r?\n/)[0]} installed — click Sign In to run \`codex login\`.`,
      models,
      capabilities: this.capabilities,
    };
  }

  public async listModels(): Promise<ModelDescriptor[]> {
    if (this.execFn === defaultCliExec) return [];
    return [
      {
        id: 'default',
        label: 'Account default',
        provider: 'OpenAI Codex',
        connector: 'codex_cli',
        mode: 'subscription',
        executionHost: 'Local OpenAI Codex CLI',
      },
    ];
  }

  public async start(req: ExecutionStartRequest): Promise<ExecutionHandle> {
    if (this.execFn === defaultCliExec) return heldRun(this.label);
    const contextParts: string[] = [];
    if (req.systemPrompt?.trim()) contextParts.push(`[Workspace Context]\n${req.systemPrompt.trim()}`);
    if (req.history && req.history.length > 0) {
      const recent = req.history.slice(-6).map((h) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${h.content}`).join('\n');
      contextParts.push(`[Recent Conversation]\n${recent}`);
    }
    contextParts.push(req.prompt);
    const fullPrompt = contextParts.join('\n\n');

    const args = ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only', '--ephemeral'];
    if (req.model && req.model !== 'default') {
      args.push('--model', req.model);
    }
    args.push('-');

    const res = await this.execFn('codex', args, { stdin: fullPrompt, timeoutMs: 120000, cwd: req.projectDir });
    if (!res.ok) {
      const combined = `${res.stderr} ${res.stdout}`.trim();
      const isAuth = /login|auth|unauthenticated|401/i.test(combined);
      const isQuota = /quota|rate.?limit|429|usage limit/i.test(combined);
      return {
        remoteId: req.clientRequestId,
        executionHost: 'Local OpenAI Codex CLI',
        status: isQuota ? 'quota_exhausted' : isAuth ? 'waiting_for_owner' : 'failed',
        error: isAuth
          ? 'Codex CLI sign-in required. Click Sign In in Connections (`codex login`).'
          : `Codex exited with code ${res.code}.`,
      };
    }

    // Parse JSONL output from `codex exec --json`
    const lines = res.stdout.split(/\r?\n/).filter((l) => l.trim().startsWith('{'));
    const textChunks: string[] = [];
    let actualModel: string | null = req.model || 'default';
    let usage: ExecutionHandle['usage'];

    for (const line of lines) {
      try {
        const ev = JSON.parse(line) as {
          type?: string;
          model?: string;
          text?: string;
          item?: { type?: string; text?: string; content?: Array<{ text?: string }> };
          usage?: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number };
        };
        if (ev.model) actualModel = ev.model;
        if (ev.type === 'item.completed' && ev.item?.type === 'agent_message' && ev.item.text) textChunks.push(ev.item.text);
        if (ev.type === 'item.completed' && ev.item?.type === 'agent_message' && !ev.item.text && Array.isArray(ev.item.content)) {
          for (const c of ev.item.content) {
            if (c.text) textChunks.push(c.text);
          }
        }
        if (ev.usage) {
          const inp = typeof ev.usage.input_tokens === 'number' ? ev.usage.input_tokens : null;
          const out = typeof ev.usage.output_tokens === 'number' ? ev.usage.output_tokens : null;
          usage = {
            inputTokens: inp,
            cachedInputTokens: typeof ev.usage.cached_input_tokens === 'number' ? ev.usage.cached_input_tokens : null,
            outputTokens: out,
            totalTokens: inp !== null && out !== null ? inp + out : null,
            model: actualModel,
          };
        }
      } catch {
        // ignore non-JSON log lines
      }
    }

    return {
      remoteId: req.clientRequestId,
      executionHost: 'Local OpenAI Codex CLI',
      status: textChunks.join('').trim() ? 'completed' : 'failed',
      error: textChunks.join('').trim() ? undefined : 'Codex returned no assistant answer. Check the model or account limits.',
      output: textChunks.join('\n').trim(),
      actualModel,
      usage,
    };
  }

  public async readStatus(remoteId: string): Promise<ExecutionHandle> {
    return { remoteId, executionHost: 'Local OpenAI Codex CLI', status: 'unknown_remote_state' };
  }

  public async cancel(): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    return { requested: true, confirmed: false, note: 'Codex exec runs synchronously per turn.' };
  }

  public async fetchQuotas(): Promise<QuotaSnapshot[]> {
    return [];
  }
}

// ==================== 3. UNIVERSAL OPENAI-COMPATIBLE ADAPTER ====================
export function validateCustomProviderUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!URL.canParse(trimmed)) {
    throw new Error('Invalid custom provider Base URL.');
  }
  const u = new URL(trimmed);
  const isLoopback = u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopback)) {
    throw new Error('Custom provider Base URL must use HTTPS (or HTTP only on localhost / 127.0.0.1).');
  }
  if (u.search || u.hash) throw new Error("Remove the query or fragment from the provider URL.");
  if (u.username || u.password) {
    throw new Error('Base URL must not embed credentials; enter API keys in the secure key field.');
  }
  return u.href.replace(/\/+$/, '');
}

export class OpenAiCompatibleAdapter implements ExecutionAdapter {
  public readonly id = 'openai_compatible' as const;

  private profileKey(config: Record<string, string>): string {
    const key = config.secretKeyName || '';
    if (config.profileId && key && key !== 'um_key_' + config.profileId) {
      throw new Error('Review the credential assigned to this model.');
    }
    return key;
  }
  public readonly label = 'Custom OpenAI-Compatible Provider';
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: false,
    supportsCancel: true,
    supportsPermissionRequests: false,
    supportsUsageTokens: true,
    supportsQuotaSnapshots: false,
    supportsRemoteHost: true,
    supportsNotebookExecution: false,
    unsupportedNotes: ['Works with OpenRouter, Groq, DeepSeek, Mistral, xAI Grok, LM Studio, vLLM, or any OpenAI-compatible API.'],
  };

  private readonly secrets: SecretStore;
  private readonly fetchImpl?: typeof fetch;
  private readonly activeAborts = new Map<string, AbortController>();

  constructor(secrets: SecretStore, fetchImpl?: typeof fetch) {
    this.secrets = secrets;
    this.fetchImpl = fetchImpl;
  }

  public async detect(config: Record<string, string> = {}): Promise<ConnectionChecks> {
    if (!this.fetchImpl) return heldConnection(this.label);
    const now = new Date().toISOString();
    const baseUrlRaw = config.baseUrl || config.endpoint || '';
    if (!baseUrlRaw) {
      return {
        installed: true,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: 'Custom OpenAI-Compatible Endpoint',
        prerequisites: ['Add any OpenAI-compatible Base URL (OpenRouter, Groq, DeepSeek, LM Studio, etc.)'],
        installSummary: 'Connect any third-party or self-hosted AI provider freely.',
        permissionsSummary: 'A task may send prompts, system context and recent messages.',
        officialSetupUrl: 'https://openrouter.ai/docs',
        lastCheckedAt: now,
        detail: 'Add a custom model in Your AI Models to configure any OpenAI-compatible provider.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    try {
      const baseUrl = validateCustomProviderUrl(baseUrlRaw);
      const workspaceId = config.workspaceId || '';
      const secretKey = this.profileKey(config);
      const apiKey = workspaceId && secretKey ? this.secrets.getSecret(workspaceId, secretKey) : null;
      if (secretKey && !apiKey) throw new Error('Model key unavailable.');
      const headers: Record<string, string> = {};
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;

      const res = await this.fetchImpl(`${baseUrl}/models`, { headers, redirect: 'error' });
      if (res.status === 401 || res.status === 403) {
        return {
          installed: true,
          signedIn: 'expired',
          modelSelectable: 'no',
          tested: true,
          ready: false,
          status: 'expired',
          publisher: baseUrl,
          prerequisites: ['Valid API key'],
          installSummary: 'Authentication failed on custom endpoint.',
          permissionsSummary: 'Disconnected.',
          officialSetupUrl: baseUrl,
          lastCheckedAt: now,
          detail: `HTTP ${res.status} — check your API key for ${baseUrl}.`,
          models: [],
          capabilities: this.capabilities,
        };
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models: ModelDescriptor[] = (data.data ?? [])
        .map((m) => String(m.id || ''))
        .filter(Boolean)
        .slice(0, 30)
        .map((id) => ({
          id,
          label: id,
          provider: baseUrl,
          connector: 'openai_compatible',
          mode: 'api',
          executionHost: baseUrl,
        }));

      return {
        installed: true,
        signedIn: 'yes',
        modelSelectable: 'yes',
        tested: true,
        ready: true,
        status: 'ready',
        publisher: baseUrl,
        prerequisites: ['Verified custom endpoint'],
        installSummary: 'Connected to custom OpenAI-compatible API.',
        permissionsSummary: 'Sends prompts, system context and up to twelve recent messages to this endpoint.',
        officialSetupUrl: baseUrl,
        lastCheckedAt: now,
        detail: `Connected to ${baseUrl} (${models.length} model(s) listed).`,
        models,
        capabilities: this.capabilities,
      };
    } catch (err) {
      return {
        installed: true,
        signedIn: 'unknown',
        modelSelectable: 'unknown',
        tested: true,
        ready: false,
        status: 'disconnected',
        publisher: 'Custom provider',
        prerequisites: ['Reachable HTTPS or localhost endpoint'],
        installSummary: 'Could not reach custom endpoint.',
        permissionsSummary: 'Disconnected.',
        officialSetupUrl: 'https://openrouter.ai/docs',
        lastCheckedAt: now,
        detail: 'Custom endpoint check failed. Verify the URL and credentials.',
        models: [],
        capabilities: this.capabilities,
      };
    }
  }

  public async listModels(config: Record<string, string> = {}): Promise<ModelDescriptor[]> {
    const det = await this.detect(config);
    return det.models;
  }

  public async start(req: ExecutionStartRequest, config: Record<string, string> = {}): Promise<ExecutionHandle> {
    if (!this.fetchImpl) return heldRun(this.label);
    const baseUrlRaw = config.baseUrl || config.endpoint || '';
    if (!baseUrlRaw) {
      return { remoteId: null, executionHost: this.label, status: 'failed', error: 'No Base URL configured for custom provider.' };
    }
    const baseUrl = validateCustomProviderUrl(baseUrlRaw);
    const secretKey = this.profileKey(config);
    const apiKey = secretKey ? this.secrets.getSecret(req.workspaceId, secretKey) : null;
    if (secretKey && !apiKey) {
      return { remoteId: null, executionHost: this.label, status: 'failed', error: 'Re-enter this model key before sending a prompt.' };
    }

    const ac = new AbortController();
    this.activeAborts.set(req.clientRequestId, ac);
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;

      const messages: Array<{ role: string; content: string }> = [];
      if (req.systemPrompt?.trim()) messages.push({ role: 'system', content: req.systemPrompt.trim() });
      for (const h of (req.history ?? []).slice(-12)) {
        messages.push({ role: h.role, content: h.content });
      }
      messages.push({ role: 'user', content: req.prompt });

      // Never replay a potentially billable POST or forward its payload on redirect.
      const res = await this.fetchImpl(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        redirect: 'error',
        body: JSON.stringify({ model: req.model, messages }),
        signal: ac.signal,
      });
      if (res.status === 429) {
        return { remoteId: null, executionHost: baseUrl, status: 'quota_exhausted', error: `Rate limit / quota reached on ${baseUrl} (HTTP 429).` };
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        id?: string;
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const inp = typeof data.usage?.prompt_tokens === 'number' ? data.usage.prompt_tokens : null;
      const out = typeof data.usage?.completion_tokens === 'number' ? data.usage.completion_tokens : null;
      const total = typeof data.usage?.total_tokens === 'number' ? data.usage.total_tokens : inp !== null && out !== null ? inp + out : null;
      return {
        remoteId: data.id || req.clientRequestId,
        executionHost: baseUrl,
        status: 'completed',
        output: data.choices?.[0]?.message?.content ?? '',
        actualModel: data.model ?? req.model,
        usage: {
          inputTokens: inp,
          outputTokens: out,
          totalTokens: total,
          model: data.model ?? req.model,
        },
      };
    } catch (err) {
      if (ac.signal.aborted) {
        return { remoteId: req.clientRequestId, executionHost: baseUrl, status: 'cancelled', error: 'Cancelled by user.' };
      }
      return { remoteId: null, executionHost: baseUrl, status: 'failed', error: 'Custom request failed. Check the provider before retrying.' };
    } finally {
      this.activeAborts.delete(req.clientRequestId);
    }
  }

  public async readStatus(remoteId: string): Promise<ExecutionHandle> {
    return { remoteId, executionHost: this.label, status: 'unknown_remote_state' };
  }

  public async cancel(remoteId: string): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    const ac = this.activeAborts.get(remoteId);
    if (!ac) return { requested: true, confirmed: false, note: 'No active custom API request.' };
    ac.abort();
    return { requested: true, confirmed: true, note: 'Aborted custom provider HTTP request.' };
  }

  public async fetchQuotas(): Promise<QuotaSnapshot[]> {
    return [];
  }
}
