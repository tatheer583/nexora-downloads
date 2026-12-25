import { COLAB_COMMAND, COLAB_SOURCE } from '../../shared/colabPin';
import React, { useEffect, useState } from 'react';
import { formatUsdExact, type UsageSummaryReport } from '../../shared/accounting';
import {
  ALL_TOOLS,
  type ColabEnvironmentStatus,
  type ConnectionChecks,
  type ConnectorId,
  type EmployeeProfile,
  type QuotaSnapshot,
  type UserModelAuthMode,
  type UserModelProfile,
  type WorkspaceRecord,
} from '../../shared/types';
import { statusPillClass } from './PrimaryViews';

// ==================== 4. EMPLOYEE STUDIO ====================
export const EmployeesView: React.FC<{
  employees: EmployeeProfile[];
  onCreate: (input: Record<string, unknown>) => Promise<void>;
  onCreateFromText: (prompt: string) => Promise<void>;
  onUpdate: (id: string, patch: Partial<EmployeeProfile>, note: string) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onRevoke: (id: string) => Promise<void>;
  onRollback: (id: string, version: number) => Promise<void>;
}> = ({ employees, onCreate, onCreateFromText, onUpdate, onDuplicate, onRevoke, onRollback }) => {
  const [selectedId, setSelectedId] = useState<string>(employees[0]?.id || '');
  const [plainText, setPlainText] = useState('');
  const [newName, setNewName] = useState('');
  const [newRoleLabel, setNewRoleLabel] = useState('Specialist');
  const [newResp, setNewResp] = useState('');
  const [msg, setMsg] = useState('');

  const active = employees.find((e) => e.id === selectedId) || employees[0] || null;

  const toggleTool = async (emp: EmployeeProfile, tool: string) => {
    const nextTools = emp.allowedTools.includes(tool)
      ? emp.allowedTools.filter((t) => t !== tool)
      : [...emp.allowedTools, tool];
    await onUpdate(emp.id, { allowedTools: nextTools }, `Updated tools (${tool})`);
    setMsg(`Updated ${emp.name} (v${emp.version + 1}).`);
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">AI Employee Studio ({employees.length} profiles)</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            New employees start inactive with minimal permissions. A custom role label never grants permissions beyond explicit system role and checked tools.
          </p>
        </div>
      </div>

      {msg && <div className="banner banner-ok">{msg}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}>Create Employee from Plain Language</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              placeholder='e.g. Create an employee called "UAE Booking Scout" to verify Dubai restaurant RFPs'
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
            />
            <button
              className="btn btn-primary"
              disabled={!plainText.trim()}
              onClick={async () => {
                await onCreateFromText(plainText.trim());
                setPlainText('');
                setMsg('Created inactive employee profile from plain-language brief. Review permissions before activating.');
              }}
            >
              Create
            </button>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}>Quick Form Create (Starts Inactive)</h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input" placeholder="Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input className="input" placeholder="Display Role Label" value={newRoleLabel} onChange={(e) => setNewRoleLabel(e.target.value)} />
            <input className="input" placeholder="Responsibilities" value={newResp} onChange={(e) => setNewResp(e.target.value)} />
            <button
              className="btn btn-primary"
              disabled={!newName.trim()}
              onClick={async () => {
                await onCreate({
                  name: newName,
                  roleLabel: newRoleLabel,
                  systemRole: 'member',
                  responsibilities: newResp || 'Scoped assistant',
                  instructions: 'Wait for owner approval before external actions.',
                  allowedTools: ['research.verify_evidence'],
                  active: false,
                });
                setNewName('');
                setNewResp('');
                setMsg('Created new employee (inactive, minimal permissions).');
              }}
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}>Employee Roster</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>System Role</th><th>Tools</th><th>Status</th></tr>
              </thead>
              <tbody>
                {employees.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => setSelectedId(e.id)}
                    style={{ cursor: 'pointer', background: e.id === active?.id ? 'var(--surface-2)' : 'transparent' }}
                  >
                    <td><strong>{e.name}</strong><div className="muted">{e.roleLabel} · v{e.version}</div></td>
                    <td className="mono">{e.systemRole}</td>
                    <td className="mono">{e.allowedTools.length}</td>
                    <td>
                      <span className={`pill ${e.revoked ? 'pill-danger' : e.active ? 'pill-ok' : 'pill-warn'}`}>
                        {e.revoked ? 'revoked' : e.active ? 'active' : 'inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {active && (
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{active.name} (v{active.version})</h3>
                <div className="muted">System Role: <span className="mono">{active.systemRole}</span> · Label: {active.roleLabel}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={active.revoked}
                  onClick={() => void onUpdate(active.id, { active: !active.active }, active.active ? 'Paused by owner' : 'Activated by owner')}
                >
                  {active.active ? 'Pause' : 'Activate'}
                </button>
                <button className="btn btn-sm" onClick={() => void onDuplicate(active.id)}>Duplicate</button>
                {active.version > 1 && (
                  <button className="btn btn-sm" onClick={() => void onRollback(active.id, active.version - 1)}>
                    Rollback to v{active.version - 1}
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => void onRevoke(active.id)}>Revoke Now</button>
              </div>
            </div>

            <p style={{ marginTop: 0 }}><strong>Responsibilities:</strong> {active.responsibilities}</p>
            <p className="muted"><strong>Instructions:</strong> {active.instructions}</p>

            <div style={{ marginTop: 10 }}>
              <strong style={{ fontSize: 12.5 }}>Allowed Tools (checked live before every step):</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {ALL_TOOLS.map((tool) => {
                  const has = active.allowedTools.includes(tool);
                  return (
                    <button
                      key={tool}
                      className={`btn btn-sm ${has ? 'btn-primary' : ''}`}
                      onClick={() => void toggleTool(active, tool)}
                    >
                      {has ? '✓ ' : '+ '}{tool}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 5. USAGE & QUOTAS DASHBOARD ====================
export const UsageView: React.FC<{
  workspace: WorkspaceRecord;
  summary: (UsageSummaryReport & { dailyTrend: Array<{ date: string; tokens: number }>; quotas: QuotaSnapshot[] }) | null;
  range: 'today' | '7d' | '30d' | 'all';
  onChangeRange: (r: 'today' | '7d' | '30d' | 'all') => void;
  onLoadFixture: () => Promise<void>;
  onImportT3Json: (raw: string) => Promise<void>;
  onExportCsv: () => Promise<string>;
}> = ({ workspace, summary, range, onChangeRange, onLoadFixture, onImportT3Json, onExportCsv }) => {
  const [t3Json, setT3Json] = useState('');
  const [msg, setMsg] = useState('');

  const maxTrend = Math.max(1, ...(summary?.dailyTrend.map((d) => d.tokens) ?? [1]));

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">Token Consumption, Costs & Quota Monitor</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Nexora runs (local {workspace.timezone} dates) and Provider totals (UTC account aggregates) are strictly separated and never added together.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['today', '7d', '30d', 'all'] as const).map((r) => (
            <button key={r} className={`btn btn-sm ${range === r ? 'btn-primary' : ''}`} onClick={() => onChangeRange(r)}>
              {r.toUpperCase()}
            </button>
          ))}
          <button className="btn btn-sm" onClick={async () => { await onLoadFixture(); setMsg('Loaded synthetic 8-event accounting acceptance fixture (Model B 2,500 · Model A 1,750 · $0.002575 · T3 9,000 separate · Colab 12 min).'); }}>
            Load Accounting Fixture
          </button>
          <button
            className="btn btn-sm"
            onClick={async () => {
              const csv = await onExportCsv();
              setMsg(`Prepared CSV export (${csv.split('\n').length - 1} rows).`);
            }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {msg && <div className="banner banner-ok">{msg}</div>}

      {summary && (
        <>
          <div className="banner banner-ok">
            <span><strong>Top Usage Answer:</strong> {summary.nexoraRuns.topModelAnswer}</span>
            <span className="pill pill-info">
              Coverage: {summary.nexoraRuns.meteredRequests}/{summary.nexoraRuns.totalRequests} metered · {summary.nexoraRuns.unmeteredRequests} unmetered · {summary.nexoraRuns.unpricedRequests} unpriced
            </span>
          </div>

          <div className="grid-4" style={{ marginBottom: 14 }}>
            <div className="stat-card">
              <div className="muted">Nexora Known Tokens</div>
              <div className="stat-val">{summary.nexoraRuns.knownTokens.toLocaleString('en-US')}</div>
              <div className="muted mono">Attributable runs only</div>
            </div>
            <div className="stat-card">
              <div className="muted">Unmetered Requests</div>
              <div className="stat-val">{summary.nexoraRuns.unmeteredRequests} / {summary.nexoraRuns.totalRequests}</div>
              <div className="muted mono">Missing counts stay null</div>
            </div>
            <div className="stat-card">
              <div className="muted">Provider Totals (Separate)</div>
              <div className="stat-val">
                {summary.providerTotals.bySourceAndModel.reduce((s, x) => s + x.knownTokens, 0).toLocaleString('en-US')}
              </div>
              <div className="muted mono">UTC account-wide aggregates</div>
            </div>
            <div className="stat-card">
              <div className="muted">Colab Hardware Runtime</div>
              <div className="stat-val">{summary.colabRuntime.totalMinutes} min</div>
              <div className="muted mono">Never counted as tokens</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 8 }}>View 1 — Nexora Runs (By Model)</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Model</th><th>Known Tokens</th><th>Requests</th><th>Est. / Actual Cost</th><th>Basis</th></tr>
                  </thead>
                  <tbody>
                    {summary.nexoraRuns.byModel.length === 0 && (
                      <tr><td colSpan={5} className="muted">No Nexora run readings recorded in this window.</td></tr>
                    )}
                    {summary.nexoraRuns.byModel.map((m) => (
                      <tr key={m.model}>
                        <td><strong>{m.model}</strong></td>
                        <td className="mono">{m.knownTokens !== null ? m.knownTokens.toLocaleString('en-US') : 'Unknown'}</td>
                        <td className="mono">{m.requestCount} ({m.unmeteredCount} unmetered)</td>
                        <td className="mono">
                          {m.actualChargeUsd != null
                            ? `${formatUsdExact(m.actualChargeUsd)} (actual)`
                            : m.estimatedCostUsd != null
                              ? `${formatUsdExact(m.estimatedCostUsd)} (est)`
                              : 'Unknown'}
                        </td>
                        <td className="muted mono">{m.basisSummary.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 8 }}>View 2 — Provider Totals (Separate UTC Reports)</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Source</th><th>Model</th><th>UTC Date</th><th>Total Tokens</th></tr>
                  </thead>
                  <tbody>
                    {summary.providerTotals.bySourceAndModel.length === 0 && (
                      <tr><td colSpan={4} className="muted">No provider-wide UTC reports imported yet.</td></tr>
                    )}
                    {summary.providerTotals.bySourceAndModel.map((p, idx) => (
                      <tr key={idx}>
                        <td><strong>{p.source}</strong></td>
                        <td className="mono">{p.model}</td>
                        <td className="mono">{p.utcDate}</td>
                        <td className="mono">{p.knownTokens.toLocaleString('en-US')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 12 }}>
                <label className="muted" style={{ display: 'block', marginBottom: 4 }}>Import T3 UTC Usage JSON Report:</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input mono"
                    placeholder='{"utcDate":"2026-12-24","models":[{"model":"gemini-4-neon","totalTokens":9000}]}'
                    value={t3Json}
                    onChange={(e) => setT3Json(e.target.value)}
                  />
                  <button
                    className="btn btn-sm"
                    disabled={!t3Json.trim()}
                    onClick={async () => {
                      await onImportT3Json(t3Json);
                      setT3Json('');
                      setMsg('Imported T3 UTC aggregate report into Provider Totals.');
                    }}
                  >
                    Import
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 8 }}>Daily Token Trend ({workspace.timezone})</h3>
              {summary.dailyTrend.length === 0 ? (
                <p className="muted">No metered daily points yet.</p>
              ) : (
                <svg viewBox="0 0 420 120" style={{ width: '100%', height: 120 }}>
                  {summary.dailyTrend.map((d, i) => {
                    const barW = Math.min(48, 360 / Math.max(1, summary.dailyTrend.length) - 8);
                    const h = Math.max(6, Math.round((d.tokens / maxTrend) * 82));
                    const x = 16 + i * (barW + 12);
                    return (
                      <g key={d.date}>
                        <rect x={x} y={96 - h} width={barW} height={h} rx={4} fill="var(--accent)" />
                        <text x={x + barW / 2} y={112} textAnchor="middle" fontSize="9" fill="var(--muted)">{d.date.slice(5)}</text>
                        <text x={x + barW / 2} y={90 - h} textAnchor="middle" fontSize="9" fill="var(--text)">{d.tokens}</text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 8 }}>Provider Quota Snapshots (Never Converted to Tokens)</h3>
              {summary.quotas.length === 0 ? (
                <p className="muted">No quota snapshots fetched yet. Click Test on Antigravity in Connections to probe `agy usage --json`.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {summary.quotas.map((q) => (
                    <div key={q.id} className="stat-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{q.provider} · {q.pool}</strong>
                        <span className={`pill ${statusPillClass(q.status)}`}>{q.status}</span>
                      </div>
                      <div className="mono" style={{ marginTop: 4 }}>
                        Remaining: {q.remainingUnits != null ? `${q.remainingUnits}%` : 'Unknown'} · Reset: {q.resetAt || 'Unreported'}
                      </div>
                      <div className="muted mono">As of: {q.asOf.slice(0, 19)} · {q.note}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ==================== 6. CONNECTIONS: DYNAMIC AI MODELS & GOOGLE COLAB HEAVY-TASK HUB ====================
interface ProviderTemplate {
  id: string;
  title: string;
  subtitle: string;
  connector: ConnectorId;
  authMode: UserModelAuthMode;
  defaultLabel: string;
  defaultModel: string;
  suggestedModels: string[];
  defaultBaseUrl: string;
  needsBaseUrl: boolean;
  needsApiKey: boolean;
  supportsCliLogin: boolean;
  docsUrl: string;
}

const PROVIDER_TEMPLATES: ProviderTemplate[] = [
  {
    id: 'claude_code',
    title: 'Claude Code',
    subtitle: 'Native Claude Code CLI',
    connector: 'claude_code',
    authMode: 'cli_login',
    defaultLabel: 'Claude Code',
    defaultModel: 'default',
    suggestedModels: ['default', 'sonnet', 'opus', 'haiku'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: false,
    supportsCliLogin: true,
    docsUrl: 'https://docs.anthropic.com/en/docs/claude-code',
  },
  {
    id: 'codex_cli',
    title: 'OpenAI Codex',
    subtitle: 'Sign in with ChatGPT or API key',
    connector: 'codex_cli',
    authMode: 'cli_login',
    defaultLabel: 'OpenAI Codex',
    defaultModel: 'default',
    suggestedModels: ['default'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: false,
    supportsCliLogin: true,
    docsUrl: 'https://github.com/openai/codex',
  },
  {
    id: 'gemini_api',
    title: 'Google Gemini',
    subtitle: 'Gemini API key',
    connector: 'gemini_api',
    authMode: 'api_key',
    defaultLabel: 'Gemini Flash',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'openai_api',
    title: 'OpenAI API',
    subtitle: 'GPT & o-series API key',
    connector: 'openai_api',
    authMode: 'api_key',
    defaultLabel: 'OpenAI GPT',
    defaultModel: 'gpt-4.1-mini',
    suggestedModels: ['gpt-4.1-mini', 'gpt-4.1', 'o4-mini'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'anthropic_api',
    title: 'Anthropic API',
    subtitle: 'Direct Claude API key',
    connector: 'anthropic_api',
    authMode: 'api_key',
    defaultLabel: 'Claude API',
    defaultModel: 'claude-3-5-haiku-latest',
    suggestedModels: ['claude-3-5-haiku-latest', 'claude-sonnet-4-5'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://console.anthropic.com/',
  },
  {
    id: 'openrouter',
    title: 'OpenRouter',
    subtitle: 'Access depends on provider and model',
    connector: 'openai_compatible',
    authMode: 'api_key',
    defaultLabel: 'OpenRouter',
    defaultModel: 'deepseek/deepseek-r1',
    suggestedModels: ['deepseek/deepseek-r1', 'anthropic/claude-sonnet-4', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct'],
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    needsBaseUrl: true,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'groq',
    title: 'Groq',
    subtitle: 'Ultra-fast Llama / Qwen',
    connector: 'openai_compatible',
    authMode: 'api_key',
    defaultLabel: 'Groq Fast',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'qwen-qwq-32b'],
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    needsBaseUrl: true,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'deepseek',
    title: 'DeepSeek',
    subtitle: 'DeepSeek Chat & Reasoner',
    connector: 'openai_compatible',
    authMode: 'api_key',
    defaultLabel: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    needsBaseUrl: true,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://platform.deepseek.com/',
  },
  {
    id: 'local_ollama',
    title: 'Local Ollama',
    subtitle: 'Free local models (no key)',
    connector: 'local_ollama',
    authMode: 'local',
    defaultLabel: 'Local Ollama',
    defaultModel: 'qwen2.5:7b',
    suggestedModels: ['qwen2.5:7b', 'llama3.2:latest', 'deepseek-r1:8b'],
    defaultBaseUrl: 'http://127.0.0.1:11434',
    needsBaseUrl: true,
    needsApiKey: false,
    supportsCliLogin: false,
    docsUrl: 'https://ollama.com/download',
  },
  {
    id: 't3',
    title: 'T3 Code MCP',
    subtitle: 'Outside-agent MCP host',
    connector: 't3',
    authMode: 'mcp',
    defaultLabel: 'T3 Code',
    defaultModel: 'gemini-4-neon',
    suggestedModels: ['gemini-4-neon', 'claude-sonnet-4-5'],
    defaultBaseUrl: 'http://127.0.0.1:3773/mcp',
    needsBaseUrl: true,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://t3.codes/',
  },
  {
    id: 'antigravity',
    title: 'Antigravity',
    subtitle: 'Local agy ACP CLI',
    connector: 'antigravity',
    authMode: 'cli_login',
    defaultLabel: 'Antigravity',
    defaultModel: 'gemini-4-neon',
    suggestedModels: ['gemini-4-neon'],
    defaultBaseUrl: '',
    needsBaseUrl: false,
    needsApiKey: false,
    supportsCliLogin: false,
    docsUrl: 'https://antigravity.google/docs/cli/acp/',
  },
  {
    id: 'custom_openai',
    title: 'Custom Endpoint',
    subtitle: 'Any OpenAI-compatible URL',
    connector: 'openai_compatible',
    authMode: 'api_key',
    defaultLabel: 'Custom AI',
    defaultModel: 'my-model',
    suggestedModels: [],
    defaultBaseUrl: 'https://',
    needsBaseUrl: true,
    needsApiKey: true,
    supportsCliLogin: false,
    docsUrl: 'https://openrouter.ai/docs',
  },
];

export const ConnectionsView: React.FC<{
  workspace: WorkspaceRecord;
  connections: Record<ConnectorId, ConnectionChecks>;
  userModels: UserModelProfile[];
  colabEnv: ColabEnvironmentStatus | null;
  colabJobs: Array<{ jobId: string; title: string; status: string; runtimePreference: string; createdAt: string; importedAt: string | null }>;
  osEncryptionAvailable: boolean;
  initialTab?: 'models' | 'colab';
  initialColabObjective?: string;
  onRefresh: () => Promise<void>;
  onSaveModel: (input: {
    id?: string;
    label: string;
    connector: ConnectorId;
    modelId: string;
    baseUrl?: string;
    authMode?: UserModelAuthMode;
    apiKey?: string;
    enabled?: boolean;
    isDefault?: boolean;
    notes?: string;
  }) => Promise<void>;
  onToggleModel: (id: string, enabled: boolean) => Promise<void>;
  onRemoveModel: (id: string) => Promise<void>;
  onTestModel: (id: string) => Promise<ConnectionChecks>;
  onSignInCli: (connector: ConnectorId) => Promise<{ launched: boolean; commandLine: string; message: string }>;
  onSignOutCli: (connector: ConnectorId) => Promise<{ ok: boolean; message: string }>;
  onUpdateWorkspace: (patch: Partial<WorkspaceRecord>) => Promise<void>;
  onConnectColabMcp: (customCmd?: string) => Promise<ColabEnvironmentStatus>;
  onDisconnectColabMcp: () => Promise<ColabEnvironmentStatus>;
  onCopyColabMcpConfig: () => Promise<void>;
  onCallColabTool?: (toolName: string, args: Record<string, unknown>) => Promise<unknown>;
  onSaveConnection: (connector: ConnectorId, cfg: Record<string, string>) => Promise<void>;
  onTestConnection: (connector: ConnectorId) => Promise<void>;
  onDisconnect: (connector: ConnectorId) => Promise<void>;
  onExportColabJob: (title: string, objective: string, runtime: 'cpu' | 't4' | 'l4') => Promise<string>;
  onImportColabResult: (rawJson: string) => Promise<{ accepted: boolean; reason: string }>;
  onOpenExternal: (url: string) => void;
}> = ({
  workspace,
  connections,
  userModels,
  colabEnv,
  colabJobs,
  osEncryptionAvailable,
  initialTab = 'models',
  initialColabObjective = '',
  onRefresh,
  onSaveModel,
  onToggleModel,
  onRemoveModel,
  onTestModel,
  onSignInCli,
  onSignOutCli,
  onUpdateWorkspace,
  onConnectColabMcp,
  onDisconnectColabMcp,
  onCopyColabMcpConfig,
  onCallColabTool,
  onExportColabJob,
  onImportColabResult,
  onOpenExternal,
}) => {
  const [activeTab, setActiveTab] = useState<'models' | 'colab'>(initialTab);
  const [editing, setEditing] = useState<{id:string; value:string} | null>(null);
  const [selectedTplId, setSelectedTplId] = useState<string>('local_ollama');
  const tpl = PROVIDER_TEMPLATES.find((t) => t.id === selectedTplId) || PROVIDER_TEMPLATES[0];
  const isSelectedHeld = tpl.connector !== 'local_ollama';
  const colabMcpHeld = Boolean(colabEnv?.lastError && /HOLD/i.test(colabEnv.lastError));

  const [label, setLabel] = useState(tpl.defaultLabel);
  const [modelId, setModelId] = useState(tpl.defaultModel);
  const [baseUrl, setBaseUrl] = useState(tpl.defaultBaseUrl);
  const [apiKey, setApiKey] = useState('');
  const [makeDefault, setMakeDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  // OAuth completes in another window. Recheck on return without polling.
  useEffect(() => {
    const refresh = () => { void onRefresh().catch(() => setFeedback('Could not refresh sign-in. Try Refresh Status.')); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [onRefresh]);

  // Google Colab Heavy-Task Hub state
  const [colabEmail, setColabEmail] = useState(workspace.colabAccountEmail || '');
  const [colabDefaultRuntime, setColabDefaultRuntime] = useState<'cpu' | 't4' | 'l4'>(workspace.colabDefaultRuntime || 'cpu');
  const [colabMcpCmd, setColabMcpCmd] = useState(['', 'colab-mcp', 'uvx ' + COLAB_SOURCE].includes(workspace.colabMcpCommand || '') ? COLAB_COMMAND : workspace.colabMcpCommand!);
  const [colabTitle, setColabTitle] = useState('Heavy GPU / Research Batch');
  const [colabObj, setColabObj] = useState(
    initialColabObjective || 'Run scoped heavy ML inference or data processing on Google Colab without private credentials.',
  );
  const [colabRuntime, setColabRuntime] = useState<'cpu' | 't4' | 'l4'>(workspace.colabDefaultRuntime || 't4');
  const [colabResultText, setColabResultText] = useState('');
  const [selectedColabTool, setSelectedColabTool] = useState('');
  const [colabToolArgs, setColabToolArgs] = useState('{}');
  const [colabToolOutput, setColabToolOutput] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialColabObjective) setColabObj(initialColabObjective);
  }, [initialColabObjective]);

  const pickTemplate = (next: ProviderTemplate) => {
    setSelectedTplId(next.id);
    setLabel(next.defaultLabel);
    setModelId(next.defaultModel);
    setBaseUrl(next.defaultBaseUrl);
    setApiKey('');
  };

  const handleAddModel = async () => {
    if (!modelId.trim()) return;
    setBusy(true);
    setFeedback('');
    try {
      await onSaveModel({
        label: label.trim() || tpl.defaultLabel,
        connector: tpl.connector,
        modelId: modelId.trim(),
        baseUrl: tpl.needsBaseUrl ? baseUrl.trim() : '',
        authMode: tpl.authMode,
        apiKey: apiKey.trim() || undefined,
        enabled: true,
        isDefault: makeDefault,
      });
      setApiKey('');
      setFeedback(`Added "${label.trim() || tpl.defaultLabel}" (${modelId.trim()}). It is now available in Chat.`);
    } catch (err) {
      setFeedback(`Could not save model: ${String((err as Error).message || err)}`);
    } finally {
      setBusy(false);
    }
  };

  const liveCliCheck = connections[tpl.connector];

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">AI Models & Google Colab</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            {osEncryptionAvailable ? 'OS-protected key storage available.' : 'Session only. Keys expire when the app closes.'} Removing a profile does not sign out or revoke provider access.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${activeTab === 'models' ? 'btn-primary' : ''}`}
            onClick={() => setActiveTab('models')}
          >
            AI Models ({userModels.length})
          </button>
          <button
            className={`btn btn-sm ${activeTab === 'colab' ? 'btn-primary' : ''}`}
            onClick={() => setActiveTab('colab')}
          >
            ☁ Google Colab {colabEnv?.mcpConnected ? '● Live' : '(Heavy Tasks)'}
          </button>
          <button className="btn btn-sm" onClick={() => void onRefresh()}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {feedback && <div className="banner banner-ok"><span>{feedback}</span><button className="btn btn-sm" onClick={() => setFeedback('')}>Dismiss</button></div>}

      {activeTab === 'models' && (
        <>
          {/* Section 1: Add Any AI Provider / Model Freely */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Add Provider or Model</h3>
                <div className="muted">Testing contacts the provider. A task can send your prompt, workspace context and recent messages. Check access and billing first.</div>
              </div>
              <button className="btn btn-sm" onClick={() => onOpenExternal(tpl.docsUrl)}>
                Official Setup ↗
              </button>
            </div>

            <div className="preset-row">
              {PROVIDER_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`preset-chip ${selectedTplId === t.id ? 'active' : ''}`}
                  onClick={() => pickTemplate(t)}
                >
                  {t.title}{t.connector !== 'local_ollama' ? ' (HOLD)' : ''}
                </button>
              ))}
            </div>

            {isSelectedHeld && (
              <div className="banner banner-warn" style={{ marginBottom: 14 }}>
                <span><strong>On HOLD in Community Preview:</strong> {tpl.title} execution and sign-in are disabled fail-closed in this build pending provider compliance review. Choose <strong>Local Ollama</strong> for loopback inference or <strong>Offline Mode</strong>.</span>
              </div>
            )}

            {tpl.supportsCliLogin && (
              <div className="banner" style={{ marginBottom: 14 }}>
                <div>
                  <strong>{tpl.title} CLI Status:</strong>{' '}
                  <span className={`pill ${statusPillClass(liveCliCheck?.status || 'missing')}`} style={{ marginInlineStart: 6 }}>
                    {liveCliCheck?.ready ? 'Signed In & Ready' : liveCliCheck?.installed ? 'Installed · Sign-In Needed' : 'Not Installed'}
                  </span>
                  <div className="muted" style={{ marginTop: 4 }}>{liveCliCheck?.detail}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={async () => {
                      const res = await onSignInCli(tpl.connector);
                      setFeedback(res.message);
                    }}
                  >
                    Open CLI sign-in
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      const res = await onSignOutCli(tpl.connector);
                      setFeedback(res.message);
                      await onRefresh();
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}

            <div className="grid-2">
              <div className="field">
                <label>Display Name</label>
                <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Claude Code (Work)" />
              </div>
              <div className="field">
                <label>Model ID (choose preset or type any model)</label>
                <input className="input mono" value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="e.g. claude-sonnet-4-5" />
              </div>
            </div>

            {tpl.suggestedModels.length > 0 && (
              <div className="tag-strip">
                {tpl.suggestedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="tag-chip"
                    style={{ cursor: 'pointer', color: modelId === m ? 'var(--text)' : undefined, borderColor: modelId === m ? 'var(--accent)' : undefined }}
                    onClick={() => setModelId(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            {(tpl.needsBaseUrl || tpl.needsApiKey) && (
              <div className="grid-2">
                {tpl.needsBaseUrl && (
                  <div className="field">
                    <label>Base URL (HTTPS or localhost)</label>
                    <input className="input mono" value={baseUrl} onChange={(e) => { setApiKey(''); setBaseUrl(e.target.value); }} placeholder="https://openrouter.ai/api/v1" />
                  </div>
                )}
                {tpl.needsApiKey && (
                  <div className="field">
                    <label>API key ({osEncryptionAvailable ? 'OS protection available' : 'session only'})</label>
                    <input className="input" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Key for this endpoint only" />
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} />
                <span>Set as default model in Chat</span>
              </label>
              <button className="btn btn-primary" disabled={busy || !modelId.trim()} onClick={() => void handleAddModel()}>
                + Add Model to Workspace
              </button>
            </div>
          </div>

          {/* Section 2: User's Added Models (Enable / Test / Sign In / Remove Freely) */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Your Added Models ({userModels.length})</h3>
              <span className="muted">Toggle on/off or remove anytime — removing wipes its stored key.</span>
            </div>

            {userModels.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No models added yet. Pick any provider above (Claude Code, OpenAI Codex, Gemini, OpenRouter, Ollama, or custom) and click <strong>+ Add Model</strong>.
              </p>
            ) : (
              <div className="grid-2">
                {userModels.map((m) => {
                  const connState = connections[m.connector];
                  const isCli = m.connector === 'claude_code' || m.connector === 'codex_cli';
                  return (
                    <div key={m.id} className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <strong>{m.label}</strong>
                          <div className="muted mono">{m.modelId} · {m.connector}</div>
                          {editing?.id === m.id ? <form onSubmit={async e=>{
                            e.preventDefault();
                            if (!editing.value.trim() || busy) return;
                            setBusy(true);
                            try {
                              await onSaveModel({...m, modelId:editing.value.trim()});
                              setEditing(null);
                              setFeedback('Saved model for '+m.label);
                            } catch (error) { setFeedback(String(error)); }
                            finally { setBusy(false); }
                          }}>
                            <input aria-label="Model ID" className="input mono" value={editing.value} onChange={e=>setEditing({id:m.id,value:e.target.value})}/>
                            {isCli && <button type="button" className="btn btn-sm" onClick={()=>setEditing({id:m.id,value:'default'})}>Account default</button>}
                            <button className="btn btn-primary btn-sm" disabled={busy || !editing.value.trim()}>Save</button>
                            <button type="button" className="btn btn-sm" onClick={()=>setEditing(null)}>Cancel</button>
                          </form> : <button className="btn btn-sm" onClick={()=>setEditing({id:m.id,value:m.modelId})}>Change model</button>}
                          {m.baseUrl && <div className="muted mono">{m.baseUrl}</div>}
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {m.isDefault && <span className="pill pill-info">Default</span>}
                          <span className={`pill ${m.enabled ? 'pill-ok' : 'pill-warn'}`}>
                            {m.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                      </div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {m.connector !== 'local_ollama'
                          ? 'On HOLD (execution disabled in Community Preview)'
                          : 'Local Ollama loopback runtime (verify OLLAMA_NO_CLOUD=1)'}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                        {isCli && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              const res = await onSignInCli(m.connector);
                              setFeedback(res.message);
                            }}
                          >
                            Sign In
                          </button>
                        )}
                        <button
                          className="btn btn-sm"
                          onClick={async () => {
                            const res = await onTestModel(m.id);
                            setFeedback(`${m.label}: ${res.status} — ${res.detail}`);
                          }}
                        >
                          Test
                        </button>
                        <button
                          className="btn btn-sm"
                          onClick={() => void onToggleModel(m.id, !m.enabled)}
                        >
                          {m.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            try {
                              await onRemoveModel(m.id);
                              setFeedback('Local profile removed. Provider login and remote keys are unchanged.');
                            } catch {
                              setFeedback('Could not confirm removal. Refresh profiles and review credential ownership.');
                            }
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'colab' && (
        <>
          {/* Guided 3-Step Google Colab Setup for Heavy Tasks */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Google Colab Setup for Heavy GPU / ML / Data Tasks</h3>
                <div className="muted">Connect live via official <span className="mono">googlecolab/colab-mcp</span> or exchange job JSON.</div>
              </div>
              <span className={`pill ${colabEnv?.mcpConnected ? 'pill-ok' : 'pill-info'}`}>
                {colabEnv?.mcpConnected ? `MCP Connected (${colabEnv.discoveredTools.length} tools)` : 'Job JSON available'}
              </span>
            </div>

            <div className="grid-3" style={{ marginBottom: 14 }}>
              {/* Step 1: Prerequisites */}
              <div className="stat-card">
                <div className="muted">Step 1 · Local Prerequisites</div>
                <strong style={{ display: 'block', margin: '4px 0 8px' }}>Tools for Live MCP</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="mono">uvx (uv)</span>
                    <span className={`pill ${colabEnv?.prerequisites.uvx.ok ? 'pill-ok' : 'pill-warn'}`}>
                      {colabEnv?.prerequisites.uvx.ok ? 'Ready' : colabMcpHeld ? 'On HOLD' : 'Install: pip install uv'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="mono">Python</span>
                    <span className={`pill ${colabEnv?.prerequisites.python.ok ? 'pill-ok' : 'pill-warn'}`}>
                      {colabEnv?.prerequisites.python.ok ? 'Ready' : colabMcpHeld ? 'On HOLD' : 'Missing'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="mono">Git</span>
                    <span className={`pill ${colabEnv?.prerequisites.git.ok ? 'pill-ok' : 'pill-warn'}`}>
                      {colabEnv?.prerequisites.git.ok ? 'Ready' : colabMcpHeld ? 'On HOLD' : 'Missing'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 2: Google Colab Account & Default Runtime */}
              <div className="stat-card">
                <div className="muted">Step 2 · Google Account</div>
                <strong style={{ display: 'block', margin: '4px 0 8px' }}>Sign In & Default Runtime</strong>
                <div className="field" style={{ marginBottom: 8 }}>
                  <input
                    className="input"
                    style={{ padding: '6px 9px', fontSize: 12.5 }}
                    value={colabEmail}
                    onChange={(e) => setColabEmail(e.target.value)}
                    placeholder="Google account email (optional label)"
                  />
                </div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <select
                    className="select"
                    style={{ padding: '6px 8px', fontSize: 12.5 }}
                    value={colabDefaultRuntime}
                    onChange={(e) => {
                      const rt = e.target.value as 'cpu' | 't4' | 'l4';
                      setColabDefaultRuntime(rt);
                      setColabRuntime(rt);
                    }}
                  >
                    <option value="cpu">CPU (Default)</option>
                    <option value="t4">Tesla T4 GPU</option>
                    <option value="l4">NVIDIA L4 GPU</option>
                  </select>
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      await onUpdateWorkspace({
                        colabAccountEmail: colabEmail.trim(),
                        colabDefaultRuntime,
                        colabMcpCommand: colabMcpCmd.trim(),
                      });
                      setFeedback('Saved Google Colab account & runtime preferences.');
                    }}
                  >
                    Save
                  </button>
                </div>
                <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => onOpenExternal('https://colab.research.google.com/')}>
                  Open Google Colab & Sign In ↗
                </button>
              </div>

              {/* Step 3: Live MCP Connection */}
              <div className="stat-card">
                <div className="muted">Step 3 · Live MCP Bridge (uvx, Python 3.13+)</div>
                <strong style={{ display: 'block', margin: '4px 0 8px' }}>googlecolab/colab-mcp</strong>
                <div className="field" style={{ marginBottom: 6 }}>
                  <input
                    className="input mono"
                    style={{ padding: '6px 9px', fontSize: 11.5 }}
                    value={colabMcpCmd}
                    aria-label="Colab bridge command" readOnly
                  />
                </div>
                <div className="tag-strip" style={{ marginBottom: 8 }}>
                  <button
                    type="button"
                    className="tag-chip"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setColabMcpCmd(COLAB_COMMAND)}
                  >
                    Use pinned uvx preset
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!colabEnv?.mcpConnected ? (
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const env = await onConnectColabMcp(colabMcpCmd.trim());
                          setFeedback(
                            env.mcpConnected
                              ? `Connected live Colab MCP (${env.discoveredTools.length} tool(s)).`
                              : env.lastError || 'Colab MCP did not connect — open a Colab tab in your browser or export job JSON below.',
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {busy ? 'Connecting...' : 'Connect Colab MCP'}
                    </button>
                  ) : (
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={async () => {
                        await onDisconnectColabMcp();
                        setFeedback('Disconnected Colab MCP bridge.');
                      }}
                    >
                      Disconnect MCP
                    </button>
                  )}
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      await onCopyColabMcpConfig();
                      setFeedback('Copied official colab-mcp JSON config to clipboard.');
                    }}
                  >
                    Copy mcp.json
                  </button>
                </div>
              </div>
            </div>

            {colabEnv?.lastError && (
              <div className="banner banner-warn">
                <span><strong>MCP Note:</strong> {colabEnv.lastError}</span>
              </div>
            )}

            {colabEnv && colabEnv.discoveredTools.length > 0 && (
              <div style={{ marginTop: 10, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <div className="muted" style={{ marginBottom: 6 }}>Live Discovered Colab MCP Tools — select and run directly:</div>
                <div className="tag-strip">
                  {colabEnv.discoveredTools.map((t) => (
                    <button
                      key={t.name}
                      type="button"
                      className="tag-chip mono"
                      style={{
                        cursor: 'pointer',
                        borderColor: (selectedColabTool || colabEnv.discoveredTools[0]?.name) === t.name ? 'var(--accent)' : undefined,
                        color: (selectedColabTool || colabEnv.discoveredTools[0]?.name) === t.name ? 'var(--text)' : undefined,
                      }}
                      onClick={() => setSelectedColabTool(t.name)}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
                {onCallColabTool && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      className="input mono"
                      style={{ flex: 1, minWidth: 240 }}
                      value={colabToolArgs}
                      onChange={(e) => setColabToolArgs(e.target.value)}
                      placeholder='{"code": "print(1 + 1)"}'
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy}
                      onClick={async () => {
                        const toolName = selectedColabTool || colabEnv.discoveredTools[0]?.name;
                        if (!toolName) return;
                        setBusy(true);
                        setColabToolOutput('');
                        try {
                          const parsed = JSON.parse(colabToolArgs || '{}') as Record<string, unknown>;
                          const out = await onCallColabTool(toolName, parsed);
                          setColabToolOutput(JSON.stringify(out, null, 2));
                        } catch (err) {
                          setColabToolOutput(`Error: ${String((err as Error).message || err)}`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      ▶ Run Colab Tool
                    </button>
                  </div>
                )}
                {colabToolOutput && (
                  <pre className="mono" style={{ marginTop: 8, padding: 10, borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)', maxHeight: 180, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
                    {colabToolOutput}
                  </pre>
                )}
              </div>
            )}
          </div>

          {/* Data-only exchange */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Export a Colab job</h3>
                <div className="muted">A separate runner is required. Review the title, objective and workspace ID before sharing. Never include secrets.</div>
              </div>
              <button className="btn btn-sm" onClick={() => onOpenExternal('https://github.com/googlecolab/colab-mcp')}>
                Colab MCP Docs ↗
              </button>
            </div>
            <div className="grid-2">
              <div>
                <div className="field">
                  <label>Heavy Task Title</label>
                  <input className="input" value={colabTitle} onChange={(e) => setColabTitle(e.target.value)} />
                </div>
                <div className="field">
                  <label>Task objective (included as written)</label>
                  <textarea className="textarea" value={colabObj} onChange={(e) => setColabObj(e.target.value)} />
                </div>
                <div className="field">
                  <label>Colab Hardware Runtime</label>
                  <select className="select" value={colabRuntime} onChange={(e) => setColabRuntime(e.target.value as 'cpu' | 't4' | 'l4')}>
                    <option value="cpu">CPU Runtime (Research / Python / Data)</option>
                    <option value="t4">Tesla T4 GPU (Open-Weight AI / ML)</option>
                    <option value="l4">NVIDIA L4 GPU (Heavy Model Runs)</option>
                  </select>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      setFeedback(await onExportColabJob(colabTitle, colabObj, colabRuntime));
                    } catch {
                      setFeedback('Export could not be confirmed. Check the destination and use a new JSON filename.');
                    }
                  }}
                >
                  Save new job JSON
                </button>
              </div>

              <div>
                <div className="field">
                  <label>Import Validated Result JSON from Colab</label>
                  <textarea
                    className="textarea mono"
                    style={{ minHeight: 155 }}
                    placeholder='Paste nexora-colab-result-<jobId>.json here...'
                    value={colabResultText}
                    onChange={(e) => setColabResultText(e.target.value)}
                  />
                </div>
                <button
                  className="btn btn-primary"
                  disabled={!colabResultText.trim()}
                  onClick={async () => {
                    const res = await onImportColabResult(colabResultText);
                    setFeedback(`${res.accepted ? 'ACCEPTED' : 'REJECTED'}: ${res.reason}`);
                    if (res.accepted) setColabResultText('');
                  }}
                >
                  Validate & Import Result
                </button>
                {colabJobs.length > 0 && (
                  <div className="muted mono" style={{ marginTop: 10 }}>
                    Recent jobs: {colabJobs.slice(0, 4).map((j) => `${j.jobId} (${j.status})`).join(' · ')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
