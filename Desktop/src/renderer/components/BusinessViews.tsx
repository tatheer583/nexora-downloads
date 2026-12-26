import React, { useState } from 'react';
import type {
  ActivityLogEntry,
  FinanceEntry,
  KnowledgeDocument,
  LanguageCode,
  OpportunityRecord,
  ProjectRecord,
  WorkspaceRecord,
} from '../../shared/types';
import { statusPillClass } from './PrimaryViews';

// ==================== 7. OPPORTUNITIES / SALES VIEW ====================
export const SalesView: React.FC<{
  opportunities: OpportunityRecord[];
  onConfirmWin: (oppId: string) => Promise<void>;
  onExportCrm: () => Promise<string>;
  onOpenExternal: (url: string) => void;
}> = ({ opportunities, onConfirmWin, onExportCrm, onOpenExternal }) => {
  const [tab, setTab] = useState<'posted' | 'prospect' | 'inbound' | 'closed'>('posted');
  const [crmJsonPreview, setCrmJsonPreview] = useState('');

  const filtered = opportunities.filter((o) => {
    if (tab === 'closed') return o.status === 'closed_rejected' || o.status === 'suppressed';
    return o.kind === tab && o.status !== 'closed_rejected' && o.status !== 'suppressed';
  });

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">Sales Pipeline — Posted Projects vs Speculative Prospects</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Real posted opportunities and speculative business prospects are kept strictly separate. Local previews omit demo records, evidence and drafts.
          </p>
        </div>
        <button
          className="btn btn-sm"
          onClick={async () => {
            const out = await onExportCrm();
            setCrmJsonPreview(out);
          }}
        >
          Preview summary
        </button>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        <button className={`btn btn-sm ${tab === 'posted' ? 'btn-primary' : ''}`} onClick={() => setTab('posted')}>
          Posted Projects ({opportunities.filter((o) => o.kind === 'posted' && o.status !== 'closed_rejected').length})
        </button>
        <button className={`btn btn-sm ${tab === 'prospect' ? 'btn-primary' : ''}`} onClick={() => setTab('prospect')}>
          Speculative Prospects ({opportunities.filter((o) => o.kind === 'prospect' && o.status !== 'closed_rejected').length})
        </button>
        <button className={`btn btn-sm ${tab === 'inbound' ? 'btn-primary' : ''}`} onClick={() => setTab('inbound')}>
          Inbound ({opportunities.filter((o) => o.kind === 'inbound').length})
        </button>
        <button className={`btn btn-sm ${tab === 'closed' ? 'btn-primary' : ''}`} onClick={() => setTab('closed')}>
          Closed / Rejected ({opportunities.filter((o) => o.status === 'closed_rejected' || o.status === 'suppressed').length})
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Opportunity</th><th>Market</th><th>Eligibility (PK Remote)</th><th>Budget</th><th>Deadline</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="muted">No items in this category yet.</td></tr>
              )}
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.title}</strong> {o.isDemoFixture && <span className="pill pill-warn">Fixture</span>}
                    <div className="muted">{o.buyer} · <a href="#" style={{ color: 'var(--accent)' }} onClick={(e) => { e.preventDefault(); onOpenExternal(o.sourceUrl); }}>{o.sourceUrl}</a></div>
                    <div className="muted" style={{ marginTop: 3 }}>{o.evidence}</div>
                  </td>
                  <td>{o.country}</td>
                  <td><span className={`pill ${o.eligibility === 'confirmed' ? 'pill-ok' : 'pill-warn'}`}>{o.eligibility}</span></td>
                  <td className="mono">{o.budgetText || 'Unstated'}</td>
                  <td className="mono">{o.deadline ? o.deadline.slice(0, 10) : '—'}</td>
                  <td><span className={`pill ${statusPillClass(o.status)}`}>{o.status}</span></td>
                  <td>
                    {o.kind === 'posted' && o.status === 'open' && (
                      <button className="btn btn-primary btn-sm" onClick={() => void onConfirmWin(o.id)}>Confirm Win → Project</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {crmJsonPreview && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Local opportunity summary</h3>
            <button className="btn btn-sm" onClick={() => setCrmJsonPreview('')}>Close</button>
          </div>
          <pre className="mono" style={{ maxHeight: 220, overflow: 'auto' }}>{crmJsonPreview}</pre>
        </div>
      )}
    </div>
  );
};

// ==================== 8. PROJECTS VIEW ====================
export const ProjectsView: React.FC<{ projects: ProjectRecord[] }> = ({ projects }) => (
  <div>
    <h2 className="card-title" style={{ marginBottom: 10 }}>Delivery Projects (Founder-Confirmed Wins Only)</h2>
    {projects.length === 0 ? (
      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          No active client projects yet. Only an opportunity explicitly confirmed as Won by the owner in Opportunities creates a linked delivery workspace.
        </p>
      </div>
    ) : (
      projects.map((p) => (
        <div key={p.id} className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{p.name}</h3>
              <div className="muted">Client: {p.client} · Invoice Draft: <span className="mono">{p.invoiceDraftRef}</span></div>
            </div>
            <span className={`pill ${statusPillClass(p.status)}`}>{p.status}</span>
          </div>
          <p>{p.scope}</p>
          <div className="grid-3">
            <div className="stat-card"><strong>Design Preview</strong><p className="muted">{p.designPreviewNote}</p></div>
            <div className="stat-card"><strong>Code Review</strong><p className="muted">{p.codeReviewNote}</p></div>
            <div className="stat-card"><strong>QA Evidence</strong><p className="muted">{p.qaEvidence}</p></div>
          </div>
        </div>
      ))
    )}
  </div>
);

// ==================== 9. FINANCE VIEW ====================
export const FinanceView: React.FC<{
  finance: {
    entries: FinanceEntry[];
    byCurrency: Record<string, { receiptsCents: number; expensesCents: number; modelCostsCents: number; invoiceDraftsCents: number; profitCents: number }>;
  };
  onAddEntry: (entry: { kind: FinanceEntry['kind']; amountCents: number; currency: string; reference: string; note: string }) => Promise<void>;
}> = ({ finance, onAddEntry }) => {
  const [kind, setKind] = useState<FinanceEntry['kind']>('receipt');
  const [amount, setAmount] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');

  const fmt = (cents: number, cur: string) => `${cur} ${(cents / 100).toFixed(2)}`;
  const currencies = Object.keys(finance.byCurrency);

  return (
    <div>
      <div className="banner banner-ok">
        <span><strong>Multi-Currency Ledger:</strong> Receipts, expenses, model costs, and profit are tracked strictly per currency with exact integer cents. Unaccepted proposals and demo fixtures never count as revenue.</span>
      </div>

      <div className="grid-3" style={{ marginBottom: 14 }}>
        {currencies.length === 0 ? (
          <div className="stat-card"><div className="muted">Actual Collected Revenue</div><div className="stat-val">USD 0.00</div><div className="muted mono">0 entries recorded</div></div>
        ) : (
          currencies.map((cur) => {
            const b = finance.byCurrency[cur];
            return (
              <div key={cur} className="stat-card">
                <div className="muted">{cur} Ledger Summary</div>
                <div className="stat-val">{fmt(b.profitCents, cur)}</div>
                <div className="muted mono">
                  Receipts: {fmt(b.receiptsCents, cur)} · Expenses: {fmt(b.expensesCents, cur)} · Model: {fmt(b.modelCostsCents, cur)}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Record Verified Ledger Entry (Owner Only)</h3>
        <div className="grid-4">
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value as FinanceEntry['kind'])}>
            <option value="receipt">Actual Receipt</option>
            <option value="expense">Operating Expense</option>
            <option value="model_cost">Reported Model Cost</option>
            <option value="invoice_draft">Invoice Draft (Non-Revenue)</option>
          </select>
          <input className="input" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
          <input className="input" value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="USD / GBP / AED / PKR" />
          <input className="input" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Unique Reference (e.g. INV-001)" />
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Evidence / note" />
          <button
            className="btn btn-primary"
            disabled={!ref.trim()}
            onClick={async () => {
              await onAddEntry({
                kind,
                amountCents: Math.round((Number(amount) || 0) * 100),
                currency,
                reference: ref.trim(),
                note,
              });
              setRef('');
              setNote('');
            }}
          >
            Record Entry
          </button>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Ledger Entries</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Kind</th><th>Reference</th><th>Amount</th><th>Note</th></tr></thead>
            <tbody>
              {finance.entries.length === 0 && <tr><td colSpan={5} className="muted">No entries yet.</td></tr>}
              {finance.entries.map((e) => (
                <tr key={e.id}>
                  <td className="mono muted">{e.recordedAt.slice(0, 10)}</td>
                  <td><span className="pill">{e.kind}</span></td>
                  <td className="mono">{e.reference}</td>
                  <td className="mono">{fmt(e.amountCents, e.currency)}</td>
                  <td className="muted">{e.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 10. KNOWLEDGE & MEMORY VIEW ====================
export const KnowledgeView: React.FC<{
  docs: Array<KnowledgeDocument & { injectionFlagged?: boolean }>;
  onSearch: (q: string) => Promise<void>;
  onAdd: (doc: { scope: KnowledgeDocument['scope']; title: string; sourceRef: string; content: string }) => Promise<void>;
  onRevoke: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}> = ({ docs, onSearch, onAdd, onRevoke, onDelete }) => {
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<KnowledgeDocument['scope']>('owner_fact');
  const [title, setTitle] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [content, setContent] = useState('');

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">Scoped Company Memory & Citations</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Owner-approved facts, imported sources, AI suggestions, and restricted client docs are strictly separated. Untrusted files never alter tool permissions.
          </p>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Add Knowledge Document</h3>
        <div className="grid-3">
          <select className="select" value={scope} onChange={(e) => setScope(e.target.value as KnowledgeDocument['scope'])}>
            <option value="owner_fact">Owner-Approved Fact (Trusted)</option>
            <option value="imported_source">Imported External Source (Untrusted)</option>
            <option value="ai_suggestion">AI Suggestion (Unverified)</option>
            <option value="restricted_client">Restricted Client Document (Isolated)</option>
          </select>
          <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" placeholder="Source URL or file citation" value={sourceRef} onChange={(e) => setSourceRef(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input className="input" placeholder="Document content..." value={content} onChange={(e) => setContent(e.target.value)} />
          <button
            className="btn btn-primary"
            disabled={!title.trim() || !content.trim()}
            onClick={async () => {
              await onAdd({ scope, title, sourceRef: sourceRef || 'owner-manual-entry', content });
              setTitle('');
              setSourceRef('');
              setContent('');
            }}
          >
            Save Document
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Memory Store ({docs.length})</h3>
          <input
            className="input"
            style={{ width: 280 }}
            placeholder="Search scoped memory..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              void onSearch(e.target.value);
            }}
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Scope</th><th>Citation</th><th>Content</th><th>Actions</th></tr></thead>
            <tbody>
              {docs.length === 0 && <tr><td colSpan={5} className="muted">No documents stored yet.</td></tr>}
              {docs.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.title}</strong> {d.injectionFlagged && <span className="pill pill-danger">Injection Stripped</span>}</td>
                  <td><span className={`pill ${d.scope === 'owner_fact' ? 'pill-ok' : d.scope === 'restricted_client' ? 'pill-danger' : 'pill-warn'}`}>{d.scope}</span></td>
                  <td className="mono muted">{d.sourceRef}</td>
                  <td>{d.content.slice(0, 180)}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-sm" onClick={() => void onRevoke(d.id)}>Revoke</button>
                    <button className="btn btn-danger btn-sm" onClick={() => void onDelete(d.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ==================== 11. ACTIVITY & SETTINGS VIEW ====================
export const ActivitySettingsView: React.FC<{
  mode: 'activity' | 'settings';
  workspace: WorkspaceRecord;
  activity: ActivityLogEntry[];
  scheduleStatus: {
    enabled: boolean;
    scheduleTime: string;
    timezone: string;
    nextRunLabel: string;
    lastSuccessfulRun: string | null;
    activeScheduler: string;
    catchUpPolicy: string;
    sleepWarning: string;
  } | null;
  userDataPath: string;
  appVersion: string;
  updaterState?: {
    status: string;
    platform: string;
    currentVersion: string;
    latestVersion: string;
    updateAvailable: boolean;
    progressPercent: number;
    verifiedSha256: string | null;
    installCommand: string | null;
    releaseNotesUrl: string | null;
    lastCheckedAt: string | null;
    message: string;
  } | null;
  securityStatus?: {
    platform: string;
    arch: string;
    version: string;
    packaged: boolean;
    sandboxEnabled: boolean;
    contextIsolation: boolean;
    nodeIntegrationDisabled: boolean;
    strictCspEnabled: boolean;
    permissionLockdown: boolean;
    deviceAccessBlocked: boolean;
    singleInstanceLock: boolean;
    osEncryptionAvailable: boolean;
    osEncryptionEngine: string;
    trustedUpdateOrigin: string;
    licenseTier: string;
    licenseMode: string;
  } | null;
  onCheckUpdates?: () => Promise<void>;
  onDownloadUpdate?: () => Promise<void>;
  onInstallUpdate?: () => Promise<void>;
  onOpenExternal?: (url: string) => void;
  onUpdateWorkspace: (patch: Partial<WorkspaceRecord>) => Promise<void>;
  onBackup: () => Promise<void>;
  onDeleteWorkspaceData: () => Promise<void>;
}> = ({
  mode,
  workspace,
  activity,
  scheduleStatus,
  userDataPath,
  appVersion,
  updaterState,
  securityStatus,
  onCheckUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onOpenExternal,
  onUpdateWorkspace,
  onBackup,
  onDeleteWorkspaceData,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (mode === 'activity') {
    return (
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>Private Audit & Activity Log ({activity.length})</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Timestamp</th><th>Category</th><th>Level</th><th>Message</th><th>Detail</th></tr></thead>
            <tbody>
              {activity.map((a) => (
                <tr key={a.id}>
                  <td className="mono muted">{a.createdAt.slice(0, 19).replace('T', ' ')}</td>
                  <td><span className="pill">{a.category}</span></td>
                  <td><span className={`pill ${a.level === 'error' ? 'pill-danger' : a.level === 'warn' ? 'pill-warn' : 'pill-ok'}`}>{a.level}</span></td>
                  <td>{a.message}</td>
                  <td className="muted">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Company Profile & Workspace Preferences</h3>
          <div className="grid-2">
            <div className="field">
              <label>Company Name</label>
              <input className="input" defaultValue={workspace.companyName} onBlur={(e) => void onUpdateWorkspace({ companyName: e.target.value })} />
            </div>
            <div className="field">
              <label>Industry / Sector</label>
              <input className="input" defaultValue={workspace.companyIndustry} placeholder="e.g. Software Studio & AI Automation" onBlur={(e) => void onUpdateWorkspace({ companyIndustry: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label>Company Information & Description (synced to AI employees)</label>
            <textarea
              className="textarea"
              defaultValue={workspace.companyDescription}
              placeholder="Describe your company, services, markets, and positioning..."
              onBlur={(e) => void onUpdateWorkspace({ companyDescription: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Website</label>
              <input className="input" defaultValue={workspace.companyWebsite} placeholder="https://yourcompany.com" onBlur={(e) => void onUpdateWorkspace({ companyWebsite: e.target.value })} />
            </div>
            <div className="field">
              <label>Contact / Leadership</label>
              <input className="input" defaultValue={workspace.companyContact} placeholder="Founder name or email" onBlur={(e) => void onUpdateWorkspace({ companyContact: e.target.value })} />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Language</label>
              <select className="select" value={workspace.language} onChange={(e) => void onUpdateWorkspace({ language: e.target.value as LanguageCode })}>
                <option value="en">English</option>
                <option value="ur">اردو (Urdu · RTL)</option>
                <option value="ur-Latn">Roman Urdu</option>
              </select>
            </div>
            <div className="field">
              <label>Theme</label>
              <select className="select" value={workspace.theme} onChange={(e) => void onUpdateWorkspace({ theme: e.target.value as 'dark' | 'light' })}>
                <option value="dark">Dark Mode</option>
                <option value="light">Light Mode</option>
              </select>
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Timezone</label>
              <input className="input" defaultValue={workspace.timezone} onBlur={(e) => void onUpdateWorkspace({ timezone: e.target.value })} />
            </div>
            <div className="field">
              <label>Hourly Rate (USD)</label>
              <input className="input" type="number" defaultValue={workspace.hourlyRateUsd} onBlur={(e) => void onUpdateWorkspace({ hourlyRateUsd: Number(e.target.value) || 25 })} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={workspace.autostartEnabled} onChange={(e) => void onUpdateWorkspace({ autostartEnabled: e.target.checked })} />
              <span>Launch on Windows startup (optional)</span>
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={workspace.minimizeToTray} onChange={(e) => void onUpdateWorkspace({ minimizeToTray: e.target.checked })} />
              <span>Minimize to system tray on window close</span>
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={workspace.notificationsEnabled} onChange={(e) => void onUpdateWorkspace({ notificationsEnabled: e.target.checked })} />
              <span>Desktop notifications (zero client text on lock screen)</span>
            </label>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>Scheduling Preferences (Manual Execution Only)</h3>
          <p className="muted">{scheduleStatus?.sleepWarning}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10, fontSize: 13 }}>
            <div><strong>Active Scheduler:</strong> {scheduleStatus?.activeScheduler}</div>
            <div><strong>Preferred Slot:</strong> <span className="mono">{scheduleStatus?.nextRunLabel}</span></div>
            <div><strong>Last Successful Run:</strong> <span className="mono">{scheduleStatus?.lastSuccessfulRun || 'None yet'}</span></div>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <input type="checkbox" checked={workspace.scheduleEnabled} onChange={(e) => void onUpdateWorkspace({ scheduleEnabled: e.target.checked })} />
            <span>Save preferred daily time ({workspace.scheduleTime} {workspace.scheduleTimezone}) — manual launch only in Community Preview</span>
          </label>
          <div className="field">
            <label>Catch-up Policy on Wake</label>
            <select className="select" value={workspace.catchUpPolicy} onChange={(e) => void onUpdateWorkspace({ catchUpPolicy: e.target.value as WorkspaceRecord['catchUpPolicy'] })}>
              <option value="single_catchup">Reconcile missed runs at most once</option>
              <option value="skip_missed">Skip missed runs until next scheduled time</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Security Posture & Offline Update Controls</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Offline Mode (Live Updates on HOLD) · Local manifest verification only · Strictly sandboxed local execution
            </p>
          </div>
          <span className="pill pill-ok">{securityStatus?.licenseTier || 'community_preview'}</span>
        </div>

        <div className="security-grid">
          <div className="security-item">
            <span className="muted">Renderer Isolation</span>
            <strong>{securityStatus?.sandboxEnabled && securityStatus?.contextIsolation ? 'Sandbox + Context Isolation ON' : 'Checking...'}</strong>
          </div>
          <div className="security-item">
            <span className="muted">Content Security Policy</span>
            <strong>{securityStatus?.strictCspEnabled ? 'Strict CSP · Zero Remote Scripts' : 'Checking...'}</strong>
          </div>
          <div className="security-item">
            <span className="muted">Credential Encryption</span>
            <strong>{securityStatus?.osEncryptionAvailable ? securityStatus.osEncryptionEngine : 'Session Memory Fallback'}</strong>
          </div>
          <div className="security-item">
            <span className="muted">Hardware & Permissions</span>
            <strong>{securityStatus?.permissionLockdown && securityStatus?.deviceAccessBlocked ? 'Camera/Mic/USB/Webview Blocked' : 'Checking...'}</strong>
          </div>
        </div>

        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <strong>Automatic Updates ({updaterState?.platform || securityStatus?.platform || 'desktop'})</strong>
              <div className="muted" style={{ marginTop: 2 }}>{updaterState?.message || 'Ready to check for verified updates.'}</div>
              {updaterState?.installCommand && (
                <div className="mono" style={{ marginTop: 6, padding: '6px 10px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 6 }}>
                  {updaterState.installCommand}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {onCheckUpdates && (
                <button className="btn btn-primary btn-sm" onClick={() => void onCheckUpdates()}>
                  Check for Updates
                </button>
              )}
              {updaterState?.status === 'available' && onDownloadUpdate && (
                <button className="btn btn-primary btn-sm" onClick={() => void onDownloadUpdate()}>
                  Download v{updaterState.latestVersion}
                </button>
              )}
              {updaterState?.status === 'ready_to_install' && onInstallUpdate && (
                <button className="btn btn-primary btn-sm" onClick={() => void onInstallUpdate()}>
                  {updaterState.installCommand ? 'Open Package Folder' : 'Install & Restart'}
                </button>
              )}
              {updaterState?.releaseNotesUrl && onOpenExternal && (
                <button className="btn btn-sm" onClick={() => onOpenExternal(updaterState.releaseNotesUrl!)}>
                  Release Notes
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Keyboard Shortcuts & Navigation</h3>
        <div className="security-grid" style={{ marginTop: 0 }}>
          <div className="security-item"><span className="muted">Go Back / Forward</span><strong><span className="kbd">Alt+←</span> / <span className="kbd">Alt+→</span></strong></div>
          <div className="security-item"><span className="muted">Focus Chat Composer</span><strong><span className="kbd">Ctrl+K</span></strong></div>
          <div className="security-item"><span className="muted">Switch Views Quickly</span><strong><span className="kbd">Ctrl+1</span> – <span className="kbd">Ctrl+6</span></strong></div>
          <div className="security-item"><span className="muted">Send / New Line</span><strong><span className="kbd">Enter</span> / <span className="kbd">Shift+Enter</span></strong></div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Data Storage, Backup & Deletion</h3>
        <div className="muted mono" style={{ marginBottom: 10 }}>
          App Version: v{appVersion} · Platform: {securityStatus?.platform || 'desktop'}/{securityStatus?.arch || 'x64'} · Local Data Directory: {userDataPath}
        </div>
        <div className="muted" style={{ marginBottom: 12, fontSize: 12, lineHeight: 1.5 }}>
          <strong>Open-Source Licenses &amp; Attribution:</strong> Nexora AI Community Preview is licensed under Apache-2.0 (see bundled <code>LICENSE</code>, <code>NOTICE</code>, and <code>COMMUNITY_LICENSE_SCOPE.md</code>). This software uses libraries from the FFmpeg project (official Electron 45.8.2 Chromium non-proprietary build without H.264/AAC) under the LGPLv2.1. See bundled <code>THIRD_PARTY_NOTICES.md</code> and <code>LICENSES.chromium.html</code> for full license texts, third-party credits, and corresponding source availability.
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => void onBackup()}>Create Verified SQLite Backup</button>
          <button className="btn" onClick={() => void onUpdateWorkspace({ onboardingCompleted: false, onboardingStep: 0 })}>Reopen Setup Wizard</button>
          {!confirmDelete ? (
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>Delete Local Workspace Data...</button>
          ) : (
            <button className="btn btn-danger" onClick={() => { setConfirmDelete(false); void onDeleteWorkspaceData(); }}>Confirm Permanent Local Data Wipe</button>
          )}
        </div>
      </div>
    </div>
  );
};
