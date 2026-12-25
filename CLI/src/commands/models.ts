import {
  validateCustomProviderUrl,
  validateLocalEndpoint,
  validateT3Endpoint,
  type ConnectorId,
  type DesktopDatabase,
  type SecretStore,
  type UserModelAuthMode,
} from '../../../Desktop/src/main/core-exports';

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

const VALID_CONNECTORS = new Set<ConnectorId>([
  'claude_code',
  'codex_cli',
  'gemini_api',
  'openai_api',
  'anthropic_api',
  'openai_compatible',
  'local_ollama',
  't3',
  'antigravity',
]);

export function handleModelsList(db: DesktopDatabase, secrets: SecretStore, workspaceId: string, asJson: boolean): CliResult {
  const models = db.listUserModels(workspaceId).map((m) => ({
    ...m,
    hasSecret: m.secretKeyName ? secrets.hasSecret(workspaceId, m.secretKeyName) : false,
  }));
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(models, null, 2) + '\n', stderr: '' };
  }
  if (models.length === 0) {
    return {
      code: 0,
      stdout: 'No AI models added yet. Add a local Ollama model with: nexora models add --connector local_ollama --model qwen2.5:7b --base-url http://127.0.0.1:11434 --label "Local Ollama" --default\n',
      stderr: '',
    };
  }
  const lines = [`User AI Models (${models.length}):`];
  for (const m of models) {
    const status = m.enabled ? 'enabled ' : 'disabled';
    const def = m.isDefault ? ' [default]' : '';
    lines.push(`  [${status}] ${m.id}  ${m.label} (${m.connector} / ${m.modelId})${def}`);
  }
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}

export function handleModelsAdd(
  db: DesktopDatabase,
  secrets: SecretStore,
  workspaceId: string,
  opts: {
    label?: string;
    connector?: string;
    modelId?: string;
    baseUrl?: string;
    isDefault?: boolean;
  },
  asJson: boolean,
): CliResult {
  const connector = (opts.connector || '').trim() as ConnectorId;
  if (!VALID_CONNECTORS.has(connector)) {
    return {
      code: 1,
      stdout: '',
      stderr: `Invalid --connector "${opts.connector || ''}". Choose one of: ${Array.from(VALID_CONNECTORS).join(', ')}\n`,
    };
  }
  const modelId = (opts.modelId || '').trim();
  if (!modelId) {
    return { code: 1, stdout: '', stderr: 'Missing required --model <model-id>.\n' };
  }
  const baseUrl = (opts.baseUrl || '').trim();
  if (baseUrl && !['openai_compatible', 'local_ollama', 't3'].includes(connector)) {
    throw new Error('Use the default endpoint for this provider.');
  }
  if (connector === 'local_ollama' && baseUrl) validateLocalEndpoint(baseUrl);
  if (connector === 't3' && baseUrl) validateT3Endpoint(baseUrl);
  if (connector === 'openai_compatible') {
    validateCustomProviderUrl(baseUrl);
  }
  const authMode: UserModelAuthMode =
    connector === 'claude_code' || connector === 'codex_cli' || connector === 'antigravity'
      ? 'cli_login'
      : connector === 'local_ollama'
        ? 'local'
        : connector === 't3'
          ? 'mcp'
          : 'api_key';

  const saved = db.upsertUserModel(workspaceId, {
    label: (opts.label || `${connector} (${modelId})`).trim(),
    connector,
    modelId,
    baseUrl,
    authMode,
    enabled: true,
    isDefault: Boolean(opts.isDefault),
  });
  if (saved.isDefault) {
    db.updateWorkspace(workspaceId, {
      defaultConnector: saved.connector,
      defaultModel: saved.modelId,
    });
  }
  const out = { ...saved, hasSecret: Boolean(saved.secretKeyName && secrets.hasSecret(workspaceId, saved.secretKeyName)) };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n', stderr: '' };
  }
  return { code: 0, stdout: `Added model ${out.id}: ${out.label} (${out.connector} / ${out.modelId})\n`, stderr: '' };
}

export function handleModelsToggle(
  db: DesktopDatabase,
  workspaceId: string,
  target: string,
  enabled: boolean,
  asJson: boolean,
): CliResult {
  const match = db.listUserModels(workspaceId).find(
    (m) => m.id === target || m.label.toLowerCase() === target.toLowerCase(),
  );
  if (!match) {
    return { code: 1, stdout: '', stderr: `Model not found: ${target}\n` };
  }
  const updated = db.upsertUserModel(workspaceId, { ...match, enabled });
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(updated, null, 2) + '\n', stderr: '' };
  }
  return { code: 0, stdout: `${enabled ? 'Enabled' : 'Disabled'} model ${updated.label} (${updated.id}).\n`, stderr: '' };
}

export function handleModelsRemove(
  db: DesktopDatabase,
  secrets: SecretStore,
  workspaceId: string,
  target: string,
  asJson: boolean,
): CliResult {
  const match = db.listUserModels(workspaceId).find(
    (m) => m.id === target || m.label.toLowerCase() === target.toLowerCase(),
  );
  if (!match) {
    return { code: 1, stdout: '', stderr: `Model not found: ${target}\n` };
  }
  const removed = secrets.removeModelProfile(workspaceId, match.id);
  if (!removed) return { code: 1, stdout: '', stderr: 'Profile already removed.\n' };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify({ removed, providerRevoked: false, signedOut: false, id: match.id, label: match.label }, null, 2) + '\n', stderr: '' };
  }
  return { code: 0, stdout: `Removed model ${match.label} (${match.id}) locally. Provider login and remote keys are unchanged.\n`, stderr: '' };
}
