import React, { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, Github, Search, Shield } from 'lucide-react';
import { DOC_ARTICLES, FAQ_ITEMS, type DocArticle, type ReleasesManifest } from '../data/siteData';

export const QuickStartSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const steps = [
    {
      num: '01',
      title: `Install Unsigned v${manifest.latestVersion} Preview or Build Source`,
      detail: `Back up any closed workspace, verify SHA-256 against SHA256SUMS.txt on the unsigned v${manifest.latestVersion} package, or build Desktop/ and CLI/ from the Apache-2.0 source with Node.js >= 24.`,
    },
    {
      num: '02',
      title: 'Configure Offline Engine or Loopback Ollama',
      detail: 'Set up your company profile locally. In the Community Preview source, start offline immediately or opt in to loopback-only Local Ollama (set OLLAMA_NO_CLOUD=1). External AI APIs and subscription CLIs remain on HOLD.',
    },
    {
      num: '03',
      title: 'Run Manual Workflows & Data-Only Colab JSON',
      detail: 'Trigger workflows manually, export/import strictly allowlisted Google Colab JSON jobs (zero .ipynb notebooks; live colab-mcp is on HOLD), and approve every proposal before manual export.',
    },
  ];

  return (
    <section id="quickstart" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08] lazy-section">
      <div className="mb-10">
        <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Getting Started</span>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">Up and running in 30 seconds</h2>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {steps.map((s) => (
          <div key={s.num} className="p-6 rounded-2xl studio-card">
            <div className="text-xs font-mono text-neutral-500 mb-2">{s.num}</div>
            <h3 className="text-base font-semibold text-white mb-2">{s.title}</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">{s.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export const DocsSection: React.FC = () => {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(DOC_ARTICLES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_ARTICLES;
    return DOC_ARTICLES.filter(
      (t: DocArticle) =>
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.body.some((b: string) => b.toLowerCase().includes(q)),
    );
  }, [query]);

  const active = filtered.find((t: DocArticle) => t.id === selectedId) ?? filtered[0] ?? DOC_ARTICLES[0];

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section id="docs" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08] lazy-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Documentation</span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">Guides &amp; Reference</h2>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documentation..."
            aria-label="Search documentation"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0d0d0d] border border-white/[0.12] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
          {filtered.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setSelectedId(topic.id)}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                active.id === topic.id
                  ? 'bg-[#141416] border-white/30 text-white'
                  : 'studio-card text-neutral-400 hover:text-white hover:border-white/20'
              }`}
            >
              <div className="text-[10px] font-mono uppercase text-neutral-500">{topic.category}</div>
              <div className="text-sm font-medium mt-0.5">{topic.title}</div>
            </button>
          ))}
        </div>

        <article className="lg:col-span-8 p-6 sm:p-8 rounded-2xl studio-card space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
            <BookOpen className="w-4 h-4 text-white" />
            <span>{active.category}</span>
          </div>
          <h3 className="text-2xl font-bold tracking-tight text-white">{active.title}</h3>
          <p className="text-sm text-neutral-300">{active.summary}</p>
          <div className="space-y-3 pt-1">
            {active.body.map((para, i) => (
              <p key={i} className="text-sm text-neutral-400 leading-relaxed">{para}</p>
            ))}
          </div>
          {active.code && (
            <div className="mt-4 rounded-xl bg-black border border-white/[0.1] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.08] bg-[#0a0a0a]">
                <span className="text-[11px] font-mono text-neutral-400">Command / Example</span>
                <button
                  type="button"
                  onClick={() => void copyCode(active.id, active.code!)}
                  className="inline-flex items-center gap-1 text-xs font-mono text-neutral-300 hover:text-white cursor-pointer"
                >
                  {copiedId === active.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === active.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-neutral-200 overflow-x-auto">
                <code>{active.code}</code>
              </pre>
            </div>
          )}
        </article>
      </div>
    </section>
  );
};

export const ChangelogAndFaqSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section id="changelog" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08] lazy-section">
      <div className="grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Release History</span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] mt-1 mb-6 text-white">Changelog</h2>
          <div className="space-y-4">
            {manifest.changelog.slice(0, 4).map((rel) => (
              <div key={rel.version} className="p-5 rounded-2xl studio-card">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="font-mono font-bold text-white">v{rel.version}</span>
                  <span className="text-xs font-mono text-neutral-400">{rel.date} · {rel.status}</span>
                </div>
                <ul className="space-y-2 text-xs text-neutral-300 list-disc list-inside">
                  {rel.highlights.map((h, i) => (
                    <li key={i} className="leading-relaxed">{h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div id="faq" className="lg:col-span-7">
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">FAQ</span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] mt-1 mb-6 text-white">Common Questions</h2>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="rounded-xl studio-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 p-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-medium text-white">{item.q}</span>
                    <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-sm text-neutral-400 leading-relaxed border-t border-white/[0.06] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export const Footer: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  return (
    <footer className="py-12 max-w-6xl mx-auto px-4 sm:px-6 text-xs text-neutral-400">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-lg bg-white text-black font-extrabold inline-flex items-center justify-center text-sm">
            N
          </span>
          <div>
            <div className="text-white font-semibold">{manifest.product} · {manifest.company}</div>
            <div className="text-neutral-500 mt-0.5">Operated by Muhammad Tatheer (Pakistan) · Scoped Apache-2.0 Community Source (Desktop/, CLI/, 11 docs)</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono">
          <a href={manifest.releasesUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1.5">
            <Github className="w-3.5 h-3.5" /> Releases
          </a>
          <a href={`${import.meta.env.BASE_URL}releases.json`} className="hover:text-white">releases.json</a>
          <a href={`${import.meta.env.BASE_URL}community-manifest.json`} className="hover:text-white">community-manifest.json</a>
          <a href={`${import.meta.env.BASE_URL}update-manifest.json`} className="hover:text-white">update-manifest.json (legacy)</a>
          <a
            href="https://github.com/tatheer583/nexora-downloads/blob/main/COMMUNITY_LICENSE_SCOPE.md"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            License Scope
          </a>
          <a
            href="https://github.com/tatheer583/nexora-downloads/blob/main/TRADEMARKS.md"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            Trademarks
          </a>
          <a
            href="https://github.com/tatheer583/nexora-downloads/blob/main/SECURITY.md"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white inline-flex items-center gap-1"
          >
            <Shield className="w-3.5 h-3.5" /> Security
          </a>
          <a
            href="https://github.com/tatheer583/nexora-downloads/blob/main/PRIVACY.md"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            Privacy
          </a>
        </div>
      </div>
    </footer>
  );
};
