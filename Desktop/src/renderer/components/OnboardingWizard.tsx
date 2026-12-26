import React, { useState } from 'react';
import { extractCompanyDetailsFromDescription } from '../../shared/companyProfile';
import type { ColabEnvironmentStatus, ConnectionChecks, ConnectorId, LanguageCode, UserModelAuthMode, WorkspaceRecord } from '../../shared/types';

interface Props {
  workspace: WorkspaceRecord;
  connections: Record<ConnectorId, ConnectionChecks>;
  colabEnv: ColabEnvironmentStatus | null;
  osEncryptionAvailable: boolean;
  onSaveWorkspace: (patch: Partial<WorkspaceRecord>) => Promise<void>;
  onSaveModel: (input: {
    label: string;
    connector: ConnectorId;
    modelId: string;
    baseUrl?: string;
    authMode?: UserModelAuthMode;
    apiKey?: string;
    enabled?: boolean;
    isDefault?: boolean;
  }) => Promise<void>;
  onSignInCli: (connector: ConnectorId) => Promise<{ launched: boolean; commandLine: string; message: string }>;
  onOpenExternal: (url: string) => void;
  onRefreshConnections: () => Promise<void>;
  onFinish: () => Promise<void>;
}

const QUICK_PRESETS = [
  {
    id: 'studio',
    label: 'Software & AI Studio',
    companyName: 'My Software Studio',
    industry: 'Software Studio & Custom Engineering',
    description:
      'Software studio building websites, SaaS platforms, CRM dashboards, mobile apps, and AI workflow automation.',
    services: 'Website Development, Custom Software Development, SaaS Products, AI-Assisted Business Tools',
    markets: 'International, UAE, UK, USA',
  },
  {
    id: 'agency',
    label: 'Digital Agency',
    companyName: 'My Digital Agency',
    industry: 'Digital Agency & Growth',
    description:
      'Digital agency delivering website redesign, SEO, e-commerce stores, booking systems, and workflow automation.',
    services: 'Website Redesign & UI/UX, SEO & Search Optimization, E-Commerce Platforms, Booking Systems',
    markets: 'UAE, UK, USA, Pakistan',
  },
  {
    id: 'solo',
    label: 'Solo Developer',
    companyName: 'Independent Dev Studio',
    industry: 'Software Engineering',
    description:
      'Independent full-stack developer building web apps, API integrations, and AI tools for startups.',
    services: 'Website Development, Custom Software Development, API Integrations, AI Chatbots',
    markets: 'International, USA, UK, EU',
  },
  {
    id: 'business',
    label: 'Business Ops',
    companyName: 'My Commercial Business',
    industry: 'E-Commerce & Operations',
    description:
      'Business automating inventory tracking, customer bookings, and operations workflows.',
    services: 'E-Commerce Platforms, Inventory Management, Process & Workflow Automation',
    markets: 'Pakistan, UAE, Saudi Arabia, UK',
  },
];

type SetupMode = 'offline' | 'local_ollama' | 'colab' | 'held_external';

export const OnboardingWizard: React.FC<Props> = ({
  workspace,
  connections,
  colabEnv,
  osEncryptionAvailable,
  onSaveWorkspace,
  onSaveModel,
  onSignInCli,
  onOpenExternal,
  onRefreshConnections,
  onFinish,
}) => {
  const [step, setStep] = useState<number>(workspace.onboardingStep > 0 ? 1 : 0);
  const [activePreset, setActivePreset] = useState<string>('');
  const [companyName, setCompanyName] = useState(
    workspace.companyName === 'My Company' ? '' : workspace.companyName,
  );
  const [companyDescription, setCompanyDescription] = useState(workspace.companyDescription || '');
  const [companyIndustry, setCompanyIndustry] = useState(workspace.companyIndustry || '');
  const [companyWebsite, setCompanyWebsite] = useState(workspace.companyWebsite || '');
  const [companyContact, setCompanyContact] = useState(workspace.companyContact || '');
  const [language, setLanguage] = useState<LanguageCode>(workspace.language);
  const [timezone, setTimezone] = useState(workspace.timezone || 'Asia/Karachi');
  const [markets, setMarkets] = useState(workspace.preferredMarkets.join(', '));
  const [services, setServices] = useState(workspace.serviceAreas.join(', '));
  const [projectDir, setProjectDir] = useState(workspace.approvedProjectDir);
  const [showMore, setShowMore] = useState(false);
  const [autoFillNote, setAutoFillNote] = useState('');

  // Step 2: Community Preview AI & Colab Setup (offline-first + optional loopback Ollama)
  const [setupMode, setSetupMode] = useState<SetupMode>('offline');
  const [ollamaModelId, setOllamaModelId] = useState('qwen2.5:7b');
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState('http://127.0.0.1:11434');
  const [colabEmail, setColabEmail] = useState(workspace.colabAccountEmail || '');
  const [colabRuntime, setColabRuntime] = useState<'cpu' | 't4' | 'l4'>(workspace.colabDefaultRuntime || 'cpu');
  const [connMsg, setConnMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    setActivePreset(preset.id);
    if (!companyName.trim()) setCompanyName(preset.companyName);
    setCompanyIndustry(preset.industry);
    setCompanyDescription(preset.description);
    setServices(preset.services);
    setMarkets(preset.markets);
    setAutoFillNote(`Preset loaded: ${preset.label}`);
  };

  const handleAutoFill = () => {
    const extracted = extractCompanyDetailsFromDescription(companyDescription, companyName || 'My Company');
    if (extracted.companyName && !companyName.trim()) setCompanyName(extracted.companyName);
    if (extracted.companyIndustry) setCompanyIndustry(extracted.companyIndustry);
    if (extracted.companyWebsite) setCompanyWebsite(extracted.companyWebsite);
    if (extracted.companyContact) setCompanyContact(extracted.companyContact);
    if (extracted.serviceAreas.length > 0) setServices(extracted.serviceAreas.join(', '));
    if (extracted.preferredMarkets.length > 0) setMarkets(extracted.preferredMarkets.join(', '));
    setAutoFillNote(
      extracted.matchedSignals.length > 0
        ? `Auto-filled: ${extracted.matchedSignals.join(' · ')}`
        : 'Add a short line about your services or markets first.',
    );
  };

  const buildPatch = (): Partial<WorkspaceRecord> => {
    const extracted = companyDescription.trim()
      ? extractCompanyDetailsFromDescription(companyDescription, companyName || 'My Company')
      : null;
    const cleanCompany = companyName.trim() || extracted?.companyName || 'My Company';
    const finalIndustry = companyIndustry.trim() || extracted?.companyIndustry || '';
    const finalWebsite = companyWebsite.trim() || extracted?.companyWebsite || '';
    const finalContact = companyContact.trim() || extracted?.companyContact || '';
    const parsedServices = services.split(',').map((s) => s.trim()).filter(Boolean);
    const parsedMarkets = markets.split(',').map((s) => s.trim()).filter(Boolean);

    return {
      name: `${cleanCompany} Workspace`,
      companyName: cleanCompany,
      companyDescription: companyDescription.trim(),
      companyIndustry: finalIndustry,
      companyWebsite: finalWebsite,
      companyContact: finalContact,
      language,
      timezone: timezone.trim() || 'Asia/Karachi',
      serviceAreas: parsedServices.length > 0 ? parsedServices : extracted?.serviceAreas || [],
      preferredMarkets: parsedMarkets.length > 0 ? parsedMarkets : extracted?.preferredMarkets || [],
      approvedProjectDir: projectDir.trim(),
      colabAccountEmail: colabEmail.trim(),
      colabDefaultRuntime: colabRuntime,
    };
  };

  const goNext = async () => {
    setBusy(true);
    try {
      await onSaveWorkspace({ ...buildPatch(), onboardingStep: 1 });
      setStep(1);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLocalOllama = async () => {
    if (!ollamaModelId.trim()) return;
    setBusy(true);
    setConnMsg('');
    try {
      await onSaveModel({
        label: 'Local Ollama',
        connector: 'local_ollama',
        modelId: ollamaModelId.trim(),
        baseUrl: ollamaBaseUrl.trim() || 'http://127.0.0.1:11434',
        authMode: 'local',
        enabled: true,
        isDefault: true,
      });
      setConnMsg(`Added Local Ollama (${ollamaModelId.trim()}) on loopback endpoint. Ensure OLLAMA_NO_CLOUD=1 is set on your Ollama server.`);
    } catch (err) {
      setConnMsg(`Error: ${String((err as Error).message || err)}`);
    } finally {
      setBusy(false);
    }
  };

  const finishSetup = async () => {
    setBusy(true);
    try {
      await onSaveWorkspace({
        ...buildPatch(),
        onboardingCompleted: true,
        onboardingStep: 2,
      });
      await onFinish();
    } finally {
      setBusy(false);
    }
  };

  const extractedTags = [
    companyIndustry,
    ...services.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 3),
    ...markets.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 2),
  ].filter(Boolean);

  return (
    <div className="wizard-wrap" dir={language === 'ur' ? 'rtl' : 'ltr'} style={{ maxWidth: 720, marginTop: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          title={step > 0 ? 'Back to Step 1' : 'Back to Workspace'}
          onClick={() => {
            if (step > 0) {
              setStep(0);
            } else {
              void finishSetup();
            }
          }}
        >
          ← Back
        </button>
        <span className="muted" style={{ fontSize: 12 }}>
          Step {step + 1} of 2
        </span>
      </div>
      <div className="card" style={{ padding: '26px 28px' }}>
        <div className="card-header" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="brand-badge">N</span>
            <div>
              <h1 className="card-title" style={{ fontSize: 20 }}>
                {step === 0 ? 'Welcome to Nexora AI' : 'Choose your AI & Colab setup'}
              </h1>
              <div className="muted" style={{ marginTop: 2 }}>
                {step === 0 ? 'Step 1 of 2 · Company profile' : 'Step 2 of 2 · Add or remove any model anytime'}
              </div>
            </div>
          </div>
          <span className="pill pill-ok">Local-First</span>
        </div>

        {step === 0 && (
          <div>
            <div className="preset-row">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-chip ${activePreset === p.id ? 'active' : ''}`}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="field">
              <label>Company Name</label>
              <input
                className="input"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Acme Software Studio"
              />
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <label>What does your company do? (optional)</label>
                <button type="button" className="btn btn-sm" onClick={handleAutoFill}>
                  Auto-Fill Details
                </button>
              </div>
              <textarea
                className="textarea"
                style={{ minHeight: 74 }}
                value={companyDescription}
                onChange={(e) => setCompanyDescription(e.target.value)}
                placeholder="Short description of your services, industry, or target markets..."
              />
            </div>

            {autoFillNote && <div className="muted" style={{ color: 'var(--ok)', marginBottom: 10 }}>{autoFillNote}</div>}

            {extractedTags.length > 0 && (
              <div className="tag-strip">
                {extractedTags.map((t, i) => (
                  <span key={`${t}-${i}`} className="tag-chip">{t}</span>
                ))}
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <button type="button" className="btn btn-sm" onClick={() => setShowMore((v) => !v)}>
                {showMore ? 'Hide details' : 'Customize industry, language & folder'}
              </button>
            </div>

            {showMore && (
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', marginBottom: 14 }}>
                <div className="grid-2">
                  <div className="field">
                    <label>Industry</label>
                    <input className="input" value={companyIndustry} onChange={(e) => setCompanyIndustry(e.target.value)} placeholder="Software & AI" />
                  </div>
                  <div className="field">
                    <label>Website</label>
                    <input className="input" value={companyWebsite} onChange={(e) => setCompanyWebsite(e.target.value)} placeholder="https://example.com" />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label>Services</label>
                    <input className="input" value={services} onChange={(e) => setServices(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Target Markets</label>
                    <input className="input" value={markets} onChange={(e) => setMarkets(e.target.value)} />
                  </div>
                </div>
                <div className="grid-3">
                  <div className="field">
                    <label>Language</label>
                    <select className="select" value={language} onChange={(e) => setLanguage(e.target.value as LanguageCode)}>
                      <option value="en">English</option>
                      <option value="ur">اردو (Urdu)</option>
                      <option value="ur-Latn">Roman Urdu</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Timezone</label>
                    <input className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Contact</label>
                    <input className="input" value={companyContact} onChange={(e) => setCompanyContact(e.target.value)} placeholder="Optional" />
                  </div>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Project Folder (optional)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="input" value={projectDir} onChange={(e) => setProjectDir(e.target.value)} placeholder="Choose folder..." />
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        const d = await window.nexora.workspace.pickDir();
                        if (d) setProjectDir(d);
                      }}
                    >
                      Browse
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button className="btn" disabled={busy} onClick={() => void finishSetup()}>
                Skip & Open App
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={() => void goNext()}>
                Next: Choose AI & Colab →
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <div className="grid-2" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`setup-choice ${setupMode === 'offline' ? 'selected' : ''}`}
                onClick={() => setSetupMode('offline')}
              >
                <strong>Start Offline (Recommended)</strong>
                <span className="muted">Zero setup now · Deterministic local mode ($0)</span>
              </button>
              <button
                type="button"
                className={`setup-choice ${setupMode === 'local_ollama' ? 'selected' : ''}`}
                onClick={() => setSetupMode('local_ollama')}
              >
                <strong>Local Ollama (Loopback Only)</strong>
                <span className="muted">Run local open-weight models on 127.0.0.1</span>
              </button>
              <button
                type="button"
                className={`setup-choice ${setupMode === 'colab' ? 'selected' : ''}`}
                onClick={() => setSetupMode('colab')}
              >
                <strong>Google Colab (Data-Only JSON)</strong>
                <span className="muted">Scoped JSON export/import · Live MCP on HOLD</span>
              </button>
              <button
                type="button"
                className={`setup-choice ${setupMode === 'held_external' ? 'selected' : ''}`}
                onClick={() => setSetupMode('held_external')}
              >
                <strong>External Providers (On HOLD)</strong>
                <span className="muted">Claude, Codex, APIs & T3 disabled in Community Preview</span>
              </button>
            </div>

            {setupMode === 'local_ollama' && (
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', marginBottom: 14 }}>
                <div className="grid-2">
                  <div className="field">
                    <label>Loopback Endpoint</label>
                    <input className="input mono" value={ollamaBaseUrl} onChange={(e) => setOllamaBaseUrl(e.target.value)} placeholder="http://127.0.0.1:11434" />
                  </div>
                  <div className="field">
                    <label>Installed Local Model ID</label>
                    <input className="input mono" value={ollamaModelId} onChange={(e) => setOllamaModelId(e.target.value)} placeholder="qwen2.5:7b" />
                  </div>
                </div>
                <div className="muted" style={{ marginBottom: 10 }}>
                  Loopback URLs only (`127.0.0.1`, `localhost`, `[::1]`). Nexora verifies `/api/show` metadata and blocks `:cloud` aliases; set `OLLAMA_NO_CLOUD=1` on your Ollama server for strict offline operation.
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy || !ollamaModelId.trim()} onClick={() => void handleSaveLocalOllama()}>
                    Add Local Ollama Model
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => onOpenExternal('https://ollama.com/download')}>
                    Ollama Docs ↗
                  </button>
                </div>
              </div>
            )}

            {setupMode === 'held_external' && (
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', marginBottom: 14 }}>
                <strong>External AI Providers Are On HOLD in Community Preview</strong>
                <p className="muted" style={{ margin: '6px 0 8px' }}>
                  Hosted APIs (Gemini, OpenAI, Anthropic, OpenRouter, Groq, DeepSeek), native CLI logins (Claude Code, Codex, Antigravity), T3 MCP, and live Colab MCP are intentionally disabled fail-closed in this build pending provider compliance clearance.
                </p>
                <div className="muted">
                  Storage status: {osEncryptionAvailable ? 'OS-protected keychain available.' : 'Session memory only (keys expire on exit).'} Use Offline Mode or Local Ollama today.
                </div>
              </div>
            )}

            {setupMode === 'colab' && (
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', marginBottom: 14 }}>
                <div className="grid-2">
                  <div className="field">
                    <label>Google Account Email (optional label)</label>
                    <input className="input" value={colabEmail} onChange={(e) => setColabEmail(e.target.value)} placeholder="sample@example.invalid" />
                  </div>
                  <div className="field">
                    <label>Default Heavy-Task Runtime</label>
                    <select className="select" value={colabRuntime} onChange={(e) => setColabRuntime(e.target.value as 'cpu' | 't4' | 'l4')}>
                      <option value="cpu">CPU</option>
                      <option value="t4">Tesla T4 GPU</option>
                      <option value="l4">NVIDIA L4 GPU</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="muted">
                    Live Colab MCP is on <strong>HOLD</strong>. Data-only job JSON export & result import are available in Connections.
                  </span>
                  <button type="button" className="btn btn-sm" onClick={() => onOpenExternal('https://colab.research.google.com/')}>
                    Google Colab ↗
                  </button>
                </div>
              </div>
            )}

            {connMsg && <div className="banner banner-ok" style={{ marginBottom: 12 }}><span>{connMsg}</span></div>}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button className="btn" disabled={busy} onClick={() => setStep(0)}>
                ← Back
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={() => void finishSetup()}>
                Launch Nexora AI →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
