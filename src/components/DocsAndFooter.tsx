import React, { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, Github, Lock, Search, Shield } from 'lucide-react';
import { DOC_ARTICLES, FAQ_ITEMS, type ReleasesManifest } from '../data/siteData';

export const QuickStartSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => (
  <section id="quickstart" className="py-16 max-w-6xl mx-auto px-4 sm:px-6">
    <div className="rounded-3xl p-6 sm:p-8 glass-panel">
      <span className="text-xs font-mono uppercase tracking-widest text-emerald-300">Quick Start</span>
      <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 mb-6">Up and Running in 3 Steps</h2>
      <div className="grid md:grid-cols-3 gap-5">
        <div className="p-5 rounded-2xl bg-[#0a0814]/80 border border-purple-300/15">
          <div className="text-xs font-mono text-orange-300 mb-2">STEP 01</div>
          <h3 className="font-semibold text-white mb-1.5">Install Desktop or CLI</h3>
          <p className="text-sm text-purple-200/80">
            Run <span className="font-mono text-xs text-purple-100">{manifest.desktop['windows-x64'].fileName}</span> on Windows x64, or install Nexora CLI via PowerShell/Bash with automatic SHA-256 verification.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#0a0814]/80 border border-purple-300/15">
          <div className="text-xs font-mono text-pink-300 mb-2">STEP 02</div>
          <h3 className="font-semibold text-white mb-1.5">Complete One-Time Setup</h3>
          <p className="text-sm text-purple-200/80">
            Set your workspace name, timezone (<span className="font-mono text-xs">Asia/Karachi</span> default), and budgets. Skip optional connectors or link T3 Code, Antigravity, and Google Colab.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#0a0814]/80 border border-purple-300/15">
          <div className="text-xs font-mono text-emerald-300 mb-2">STEP 03</div>
          <h3 className="font-semibold text-white mb-1.5">Run, Inspect & Approve</h3>
          <p className="text-sm text-purple-200/80">
            Launch the offline demo workflow or your own instruction, watch real step status and token accounting, and approve drafts manually before any external action.
          </p>
        </div>
      </div>
    </div>
  </section>
);

export const DocsSection: React.FC = () => {
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(DOC_ARTICLES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_ARTICLES;
    return DOC_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.body.some((p) => p.toLowerCase().includes(q)) ||
        (a.code && a.code.toLowerCase().includes(q)),
    );
  }, [query]);

  const current = filtered.find((a) => a.id === activeId) || filtered[0] || null;

  const copyCode = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section id="docs" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-purple-300">Documentation</span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-1 text-white">Complete Setup & Operations Docs</h2>
          <p className="text-purple-200/75 mt-2">Search across all 13 guides with copyable commands.</p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-purple-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documentation (e.g. Colab, tokens)..."
            aria-label="Search documentation"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#130e24] border border-purple-300/25 text-sm text-white placeholder:text-purple-300/50 focus:outline-none focus:border-orange-300/70"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <nav aria-label="Documentation topics" className="lg:col-span-4 rounded-2xl p-3 glass-panel max-h-[520px] overflow-y-auto space-y-1">
          {filtered.length === 0 && (
            <div className="p-4 text-sm text-purple-300/70">No documentation topics matched "{query}".</div>
          )}
          {filtered.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveId(doc.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-between gap-2 ${
                current?.id === doc.id
                  ? 'bg-purple-500/25 text-white border border-purple-300/40 font-semibold'
                  : 'text-purple-200/80 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <span>{doc.title}</span>
              <span className="text-[10px] font-mono text-purple-300/60">{doc.category}</span>
            </button>
          ))}
        </nav>

        <article className="lg:col-span-8 rounded-2xl p-6 sm:p-8 glass-panel min-h-[340px]">
          {current ? (
            <>
              <div className="flex items-center gap-2 text-xs font-mono text-orange-300 mb-2">
                <BookOpen className="w-4 h-4" />
                <span>{current.category}</span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">{current.title}</h3>
              <p className="text-sm text-purple-200/80 mb-5">{current.summary}</p>
              <div className="space-y-4 text-sm sm:text-base text-purple-100/90 leading-relaxed">
                {current.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              {current.code && (
                <div className="mt-6 rounded-xl bg-[#07050f] border border-purple-300/20 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2 bg-[#130e24] border-b border-purple-300/15 text-xs font-mono text-purple-300">
                    <span>Command</span>
                    <button
                      type="button"
                      onClick={() => void copyCode(current.id, current.code!)}
                      className="inline-flex items-center gap-1 text-purple-100 hover:text-white cursor-pointer"
                    >
                      {copiedId === current.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === current.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-4 text-xs sm:text-sm font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap">{current.code}</pre>
                </div>
              )}
            </>
          ) : (
            <p className="text-purple-200/75">Select a topic or clear your search filter to view documentation.</p>
          )}
        </article>
      </div>
    </section>
  );
};

export const ChangelogAndFaqSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      <section id="changelog" className="py-16 border-t border-purple-300/10 bg-[#0d0a1a]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <span className="text-xs font-mono uppercase tracking-widest text-pink-300">Release History</span>
          <h2 className="text-3xl font-bold text-white mt-1 mb-8">Changelog</h2>
          <div className="space-y-4">
            {manifest.changelog.map((rel) => (
              <div key={rel.version} className="rounded-2xl p-6 glass-panel">
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <span className="text-xl font-bold text-white font-mono">v{rel.version}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-amber-500/15 text-amber-200 border border-amber-400/30">
                    {rel.status}
                  </span>
                  <span className="text-xs font-mono text-purple-300/70">{rel.date}</span>
                </div>
                <ul className="space-y-2 text-sm text-purple-100/85 list-disc list-inside">
                  {rel.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
        <span className="text-xs font-mono uppercase tracking-widest text-orange-300">FAQ</span>
        <h2 className="text-3xl font-bold text-white mt-1 mb-8">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="rounded-2xl glass-panel overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-semibold text-white text-sm sm:text-base">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-purple-300 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm text-purple-100/80 leading-relaxed border-t border-purple-300/10 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Privacy Policy & Security Reporting */}
        <div id="privacy" className="grid md:grid-cols-2 gap-6 mt-14">
          <div className="rounded-2xl p-6 glass-panel">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-mono uppercase tracking-wider mb-2">
              <Lock className="w-4 h-4" />
              Privacy Policy
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Local-First Privacy & Zero Telemetry</h3>
            <p className="text-sm text-purple-100/80 leading-relaxed">
              This documentation site uses zero tracking cookies, zero analytics beacons, and collects zero personal information. Nexora AI Desktop and CLI store workspaces, leads, approvals, and usage ledgers locally in your OS app-data SQLite database and protect API tokens with Windows DPAPI <code className="font-mono text-xs">safeStorage</code>.
            </p>
          </div>

          <div id="security" className="rounded-2xl p-6 glass-panel">
            <div className="flex items-center gap-2 text-orange-300 text-xs font-mono uppercase tracking-wider mb-2">
              <Shield className="w-4 h-4" />
              Security Reporting
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Responsible Disclosure</h3>
            <p className="text-sm text-purple-100/80 leading-relaxed">
              Found a vulnerability in Nexora AI Desktop, Nexora CLI, or release packaging? Report it privately via GitHub Security Advisories on{' '}
              <a
                href="https://github.com/tatheer583/nexora-downloads/security/advisories"
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-300 underline underline-offset-2"
              >
                tatheer583/nexora-downloads
              </a>
              . Always verify downloaded binaries against published <code className="font-mono text-xs">SHA256SUMS.txt</code> before installation.
            </p>
          </div>
        </div>
      </section>
    </>
  );
};

export const Footer: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => (
  <footer className="border-t border-purple-300/15 bg-[#07050f] py-12">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="Nexora AI Logo" className="w-8 h-8 rounded-lg" />
        <div>
          <div className="font-bold text-white text-sm">Nexora AI · Nexora Digital Labs</div>
          <div className="text-xs text-purple-300/70">Local-first AI workforce & multi-agent orchestration</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-purple-200/80">
        <a href="#downloads" className="hover:text-white">Downloads</a>
        <a href="#cli" className="hover:text-white">CLI</a>
        <a href="#docs" className="hover:text-white">Documentation</a>
        <a href="#privacy" className="hover:text-white">Privacy</a>
        <a href="#security" className="hover:text-white">Security</a>
        <a href={manifest.releasesUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white">
          <Github className="w-3.5 h-3.5" /> Releases
        </a>
      </div>
    </div>
  </footer>
);
