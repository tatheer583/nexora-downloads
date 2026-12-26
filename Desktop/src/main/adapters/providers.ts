import { heldConnection, heldRun } from './base';
import { normalizeProviderUsage } from '../../shared/accounting';
import type {
  AdapterCapabilities,
  ConnectionChecks,
  ConnectorId,
  ModelDescriptor,
  QuotaSnapshot,
} from '../../shared/types';
import type { ExecutionAdapter, ExecutionHandle, ExecutionStartRequest } from './base';
import type { SecretStore } from '../secrets';

export function validateLocalEndpoint(value: string): void {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !['http:', 'https:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('Local Ollama requires a loopback URL without credentials, query or fragment.');
  }
}

// A local server can proxy remote models. Reject cloud identifiers and check the
// model metadata before forwarding any project context. A trusted runtime is still required.
function localModelName(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && !/(?:^|[-:/])cloud(?:$|[-:/])/i.test(value);
}

async function fetchWithTimeoutAndRetry(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  opts: { timeoutMs?: number; maxRetries?: number; externalSignal?: AbortSignal } = {},
): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? 90000;
  const maxRetries = opts.maxRetries ?? 0;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (opts.externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const timerAc = new AbortController();
    const timer = setTimeout(() => timerAc.abort(), timeoutMs);
    const onExtAbort = () => timerAc.abort();
    opts.externalSignal?.addEventListener('abort', onExtAbort, { once: true });
    try {
      const res = await fetchImpl(url, { ...init, redirect: 'error', signal: timerAc.signal });
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (opts.externalSignal?.aborted || attempt >= maxRetries) throw err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
      opts.externalSignal?.removeEventListener('abort', onExtAbort);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError || 'Request failed'));
}

export class DirectProviderAdapter implements ExecutionAdapter {
  public readonly id: ConnectorId;
  public readonly label: string;
  public readonly capabilities: AdapterCapabilities = {
    supportsLaunch: true,
    supportsStreaming: false,
    supportsCancel: true,
    supportsPermissionRequests: false,
    supportsUsageTokens: true,
    supportsQuotaSnapshots: false,
    supportsRemoteHost: true,
    supportsNotebookExecution: false,
    unsupportedNotes: [],
  };

  private readonly secrets: SecretStore;
  private readonly fetchImpl?: typeof fetch;
  private readonly activeAborts = new Map<string, AbortController>();

  constructor(
    id: 'gemini_api' | 'openai_api' | 'anthropic_api' | 'local_ollama',
    secrets: SecretStore,
    fetchImpl?: typeof fetch,
  ) {
    this.id = id;
    this.secrets = secrets;
    // No remote transport is wired into this build. In-memory doubles are used by tests.
    this.fetchImpl = fetchImpl ?? (id === 'local_ollama' ? fetch : undefined);
    this.capabilities.supportsRemoteHost = false;
    this.capabilities.supportsLaunch = !!this.fetchImpl;
    const labels: Record<typeof id, string> = {
      gemini_api: 'Google Gemini API',
      openai_api: 'OpenAI Responses API',
      anthropic_api: 'Anthropic Messages API',
      local_ollama: 'Local Ollama (127.0.0.1)',
    };
    this.label = labels[id];
  }

  private resolveSecretKey(config?: Record<string, string>): string {
    if (config?.profileId && config.secretKeyName !== 'um_key_' + config.profileId) return '';
    if (config?.secretKeyName?.trim()) return config.secretKeyName.trim();
    if (this.id === 'gemini_api') return 'GEMINI_API_KEY';
    if (this.id === 'openai_api') return 'OPENAI_API_KEY';
    if (this.id === 'anthropic_api') return 'ANTHROPIC_API_KEY';
    return '';
  }

  public async detect(config: Record<string, string> = {}): Promise<ConnectionChecks> {
    if (!this.fetchImpl) return heldConnection(this.label);
    const now = new Date().toISOString();
    const workspaceId = config.workspaceId || '';
    const keyName = this.resolveSecretKey(config);

    if (this.id === 'local_ollama') {
      const ollamaBase = (config.baseUrl || config.endpoint || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      try {
        validateLocalEndpoint(ollamaBase);
        const res = await this.fetchImpl(`${ollamaBase}/api/tags`, { redirect: 'error', signal: AbortSignal.timeout(4000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { models?: Array<{ name?: string; remote_model?: string; remote_host?: string }> };
        const models: ModelDescriptor[] = (data.models ?? [])
          .filter((m) => !m.remote_model && !m.remote_host)
          .map((m) => m.name)
          .filter(localModelName)
          .map((m) => ({
            id: m,
            label: `${m} (Ollama Local)`,
            provider: 'Ollama',
            connector: 'local_ollama',
            mode: 'local',
            executionHost: 'Local Ollama',
          }));
        return {
          installed: true,
          signedIn: 'yes',
          modelSelectable: models.length > 0 ? 'yes' : 'no',
          tested: true,
          ready: models.length > 0,
          status: models.length > 0 ? 'ready' : 'installed',
          publisher: 'Ollama',
          prerequisites: ['Ollama running on 127.0.0.1:11434'],
          installSummary: 'Local open-weight inference.',
          permissionsSummary: 'Loopback endpoint. Check whether the runtime uses cloud inference.',
          officialSetupUrl: 'https://ollama.com/download',
          lastCheckedAt: now,
          detail: `Connected to Ollama (${models.length} model(s)).`,
          models,
          capabilities: this.capabilities,
        };
      } catch (err: unknown) {
        return {
          installed: false,
          signedIn: 'no',
          modelSelectable: 'no',
          tested: true,
          ready: false,
          status: 'missing',
          publisher: 'Ollama',
          prerequisites: ['Start Ollama locally on 127.0.0.1:11434'],
          installSummary: 'Optional local model host.',
          permissionsSummary: 'Loopback only.',
          officialSetupUrl: 'https://ollama.com/download',
          lastCheckedAt: now,
          detail: 'Local Ollama unavailable.',
          models: [],
          capabilities: this.capabilities,
        };
      }
    }

    const apiKey = keyName && workspaceId ? this.secrets.getSecret(workspaceId, keyName) : null;
    if (!apiKey) {
      return {
        installed: true,
        signedIn: 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: 'missing',
        publisher: this.label,
        prerequisites: [`Set a key in Desktop. Check whether storage is session-only.`],
        installSummary: 'Direct API billing applies when explicitly chosen.',
        permissionsSummary: 'Sends prompt, system context and recent history.',
        officialSetupUrl:
          this.id === 'gemini_api'
            ? 'https://ai.google.dev/gemini-api/docs/tokens'
            : this.id === 'openai_api'
              ? 'https://developers.openai.com/api/docs/guides/token-counting'
              : 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching',
        lastCheckedAt: now,
        detail: 'No key configured for this route.',
        models: [],
        capabilities: this.capabilities,
      };
    }

    try {
      const models = await this.listModels(config);
      return {
        installed: true,
        signedIn: 'yes',
        modelSelectable: models.length > 0 ? 'yes' : 'unknown',
        tested: true,
        ready: true,
        status: 'ready',
        publisher: this.label,
        prerequisites: [`${keyName} verified`],
        installSummary: 'Direct metered HTTPS API.',
        permissionsSummary: 'Explicit owner selection required; never silent fallback.',
        officialSetupUrl: 'https://ai.google.dev/gemini-api/docs/tokens',
        lastCheckedAt: now,
        detail: `${this.label} key verified (${models.length} model(s)).`,
        models,
        capabilities: this.capabilities,
      };
    } catch (err: unknown) {
      const e = err as { status?: number; message?: string };
      return {
        installed: true,
        signedIn: e.status === 401 || e.status === 403 ? 'expired' : 'no',
        modelSelectable: 'no',
        tested: true,
        ready: false,
        status: e.status === 429 ? 'quota_reached' : e.status === 401 || e.status === 403 ? 'expired' : 'disconnected',
        publisher: this.label,
        prerequisites: [`Valid ${keyName}`],
        installSummary: 'Check key validity and quota.',
        permissionsSummary: 'Disconnected.',
        officialSetupUrl: 'https://ai.google.dev/gemini-api/docs/tokens',
        lastCheckedAt: now,
        detail: 'Provider check failed. Check account access and network settings.',
        models: [],
        capabilities: this.capabilities,
      };
    }
  }

  public async listModels(config: Record<string, string> = {}): Promise<ModelDescriptor[]> {
    if (!this.fetchImpl) return [];
    if (this.id === 'local_ollama') return (await this.detect(config)).models;
    const workspaceId = config.workspaceId || '';
    const keyName = this.resolveSecretKey(config);
    const apiKey = keyName && workspaceId ? this.secrets.getSecret(workspaceId, keyName) : null;

    if (this.id === 'gemini_api' && apiKey) {
      const res = await this.fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models`, {
        redirect: 'error',
        headers: { 'x-goog-api-key': apiKey },
      });
      if (!res.ok) throw Object.assign(new Error(`Gemini HTTP ${res.status}`), { status: res.status });
      const data = (await res.json()) as { models?: Array<{ name?: string; displayName?: string }> };
      return (data.models ?? [])
        .filter((m) => m.name && /gemini/i.test(m.name))
        .slice(0, 12)
        .map((m) => ({
          id: String(m.name).replace(/^models\//, ''),
          label: m.displayName || String(m.name).replace(/^models\//, ''),
          provider: 'Google Gemini API',
          connector: 'gemini_api',
          mode: 'api',
          executionHost: 'Google Gemini API',
        }));
    }

    if (this.id === 'openai_api' && apiKey) {
      const res = await this.fetchImpl('https://api.openai.com/v1/models', {
        redirect: 'error',
        headers: { authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) throw Object.assign(new Error(`OpenAI HTTP ${res.status}`), { status: res.status });
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      return (data.data ?? [])
        .filter((m) => m.id && /^gpt-|^o[134]/i.test(m.id) && !/codex/i.test(m.id))
        .slice(0, 12)
        .map((m) => ({
          id: String(m.id),
          label: String(m.id),
          provider: 'OpenAI API',
          connector: 'openai_api',
          mode: 'api',
          executionHost: 'OpenAI API',
        }));
    }

    if (this.id === 'anthropic_api' && apiKey) {
      const res = await this.fetchImpl('https://api.anthropic.com/v1/models', {
        redirect: 'error',
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      });
      if (!res.ok) throw Object.assign(new Error(`Anthropic HTTP ${res.status}`), { status: res.status });
      const data = (await res.json()) as { data?: Array<{ id?: string; display_name?: string }> };
      return (data.data ?? []).slice(0, 12).map((m) => ({
        id: String(m.id),
        label: m.display_name || String(m.id),
        provider: 'Anthropic API',
        connector: 'anthropic_api',
        mode: 'api',
        executionHost: 'Anthropic API',
      }));
    }

    return [];
  }

  public async start(req: ExecutionStartRequest, config: Record<string, string> = {}): Promise<ExecutionHandle> {
    if (!this.fetchImpl) return heldRun(this.label);
    const ac = new AbortController();
    this.activeAborts.set(req.clientRequestId, ac);
    try {
      const historyMsgs = (req.history ?? []).slice(-12);

      if (this.id === 'local_ollama') {
        const ollamaBase = (config.baseUrl || config.endpoint || 'http://127.0.0.1:11434').replace(/\/+$/, '');
        validateLocalEndpoint(ollamaBase);
        if (!localModelName(req.model)) return heldRun('Cloud or unspecified Ollama model');
        const info = await fetchWithTimeoutAndRetry(this.fetchImpl, `${ollamaBase}/api/show`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model: req.model }),
        }, { timeoutMs: 5000, externalSignal: ac.signal });
        if (!info.ok) throw new Error('Could not verify local model.');
        const details = await info.json() as { remote_host?: string; remote_model?: string; details?: {family?: string} };
        if (!details?.details?.family || details.remote_host || details.remote_model) {
          return heldRun('Cloud or unverified Ollama model');
        }
        const messages: Array<{ role: string; content: string }> = [];
        if (req.systemPrompt?.trim()) messages.push({ role: 'system', content: req.systemPrompt.trim() });
        for (const h of historyMsgs) messages.push({ role: h.role, content: h.content });
        messages.push({ role: 'user', content: req.prompt });

        const res = await fetchWithTimeoutAndRetry(
          this.fetchImpl,
          `${ollamaBase}/api/chat`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: req.model, stream: false, messages }),
          },
          { externalSignal: ac.signal },
        );
        if (!res.ok) throw Object.assign(new Error(`Ollama HTTP ${res.status}`), { status: res.status });
        const data = (await res.json()) as {
          model?: string;
          message?: { content?: string };
          prompt_eval_count?: number;
          eval_count?: number;
        };
        if (typeof data.message?.content !== 'string' || !data.message.content.trim()) {
          throw new Error('No assistant text returned.');
        }
        const input = typeof data.prompt_eval_count === 'number' ? data.prompt_eval_count : null;
        const output = typeof data.eval_count === 'number' ? data.eval_count : null;
        return {
          remoteId: req.clientRequestId,
          executionHost: 'Local Ollama',
          status: 'completed',
          output: data.message?.content ?? '',
          actualModel: data.model ?? req.model,
          usage: {
            inputTokens: input,
            outputTokens: output,
            totalTokens: input !== null && output !== null ? input + output : null,
            model: data.model ?? req.model,
          },
        };
      }

      const keyName = this.resolveSecretKey(config);
      const apiKey = keyName ? this.secrets.getSecret(req.workspaceId, keyName) : null;
      if (!apiKey) {
        return {
          remoteId: null,
          executionHost: this.label,
          status: 'failed',
          error: 'No API key configured for this model.',
        };
      }

      if (this.id === 'gemini_api') {
        const contents = [
          ...historyMsgs.map((h) => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] })),
          { role: 'user', parts: [{ text: req.prompt }] },
        ];
        const body: Record<string, unknown> = { contents };
        if (req.systemPrompt?.trim()) {
          body.systemInstruction = { parts: [{ text: req.systemPrompt.trim() }] };
        }
        const res = await fetchWithTimeoutAndRetry(
          this.fetchImpl,
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(req.model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
            body: JSON.stringify(body),
          },
          { externalSignal: ac.signal },
        );
        if (res.status === 429) return { remoteId: null, executionHost: this.label, status: 'quota_exhausted', error: 'Gemini API quota reached (HTTP 429).' };
        if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: Record<string, number>;
          modelVersion?: string;
        };
        const norm = normalizeProviderUsage('gemini_generate_content', data.usageMetadata ?? {});
        const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
        return {
          remoteId: req.clientRequestId,
          executionHost: 'Google Gemini API',
          status: 'completed',
          output: text,
          actualModel: data.modelVersion ?? req.model,
          usage: { ...norm, model: data.modelVersion ?? req.model },
        };
      }

      if (this.id === 'openai_api') {
        const inputItems = [
          ...historyMsgs.map((h) => ({ role: h.role, content: h.content })),
          { role: 'user', content: req.prompt },
        ];
        const payload: Record<string, unknown> = {
          model: req.model,
          input: historyMsgs.length > 0 ? inputItems : req.prompt,
        };
        if (req.systemPrompt?.trim()) payload.instructions = req.systemPrompt.trim();

        const res = await fetchWithTimeoutAndRetry(
          this.fetchImpl,
          'https://api.openai.com/v1/responses',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
            body: JSON.stringify(payload),
          },
          { externalSignal: ac.signal },
        );
        if (res.status === 429) return { remoteId: null, executionHost: this.label, status: 'quota_exhausted', error: 'OpenAI API quota reached (HTTP 429).' };
        if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
        const data = (await res.json()) as {
          id?: string;
          model?: string;
          output_text?: string;
          usage?: {
            input_tokens?: number;
            output_tokens?: number;
            total_tokens?: number;
            input_tokens_details?: { cached_tokens?: number };
            output_tokens_details?: { reasoning_tokens?: number };
          };
        };
        const norm = normalizeProviderUsage('openai_responses', {
          input_tokens: data.usage?.input_tokens,
          cached_tokens: data.usage?.input_tokens_details?.cached_tokens,
          output_tokens: data.usage?.output_tokens,
          reasoning_tokens: data.usage?.output_tokens_details?.reasoning_tokens,
          total_tokens: data.usage?.total_tokens,
        });
        return {
          remoteId: data.id || req.clientRequestId,
          executionHost: 'OpenAI API',
          status: 'completed',
          output: data.output_text ?? '',
          actualModel: data.model ?? req.model,
          usage: { ...norm, model: data.model ?? req.model },
        };
      }

      // Anthropic Messages API
      const anthropicBody: Record<string, unknown> = {
        model: req.model,
        max_tokens: 2048,
        messages: [
          ...historyMsgs.map((h) => ({ role: h.role, content: h.content })),
          { role: 'user', content: req.prompt },
        ],
      };
      if (req.systemPrompt?.trim()) anthropicBody.system = req.systemPrompt.trim();

      const res = await fetchWithTimeoutAndRetry(
        this.fetchImpl,
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify(anthropicBody),
        },
        { externalSignal: ac.signal },
      );
      if (res.status === 429) return { remoteId: null, executionHost: this.label, status: 'quota_exhausted', error: 'Anthropic API quota reached (HTTP 429).' };
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const data = (await res.json()) as {
        id?: string;
        model?: string;
        content?: Array<{ text?: string }>;
        usage?: Record<string, number>;
      };
      const norm = normalizeProviderUsage('anthropic_messages', data.usage ?? {});
      const text = (data.content ?? []).map((c) => c.text ?? '').join('');
      return {
        remoteId: data.id || req.clientRequestId,
        executionHost: 'Anthropic API',
        status: 'completed',
        output: text,
        actualModel: data.model ?? req.model,
        usage: { ...norm, model: data.model ?? req.model },
      };
    } catch (err: unknown) {
      if (ac.signal.aborted) {
        return { remoteId: req.clientRequestId, executionHost: this.label, status: 'cancelled', error: 'Cancelled by owner.' };
      }
      return { remoteId: null, executionHost: this.label, status: 'failed', error: 'Provider request failed. Check the provider before retrying.' };
    } finally {
      this.activeAborts.delete(req.clientRequestId);
    }
  }

  public async readStatus(remoteId: string): Promise<ExecutionHandle> {
    return { remoteId, executionHost: this.label, status: 'unknown_remote_state' };
  }

  public async cancel(remoteId: string): Promise<{ requested: boolean; confirmed: boolean; note: string }> {
    const ac = this.activeAborts.get(remoteId);
    if (!ac) return { requested: true, confirmed: false, note: 'No active in-flight HTTP request for this ID.' };
    ac.abort();
    return { requested: true, confirmed: true, note: 'HTTP request aborted locally (remote billing may still settle).' };
  }

  public async fetchQuotas(): Promise<QuotaSnapshot[]> {
    return [];
  }
}
