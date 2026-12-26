import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_TOOLS,
  type ApprovalAuditRecord,
  type ChatConversation,
  type ChatMessage,
  type ColabEnvironmentStatus,
  type ConnectionChecks,
  type ConnectorId,
  type EmployeeProfile,
  type OpportunityRecord,
  type ProposalDraft,
  type RunRecord,
  type StepStatus,
  type UserModelProfile,
  type WorkflowDefinition,
  type WorkflowStepNode,
  type WorkspaceRecord,
} from '../../shared/types';

export function statusPillClass(status: StepStatus | string): string {
  if (status === 'completed' || status === 'ready' || status === 'approved_manual_only' || status === 'ok') return 'pill-ok';
  if (status === 'failed' || status === 'quota_exhausted' || status === 'revoked' || status === 'rejected' || status === 'exhausted') return 'pill-danger';
  if (status === 'running' || status === 'queued' || status === 'open') return 'pill-info';
  return 'pill-warn';
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const FormattedMessage: React.FC<{ content: string }> = React.memo(({ content }) => {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // Markdown table block
    if (line.startsWith('|') && line.endsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const headers = line.slice(1, -1).split('|').map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        rows.push(lines[i].trim().slice(1, -1).split('|').map((c) => c.trim()));
        i += 1;
      }
      blocks.push(
        <div className="table-wrap" key={`tbl-${i}`}>
          <table>
            <thead>
              <tr>{headers.map((h, hi) => <th key={hi}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => <td key={ci}>{renderInlineMarkdown(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`}>
          {items.map((it, idx) => <li key={idx}>{renderInlineMarkdown(it)}</li>)}
        </ol>,
      );
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`}>
          {items.map((it, idx) => <li key={idx}>{renderInlineMarkdown(it)}</li>)}
        </ul>,
      );
      continue;
    }

    // Regular paragraph
    blocks.push(<p key={`p-${i}`}>{renderInlineMarkdown(line)}</p>);
    i += 1;
  }

  return <div className="msg-rich">{blocks}</div>;
});

const CONNECTOR_LABELS: Record<ConnectorId, string> = {
  offline_fixture: 'Offline',
  t3: 'T3 Code',
  antigravity: 'Antigravity',
  claude_code: 'Claude Code',
  codex_cli: 'Codex CLI',
  local_ollama: 'Ollama',
  gemini_api: 'Gemini',
  openai_api: 'OpenAI',
  anthropic_api: 'Claude API',
  openai_compatible: 'Custom AI',
  colab: 'Google Colab',
  codex_probe: 'Codex (Disabled)',
};

// ==================== 1. HOME & CHAT VIEW ====================
export const ChatView: React.FC<{
  workspace: WorkspaceRecord;
  conversations: ChatConversation[];
  activeConvId: string | null;
  messages: ChatMessage[];
  employees: EmployeeProfile[];
  connections: Record<ConnectorId, ConnectionChecks>;
  userModels: UserModelProfile[];
  colabEnv: ColabEnvironmentStatus | null;
  onSelectConv: (id: string) => void;
  onCreateConv: (temporary: boolean) => Promise<void>;
  onPinConv: (id: string) => Promise<void>;
  onDeleteConv: (id: string) => Promise<void>;
  onSearchConv: (q: string) => Promise<void>;
  onSend: (
    text: string,
    connector: ConnectorId,
    model: string,
    temporary: boolean,
    userModelId?: string | null,
    attachments?: Array<{ name: string; path?: string; excerpt?: string }>,
  ) => Promise<void>;
  onPickAttachment?: () => Promise<{ name: string; path?: string; excerpt?: string } | null>;
  onExportChat?: () => Promise<void>;
  onNavigate: (nav: 'workflow' | 'connections' | 'employees' | 'approvals' | 'colab') => void;
  onSendToColab: (promptText: string) => void;
  onOpenWorkflowRun: (runId: string) => void;
  onOpenExternal: (url: string) => void;
}> = ({
  workspace,
  conversations,
  activeConvId,
  messages,
  connections,
  userModels,
  colabEnv,
  onSelectConv,
  onCreateConv,
  onPinConv,
  onDeleteConv,
  onSearchConv,
  onSend,
  onPickAttachment,
  onExportChat,
  onNavigate,
  onSendToColab,
  onOpenWorkflowRun,
  onOpenExternal,
}) => {
  const [search, setSearch] = useState('');
  const [input, setInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [pinnedOffline, setPinnedOffline] = useState(false);
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Array<{ name: string; path?: string; excerpt?: string }>>([]);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onShortcut = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        composerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  // Dynamic model options: ONLY models the user added & enabled + ready detected tools + Offline fallback
  const modelOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; connector: ConnectorId; model: string; userModelId: string | null; live: boolean }> = [];
    for (const um of userModels) {
      if (!um.enabled) continue;
      const isLocalOllama = um.connector === 'local_ollama';
      opts.push({
        value: `um:${um.id}`,
        label: `${um.label} · ${um.modelId}${isLocalOllama ? '' : ' (HOLD)'}`,
        connector: um.connector,
        model: um.modelId,
        userModelId: um.id,
        live: isLocalOllama,
      });
    }
    const autoDetected: ConnectorId[] = ['local_ollama', 't3', 'antigravity'];
    for (const cid of autoDetected) {
      const c = connections[cid];
      if (!c?.ready) continue;
      if (userModels.some((o) => o.connector === cid)) continue;
      const firstModel = c.models?.[0]?.id || 'default';
      opts.push({
        value: `conn:${cid}`,
        label: `${CONNECTOR_LABELS[cid]} · ${firstModel}`,
        connector: cid,
        model: firstModel,
        userModelId: null,
        live: true,
      });
    }
    opts.push({
      value: 'offline_fixture',
      label: 'Offline Mode',
      connector: 'offline_fixture',
      model: 'offline-template',
      userModelId: null,
      live: false,
    });
    return opts;
  }, [userModels, connections]);

  useEffect(() => {
    const exists = Boolean(selectedChoice) && modelOptions.some((o) => o.value === selectedChoice);
    if (!exists || (!pinnedOffline && selectedChoice === 'offline_fixture' && modelOptions[0]?.live)) {
      const preferred =
        modelOptions.find((o) => o.userModelId && userModels.find((u) => u.id === o.userModelId)?.isDefault) ||
        modelOptions.find((o) => o.live) ||
        modelOptions[0];
      if (preferred) setSelectedChoice(preferred.value);
    }
  }, [modelOptions, selectedChoice, userModels, pinnedOffline]);

  const activeOpt =
    modelOptions.find((o) => o.value === selectedChoice) ||
    modelOptions.find((o) => o.userModelId && userModels.find((u) => u.id === o.userModelId)?.isDefault) ||
    modelOptions.find((o) => o.live) ||
    modelOptions[modelOptions.length - 1];
  const activeConv = conversations.find((c) => c.id === activeConvId);
  const isLiveReady = Boolean(activeOpt?.live);

  const sendMessageText = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError('');
    try {
      const attached = attachments;
      setAttachments([]);
      await onSend(clean, activeOpt.connector, activeOpt.model, temporaryMode, activeOpt.userModelId, attached);
    } catch (err) {
      setError(String((err as Error).message || err));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    await sendMessageText(text);
  };

  return (
    <div className="chat-layout">
      <div className="chat-threads">
        <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => void onCreateConv(false)}>
          + New Chat
        </button>
        <input
          className="input"
          style={{ padding: '7px 10px', fontSize: 12.5 }}
          placeholder="Search chats..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            void onSearchConv(e.target.value);
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {conversations.length === 0 && <div className="muted" style={{ padding: '8px 6px' }}>No chats yet</div>}
          {conversations.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '7px 8px',
                borderRadius: 7,
                cursor: 'pointer',
                background: c.id === activeConvId ? 'var(--surface-3)' : 'transparent',
                border: c.id === activeConvId ? '1px solid var(--border-strong)' : '1px solid transparent',
              }}
              onClick={() => onSelectConv(c.id)}
            >
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                {c.pinned ? '📌 ' : ''}{c.title}
              </span>
              <button
                className="btn btn-sm"
                style={{ padding: '1px 5px', fontSize: 11 }}
                title="Pin/Unpin"
                onClick={(ev) => {
                  ev.stopPropagation();
                  void onPinConv(c.id);
                }}
              >
                {c.pinned ? 'Unpin' : 'Pin'}
              </button>
              <button
                className="btn btn-sm"
                style={{ padding: '1px 5px', fontSize: 11, color: 'var(--danger)' }}
                title="Delete chat"
                onClick={(ev) => {
                  ev.stopPropagation();
                  void onDeleteConv(c.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="chat-main">
        <div className="chat-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 13.5 }}>{activeConv ? activeConv.title : 'New Chat'}</strong>
            {temporaryMode && <span className="pill pill-warn">Temporary</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="status-chip-row" style={{ padding: '3px 10px' }}>
              <span className={`status-dot ${isLiveReady ? '' : 'offline'}`} />
              <span>{activeOpt?.label || 'Offline Mode'}</span>
            </span>
            <button className="btn btn-sm" onClick={() => onNavigate('connections')}>
              + Models
            </button>
            <button className="btn btn-sm" onClick={() => onNavigate('colab')}>
              {colabEnv?.mcpConnected ? '☁ Colab MCP ●' : '☁ Colab'}
            </button>
            {messages.length > 0 && onExportChat && (
              <button className="btn btn-sm" onClick={() => void onExportChat()} title="Export conversation to Markdown">
                Export .md
              </button>
            )}
          </div>
        </div>

        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="empty-chat-shell">
              <span className="brand-badge" style={{ width: 38, height: 38, fontSize: 18 }}>N</span>
              <h2 className="empty-chat-title">How can I help {workspace.companyName}?</h2>
              <div className="status-chip-row">
                <span className={`status-dot ${isLiveReady ? '' : 'offline'}`} />
                {isLiveReady ? (
                  <span>Active model: <strong>{activeOpt.label}</strong></span>
                ) : (
                  <>
                    <span>{activeOpt.userModelId ? 'Check sign-in for '+activeOpt.label : 'Choose a model to start a live chat'}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ padding: '2px 9px', fontSize: 11 }}
                      onClick={() => onNavigate('connections')}
                    >
                      Manage models
                    </button>
                  </>
                )}
              </div>

              <div className="action-grid">
                <button type="button" className="action-card" onClick={() => onNavigate('connections')}>
                  <span className="action-card-title">Manage Models (Local Ollama)</span>
                  <span className="action-card-sub">Loopback Ollama ready · External routes on HOLD</span>
                </button>
                <button type="button" className="action-card" onClick={() => onNavigate('colab')}>
                  <span className="action-card-title">Google Colab (Heavy Tasks)</span>
                  <span className="action-card-sub">Colab MCP or job JSON exchange</span>
                </button>
                <button type="button" className="action-card" onClick={() => onNavigate('workflow')}>
                  <span className="action-card-title">Start a Workflow</span>
                  <span className="action-card-sub">Pick a ready-made step-by-step plan</span>
                </button>
                <button type="button" className="action-card" onClick={() => void sendMessageText('How do I set up my workflow?')}>
                  <span className="action-card-title">Quick Setup Guide</span>
                  <span className="action-card-sub">3-step checklist to get started</span>
                </button>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`msg-bubble ${m.role === 'owner' ? 'msg-owner' : 'msg-assistant'}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 12, color: m.role === 'owner' ? 'var(--text)' : 'var(--muted)' }}>
                  {m.role === 'owner' ? 'You' : m.employeeName || 'Nexora AI'}
                </strong>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {m.partial && <span className="pill pill-warn">Paused</span>}
                  {m.role === 'assistant' && (
                    <button
                      className="btn btn-sm"
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(m.content);
                          setCopiedMsgId(m.id);
                          setTimeout(() => setCopiedMsgId((prev) => (prev === m.id ? null : prev)), 1500);
                        } catch {
                          // ignore clipboard fallback
                        }
                      }}
                    >
                      {copiedMsgId === m.id ? 'Copied' : 'Copy'}
                    </button>
                  )}
                  {m.runId && m.role === 'assistant' && (
                    <button className="btn btn-sm" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => onOpenWorkflowRun(m.runId!)}>
                      Workflow →
                    </button>
                  )}
                </div>
              </div>
              <FormattedMessage content={m.content} />
              {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="muted" style={{ fontWeight: 600 }}>Sources</span>
                  {m.evidenceLinks.map((ev, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <a
                        href="#"
                        style={{ color: 'var(--info)' }}
                        onClick={(e) => {
                          e.preventDefault();
                          if (ev.url.startsWith('https://')) onOpenExternal(ev.url);
                        }}
                      >
                        {ev.title}
                      </a>
                      <span className="muted mono">{ev.note}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form className="chat-composer" onSubmit={handleSubmit}>
          {error && <div className="banner banner-danger" style={{ marginBottom: 8 }}>{error}</div>}
          <div className="composer-box">
            {attachments.length > 0 && (
              <div className="tag-strip" style={{ marginBottom: 0 }}>
                {attachments.map((att, idx) => (
                  <span key={`${att.name}-${idx}`} className="tag-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>📎 {att.name}</span>
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: 0 }}
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <textarea
              ref={composerRef}
              className="composer-textarea"
              placeholder="Message Nexora... (Enter to send · Ctrl+K to focus)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && input) {
                  setInput('');
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (input.trim() && !sending) {
                    const text = input.trim();
                    setInput('');
                    void sendMessageText(text);
                  }
                }
              }}
            />
            <div className="composer-bar">
              <div className="composer-controls">
                <select
                  className="select-compact"
                  value={activeOpt?.value || 'offline_fixture'}
                  onChange={(e) => {
                    if (e.target.value === '__manage__') {
                      onNavigate('connections');
                      return;
                    }
                    setPinnedOffline(e.target.value === 'offline_fixture');
                    setSelectedChoice(e.target.value);
                  }}
                >
                  {modelOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                  <option value="__manage__">+ Add or Remove Models...</option>
                </select>
                <button
                  type="button"
                  className={`btn btn-sm ${temporaryMode ? 'btn-primary' : ''}`}
                  style={{ padding: '4px 9px' }}
                  title="Temporary chat is not saved to SQLite"
                  onClick={() => setTemporaryMode((v) => !v)}
                >
                  {temporaryMode ? 'Temp ON' : 'Temp'}
                </button>
                {onPickAttachment && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ padding: '4px 9px' }}
                    title="Attach a local text, Markdown, JSON, CSV, or code file (max 64 KB)"
                    onClick={async () => {
                      setError('');
                      try {
                        const att = await onPickAttachment();
                        if (att) setAttachments((prev) => [...prev.slice(-3), att]);
                      } catch (err) {
                        setError(String((err as Error).message || err));
                      }
                    }}
                  >
                    📎 Attach
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: '4px 9px' }}
                  title="Send heavy GPU/ML/data work to Google Colab"
                  onClick={() => onSendToColab(input.trim())}
                >
                  ☁ Heavy Task → Colab
                </button>
              </div>
              <button className="btn btn-primary btn-sm" type="submit" disabled={sending || !input.trim()} style={{ minWidth: 82 }}>
                {sending ? 'Sending...' : 'Send ↑'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==================== 2. WORKFLOW VISUALIZER & GUIDED WORKFLOW BUILDER ====================
const WORKFLOW_TEMPLATES = [
  {
    id: 'client_proposal',
    name: 'Client Research & Proposal',
    desc: 'Research leads, verify fit, draft a proposal, and pause for your approval.',
    steps: [
      { kind: 'trigger' as const, title: 'Start Request', toolName: '' },
      { kind: 'employee' as const, title: 'Research & Verify Sources', toolName: 'research.search' },
      { kind: 'employee' as const, title: 'Draft Private Proposal', toolName: 'proposals.draft' },
      { kind: 'approval' as const, title: 'Owner Approval Gate', toolName: '' },
    ],
  },
  {
    id: 'project_delivery',
    name: 'Project Delivery Checklist',
    desc: 'Scope deliverables, verify quality evidence, and prepare client handoff.',
    steps: [
      { kind: 'trigger' as const, title: 'Project Confirmed', toolName: '' },
      { kind: 'employee' as const, title: 'Verify Requirements & Evidence', toolName: 'research.verify_evidence' },
      { kind: 'approval' as const, title: 'Owner Delivery Sign-Off', toolName: '' },
    ],
  },
  {
    id: 'daily_ops',
    name: 'Daily Operations Brief',
    desc: 'Collect updates, summarize blockers, and stage actions for review.',
    steps: [
      { kind: 'trigger' as const, title: 'Manual / Daily Trigger', toolName: '' },
      { kind: 'employee' as const, title: 'Compile Status Summary', toolName: 'research.verify_evidence' },
      { kind: 'approval' as const, title: 'Owner Review Gate', toolName: '' },
    ],
  },
];

export const WorkflowView: React.FC<{
  workspace: WorkspaceRecord;
  runs: RunRecord[];
  workflows: WorkflowDefinition[];
  employees: EmployeeProfile[];
  userModels: UserModelProfile[];
  selectedRunId: string | null;
  onSelectRun: (id: string) => void;
  onRunWorkflow: (workflowId: string, inputPrompt: string, userModelId: string | null) => Promise<RunRecord>;
  onResumeRun: (runId: string, approvalNote: string, userModelId: string | null) => Promise<RunRecord>;
  onExportRun: (runId: string) => Promise<void>;
  onCancelRun: (id: string) => Promise<void>;
  onSaveWorkflow: (wf: Partial<WorkflowDefinition> & { name: string; description: string; triggerType: WorkflowDefinition['triggerType']; nodes: WorkflowStepNode[] }) => Promise<void>;
  onRunDubaiDemo: () => Promise<void>;
}> = ({
  workspace,
  runs,
  workflows,
  employees,
  userModels,
  selectedRunId,
  onSelectRun,
  onRunWorkflow,
  onResumeRun,
  onExportRun,
  onCancelRun,
  onSaveWorkflow,
  onRunDubaiDemo,
}) => {
  const activeRun = runs.find((r) => r.id === selectedRunId) || runs[0] || null;
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [builderMode, setBuilderMode] = useState(runs.length === 0);
  const [runWfId, setRunWfId] = useState<string>(workflows[0]?.id || '');
  const [runObjective, setRunObjective] = useState('');
  const [runModelId, setRunModelId] = useState<string>(userModels.find((m) => m.enabled && m.isDefault)?.id || '');
  const [runningWf, setRunningWf] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');

  const activeStep = activeRun?.steps.find((s) => s.id === selectedStepId) || activeRun?.steps[0] || null;

  const activeWf = workflows.find((w) => w.id === runWfId) || workflows[0];
  const [wfName, setWfName] = useState(activeWf?.name || 'Custom Business Workflow');
  const [wfDesc, setWfDesc] = useState(activeWf?.description || 'Guided step-by-step workflow.');
  const [wfNodes, setWfNodes] = useState<WorkflowStepNode[]>(activeWf?.nodes || []);
  const [wfMsg, setWfMsg] = useState('');

  const applyTemplate = (tpl: (typeof WORKFLOW_TEMPLATES)[number]) => {
    const built: WorkflowStepNode[] = [];
    for (let idx = 0; idx < tpl.steps.length; idx++) {
      const s = tpl.steps[idx];
      const prev = built[idx - 1];
      const emp = s.kind === 'employee'
        ? employees.find((e) => s.toolName && e.allowedTools.includes(s.toolName)) || employees[0]
        : undefined;
      built.push({
        id: `n_${tpl.id}_${idx + 1}`,
        order: idx + 1,
        kind: s.kind,
        title: s.title,
        employeeId: emp?.id,
        employeeName: emp?.name,
        toolName: s.toolName || undefined,
        connector: 'offline_fixture',
        requestedModel: 'offline-template',
        executionHost: 'Local Desktop',
        dependsOn: prev ? [prev.id] : [],
        requiresApproval: s.kind === 'approval',
        status: 'queued',
      });
    }
    setWfName(tpl.name);
    setWfDesc(tpl.desc);
    setWfNodes(built);
    setBuilderMode(true);
    setWfMsg(`Loaded "${tpl.name}" template. Click Save Workflow when ready.`);
  };

  const addBuilderNode = () => {
    const prev = wfNodes[wfNodes.length - 1];
    const emp = employees[0];
    setWfNodes([
      ...wfNodes,
      {
        id: `n_${Date.now().toString(36)}`,
        order: wfNodes.length + 1,
        kind: 'employee',
        title: `Step ${wfNodes.length + 1}: Review & Verify`,
        employeeId: emp?.id,
        employeeName: emp?.name,
        toolName: emp?.allowedTools[0] || 'research.verify_evidence',
        connector: 'offline_fixture',
        requestedModel: 'offline-template',
        executionHost: 'Local Desktop',
        dependsOn: prev ? [prev.id] : [],
        status: 'queued',
      },
    ]);
  };

  const handleSaveWf = async () => {
    setWfMsg('');
    try {
      await onSaveWorkflow({
        id: activeWf?.id,
        name: wfName,
        description: wfDesc,
        triggerType: activeWf?.triggerType || 'manual',
        enabled: activeWf?.enabled || false,
        maxDepth: workspace.maxDelegationDepth,
        maxRetries: workspace.maxRetries,
        nodes: wfNodes,
      });
      setWfMsg('Workflow validated and saved.');
    } catch (err) {
      setWfMsg(`Validation rejected: ${String((err as Error).message || err)}`);
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 className="card-title">Guided Workflows & Run Inspector</h2>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Pick a starter template or inspect step-by-step runs. Every external action waits for your approval.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className={`btn btn-sm ${!builderMode ? 'btn-primary' : ''}`} onClick={() => setBuilderMode(false)}>Run History</button>
          <button className={`btn btn-sm ${builderMode ? 'btn-primary' : ''}`} onClick={() => setBuilderMode(true)}>Workflow Builder</button>
          <button
            className="btn btn-sm"
            onClick={async () => {
              await onRunDubaiDemo();
              setBuilderMode(false);
            }}
          >
            Try Offline Demo
          </button>
        </div>
      </div>

      <div className="template-grid">
        {WORKFLOW_TEMPLATES.map((tpl) => (
          <button key={tpl.id} type="button" className="template-card" onClick={() => applyTemplate(tpl)}>
            <span className="action-card-title">{tpl.name}</span>
            <span className="action-card-sub">{tpl.desc}</span>
          </button>
        ))}
      </div>

      {/* Direct Multi-Step Workflow Runner */}
      {workflows.length > 0 && (
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 220 }}
              value={activeWf?.id || ''}
              onChange={(e) => setRunWfId(e.target.value)}
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.nodes.length} steps)</option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 200 }}
              value={runModelId}
              onChange={(e) => setRunModelId(e.target.value)}
            >
              <option value="">Offline Structured Mode</option>
              {userModels.filter((m) => m.enabled).map((m) => (
                <option key={m.id} value={m.id}>{m.label} · {m.modelId}</option>
              ))}
            </select>
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              value={runObjective}
              onChange={(e) => setRunObjective(e.target.value)}
              placeholder="Enter task objective to execute through all workflow steps..."
            />
            <button
              className="btn btn-primary"
              disabled={runningWf || !activeWf}
              onClick={async () => {
                if (!activeWf) return;
                setRunningWf(true);
                setWfMsg('');
                try {
                  await onRunWorkflow(activeWf.id, runObjective.trim() || `Execute ${activeWf.name}`, runModelId || null);
                  setBuilderMode(false);
                } catch (err) {
                  setWfMsg(`Run failed: ${String((err as Error).message || err)}`);
                } finally {
                  setRunningWf(false);
                }
              }}
            >
              {runningWf ? 'Running...' : '▶ Run Workflow'}
            </button>
          </div>
          {wfMsg && !builderMode && <div className="muted" style={{ marginTop: 8, color: 'var(--warn)' }}>{wfMsg}</div>}
        </div>
      )}

      {!builderMode ? (
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="muted">Run:</label>
              <select className="select" style={{ width: 320 }} value={activeRun?.id || ''} onChange={(e) => onSelectRun(e.target.value)}>
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} · {r.status} · {r.isDemoFixture ? '[DEMO] ' : ''}{r.instruction.slice(0, 48)}
                  </option>
                ))}
              </select>
              {activeRun && <span className={`pill ${statusPillClass(activeRun.status)}`}>{activeRun.status}</span>}
            </div>
            {activeRun && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button className="btn btn-sm" onClick={() => void onExportRun(activeRun.id)}>
                  Export .md
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => void onCancelRun(activeRun.id)}>
                  Cancel Run
                </button>
              </div>
            )}
          </div>

          {activeRun?.status === 'waiting_for_owner' && !activeRun.isDemoFixture && Boolean(activeRun.workflowId) && (
            <div className="banner banner-warn" style={{ marginBottom: 12 }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <strong>Owner Approval Gate Reached:</strong> Review the upstream step outputs below, then approve to run remaining steps.
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ width: 200, padding: '5px 8px', fontSize: 12 }}
                  value={approvalNote}
                  onChange={(e) => setApprovalNote(e.target.value)}
                  placeholder="Optional approval note..."
                />
                <button
                  className="btn btn-primary btn-sm"
                  disabled={runningWf}
                  onClick={async () => {
                    setRunningWf(true);
                    setWfMsg('');
                    try {
                      await onResumeRun(activeRun.id, approvalNote.trim() || 'Approved by owner', runModelId || null);
                      setApprovalNote('');
                    } catch (err) {
                      setWfMsg(`Resume failed: ${String((err as Error).message || err)}`);
                    } finally {
                      setRunningWf(false);
                    }
                  }}
                >
                  ✓ Approve &amp; Continue
                </button>
              </div>
            </div>
          )}

          {!activeRun ? (
            <p className="muted" style={{ margin: 0 }}>No runs recorded yet. Pick a workflow template above or run a chat task.</p>
          ) : (
            <>
              <div className="wf-graph">
                {activeRun.steps.map((st, idx) => (
                  <React.Fragment key={st.id}>
                    {idx > 0 && <div className="wf-arrow">→</div>}
                    <div
                      className={`wf-node ${activeStep?.id === st.id ? 'selected' : ''}`}
                      onClick={() => setSelectedStepId(st.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, gap: 6 }}>
                        <span className="mono muted">#{st.order}</span>
                        <span className={`pill ${statusPillClass(st.status)}`}>{st.status}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{st.title}</div>
                      <div className="muted">{st.employeeName || 'Owner Gate'}</div>
                      <div className="muted mono" style={{ marginTop: 4 }}>
                        {st.actualModel || st.requestedModel || 'local'}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>

              {activeStep && (
                <div className="card" style={{ background: 'var(--bg)', marginTop: 10 }}>
                  <div className="card-header">
                    <h3 className="card-title">{activeStep.title}</h3>
                    <span className={`pill ${statusPillClass(activeStep.status)}`}>{activeStep.status}</span>
                  </div>
                  <div className="grid-3">
                    <div><span className="muted">Owner / Role:</span> <strong>{activeStep.employeeName || 'Owner'}</strong></div>
                    <div><span className="muted">Tool:</span> <strong className="mono">{activeStep.toolName || activeStep.kind}</strong></div>
                    <div><span className="muted">Model:</span> <strong className="mono">{activeStep.actualModel || activeStep.requestedModel || 'local'}</strong></div>
                  </div>
                  {activeStep.permissionRequest && (
                    <div className="banner banner-warn" style={{ marginTop: 10 }}>
                      <span>{activeStep.permissionRequest}</span>
                    </div>
                  )}
                  {activeStep.output && (
                    <div style={{ marginTop: 10 }}>
                      <pre className="mono" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface)', padding: 10, borderRadius: 7, border: '1px solid var(--border)', margin: 0 }}>{activeStep.output}</pre>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Workflow Builder (v{activeWf?.version || 1})</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm" onClick={addBuilderNode}>+ Add Step</button>
              <button className="btn btn-primary btn-sm" onClick={() => void handleSaveWf()}>Save Workflow</button>
            </div>
          </div>
          {wfMsg && <div className={`banner ${wfMsg.startsWith('Validation rejected') ? 'banner-danger' : 'banner-ok'}`}>{wfMsg}</div>}
          <div className="grid-2">
            <div className="field">
              <label>Workflow Name</label>
              <input className="input" value={wfName} onChange={(e) => setWfName(e.target.value)} />
            </div>
            <div className="field">
              <label>Description</label>
              <input className="input" value={wfDesc} onChange={(e) => setWfDesc(e.target.value)} />
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Kind</th>
                  <th>Title</th>
                  <th>Assigned Employee</th>
                  <th>Tool</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {wfNodes.map((n, i) => (
                  <tr key={n.id}>
                    <td className="mono">{i + 1}</td>
                    <td>
                      <select
                        className="select"
                        value={n.kind}
                        onChange={(e) => {
                          const copy = [...wfNodes];
                          copy[i] = { ...n, kind: e.target.value as WorkflowStepNode['kind'] };
                          setWfNodes(copy);
                        }}
                      >
                        {['trigger', 'employee', 'tool', 'condition', 'approval', 'retry', 'transform', 'destination'].map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        value={n.title}
                        onChange={(e) => {
                          const copy = [...wfNodes];
                          copy[i] = { ...n, title: e.target.value };
                          setWfNodes(copy);
                        }}
                      />
                    </td>
                    <td>
                      <select
                        className="select"
                        value={n.employeeId || ''}
                        onChange={(e) => {
                          const emp = employees.find((x) => x.id === e.target.value);
                          const copy = [...wfNodes];
                          copy[i] = { ...n, employeeId: emp?.id, employeeName: emp?.name };
                          setWfNodes(copy);
                        }}
                      >
                        <option value="">(Owner Gate)</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>{emp.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={n.toolName || ''}
                        onChange={(e) => {
                          const copy = [...wfNodes];
                          copy[i] = { ...n, toolName: e.target.value };
                          setWfNodes(copy);
                        }}
                      >
                        <option value="">(None)</option>
                        {ALL_TOOLS.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => setWfNodes(wfNodes.filter((x) => x.id !== n.id))}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== 3. APPROVALS VIEW ====================
export const ApprovalsView: React.FC<{
  proposals: ProposalDraft[];
  opportunities: OpportunityRecord[];
  audit: ApprovalAuditRecord[];
  onEditProposal: (id: string, patch: { body: string; estimatedPriceUsd: number }) => Promise<void>;
  onDecide: (id: string, version: number, decision: 'approved' | 'rejected' | 'snoozed', note: string) => Promise<void>;
  onCopyApproved: (id: string) => Promise<void>;
}> = ({ proposals, opportunities, audit, onEditProposal, onDecide, onCopyApproved }) => {
  const [selectedId, setSelectedId] = useState<string>(proposals[0]?.id || '');
  const active = proposals.find((p) => p.id === selectedId) || proposals[0] || null;
  const opp = active ? opportunities.find((o) => o.id === active.opportunityId) || null : null;

  const [editBody, setEditBody] = useState<string>(active?.body || '');
  const [editPrice, setEditPrice] = useState<string>(String(active?.estimatedPriceUsd ?? 0));
  const [note, setNote] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  React.useEffect(() => {
    if (active) {
      setEditBody(active.body);
      setEditPrice(String(active.estimatedPriceUsd));
    }
  }, [active?.id, active?.version]);

  const dirty = Boolean(active && (editBody !== active.body || Number(editPrice) !== active.estimatedPriceUsd));
  const isApprovedCurrent = Boolean(active && active.status === 'approved_manual_only' && active.approvedVersion === active.version);

  return (
    <div>
      <div className="banner banner-ok">
        <span><strong>Human Approval Gate:</strong> Editing creates a new version and resets prior approval. Nothing is sent automatically.</span>
      </div>

      {statusMsg && <div className="banner banner-ok">{statusMsg}</div>}

      {proposals.length === 0 ? (
        <div className="card">
          <h3 className="card-title">No drafts waiting for approval</h3>
          <p className="muted" style={{ marginBottom: 0 }}>Drafts generated by your workflows appear here for review before copying or exporting.</p>
        </div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Source Evidence</h3>
              {active?.isDemoFixture && <span className="pill pill-warn">Demo Fixture</span>}
            </div>
            <div className="field">
              <label>Proposal Draft ({proposals.length})</label>
              <select className="select" value={active?.id || ''} onChange={(e) => setSelectedId(e.target.value)}>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>
                    v{p.version} · [{p.status}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            {opp && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <div><strong>Buyer:</strong> {opp.buyer} ({opp.country})</div>
                <div><strong>Source:</strong> <span className="mono">{opp.sourceUrl}</span></div>
                <div><strong>Deadline:</strong> <span className="mono">{opp.deadline || 'Unstated'}</span></div>
                <div><strong>Eligibility:</strong> <span className="pill pill-ok">{opp.eligibility}</span></div>
                <div><strong>Budget:</strong> {opp.budgetText}</div>
                <div><strong>Evidence:</strong><p className="muted" style={{ margin: '4px 0' }}>{opp.evidence}</p></div>
              </div>
            )}
          </div>

          {active && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Draft (v{active.version})</h3>
                <span className={`pill ${statusPillClass(active.status)}`}>{active.status}</span>
              </div>
              <div className="field">
                <label>Estimated Price (USD)</label>
                <input className="input" type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
              </div>
              <div className="field">
                <label>Proposal Text</label>
                <textarea className="textarea" style={{ minHeight: 220, fontFamily: 'var(--font-mono)', fontSize: 12 }} value={editBody} onChange={(e) => setEditBody(e.target.value)} />
              </div>
              <div className="field">
                <label>Note (optional)</label>
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Approval note..." />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn"
                  disabled={!dirty}
                  onClick={async () => {
                    await onEditProposal(active.id, { body: editBody, estimatedPriceUsd: Number(editPrice) || 0 });
                    setStatusMsg(`Saved v${active.version + 1}.`);
                  }}
                >
                  Save New Version
                </button>
                <button
                  className="btn btn-primary"
                  disabled={dirty}
                  onClick={async () => {
                    await onDecide(active.id, active.version, 'approved', note);
                    setStatusMsg(`Approved v${active.version} for manual copy.`);
                  }}
                >
                  Approve v{active.version}
                </button>
                <button
                  className="btn"
                  disabled={!isApprovedCurrent || dirty}
                  onClick={async () => {
                    await onCopyApproved(active.id);
                    setStatusMsg(`Copied v${active.version} to clipboard.`);
                  }}
                >
                  Copy Approved
                </button>
                <button className="btn" onClick={() => void onDecide(active.id, active.version, 'snoozed', note)}>Snooze</button>
                <button className="btn btn-danger" onClick={() => void onDecide(active.id, active.version, 'rejected', note)}>Reject</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 8 }}>Approval Audit Trail</h3>
        {audit.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No decisions recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Time</th><th>Item</th><th>Version</th><th>Decision</th><th>Actor</th><th>Note</th></tr>
              </thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="mono muted">{a.createdAt.slice(0, 19).replace('T', ' ')}</td>
                    <td className="mono">{a.itemType}:{a.itemId}</td>
                    <td className="mono">v{a.itemVersion}</td>
                    <td><span className={`pill ${statusPillClass(a.decision === 'approved' ? 'ok' : a.decision === 'invalidated' ? 'warn' : 'rejected')}`}>{a.decision}</span></td>
                    <td>{a.actor}</td>
                    <td className="muted">{a.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
