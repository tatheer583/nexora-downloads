import React, { useState } from 'react';
import { Check, Copy, Download, Sparkles, Terminal } from 'lucide-react';
import { CLI_COMMANDS, PRODUCT_FEATURES, type ReleasesManifest } from '../data/siteData';

type CliTab = 'powershell' | 'macos' | 'linux' | 'npm';

export const CliSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const [tab, setTab] = useState<CliTab>('powershell');
  const [activeCmd, setActiveCmd] = useState(0);
  const [copied, setCopied] = useState(false);

  const installSnippets: Record<CliTab, { label: string; cmd: string; note: string; available: boolean }> = {
    powershell: {
      label: 'Windows PowerShell',
      cmd: manifest.cli.installScripts.powershell,
      note: `Downloads ${manifest.cli.windowsZip.fileName} (${manifest.cli.windowsZip.sizeLabel}), verifies SHA-256, installs to %LOCALAPPDATA%\\NexoraCLI, and checks Node >= 22.14.`,
      available: true,
    },
    macos: {
      label: 'macOS Terminal',
      cmd: manifest.cli.installScripts.bash,
      note: `Downloads ${manifest.cli.unixTarball.fileName} (${manifest.cli.unixTarball.sizeLabel}), verifies SHA-256 via shasum, and symlinks ~/.local/bin/nexora.`,
      available: true,
    },
    linux: {
      label: 'Linux Terminal',
      cmd: manifest.cli.installScripts.bash,
      note: `Downloads ${manifest.cli.unixTarball.fileName} (${manifest.cli.unixTarball.sizeLabel}), verifies SHA-256 via sha256sum, and symlinks ~/.local/bin/nexora.`,
      available: true,
    },
    npm: {
      label: 'npm',
      cmd: '# Not yet published to the npm registry.\n# Install the SHA-256 verified archive from GitHub Releases using PowerShell or Terminal.',
      note: 'Nexora CLI is distributed via signed-hash GitHub Releases first. We never advertise an unpublished npm package as available.',
      available: false,
    },
  };

  const current = installSnippets[tab];

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section id="cli" className="py-20 border-t border-purple-300/10 bg-[#0d0a1a]/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-10">
          <span className="text-xs font-mono uppercase tracking-widest text-emerald-300">Command-Line Interface</span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-1 text-white">Nexora CLI</h2>
          <p className="text-purple-200/75 mt-2 max-w-2xl">
            Operate the exact same local SQLite workspace, AI employees, diagnostics, and usage accounting ledger directly from your terminal. Every command listed below is implemented and tested.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Terminal Installer Card */}
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-purple-300/20 bg-[#07050f] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-[#130e24] border-b border-purple-300/15 flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-400/80" />
                <span className="w-3 h-3 rounded-full bg-amber-400/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-400/80" />
              </div>
              <div className="flex gap-1 flex-wrap">
                {(['powershell', 'macos', 'linux', 'npm'] as CliTab[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTab(k)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono transition cursor-pointer ${
                      tab === k
                        ? 'bg-purple-500/30 text-white border border-purple-400/50'
                        : 'text-purple-300/70 hover:text-white'
                    }`}
                  >
                    {installSnippets[k].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 font-mono text-sm">
              <div className="flex items-start justify-between gap-3 bg-[#100b1e] p-4 rounded-xl border border-purple-300/15">
                <pre className="text-emerald-300 whitespace-pre-wrap break-all m-0 text-xs sm:text-sm leading-relaxed">
                  {current.cmd}
                </pre>
                {current.available && (
                  <button
                    type="button"
                    onClick={() => void copyText(current.cmd)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                    aria-label="Copy install command"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
              <p className="text-xs text-purple-200/75 mt-3 font-sans leading-relaxed">{current.note}</p>

              <div className="mt-4 pt-4 border-t border-purple-300/10 flex flex-wrap gap-2 text-xs">
                <a
                  href={manifest.cli.windowsZip.downloadUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-purple-100 hover:bg-white/10"
                >
                  <Download className="w-3.5 h-3.5 text-orange-300" />
                  Windows .zip ({manifest.cli.windowsZip.sizeLabel})
                </a>
                <a
                  href={manifest.cli.unixTarball.downloadUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-purple-100 hover:bg-white/10"
                >
                  <Download className="w-3.5 h-3.5 text-purple-300" />
                  macOS / Linux .tar.gz ({manifest.cli.unixTarball.sizeLabel})
                </a>
              </div>
              <div className="mt-3 text-[11px] text-purple-300/60 break-all">
                ZIP SHA-256: {manifest.cli.windowsZip.sha256}
              </div>
            </div>
          </div>

          {/* Implemented & Tested CLI Command Explorer */}
          <div className="lg:col-span-6 rounded-2xl p-5 glass-panel">
            <div className="flex items-center gap-2 mb-3">
              <Terminal className="w-4 h-4 text-orange-300" />
              <h3 className="font-semibold text-white text-sm">Tested Commands (Click to inspect sample output)</h3>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {CLI_COMMANDS.map((c, idx) => (
                <button
                  key={c.cmd}
                  type="button"
                  onClick={() => setActiveCmd(idx)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                    activeCmd === idx
                      ? 'bg-orange-400/20 border-orange-300/60 text-orange-100'
                      : 'bg-[#0a0814]/70 border-purple-300/15 text-purple-200 hover:border-purple-300/40'
                  }`}
                >
                  {c.cmd}
                </button>
              ))}
            </div>
            <p className="text-sm text-purple-100/85 mb-3">{CLI_COMMANDS[activeCmd].summary}</p>
            <pre className="p-4 rounded-xl bg-[#07050f] border border-purple-300/15 text-xs font-mono text-purple-100/90 whitespace-pre-wrap overflow-x-auto leading-relaxed">
              <span className="text-orange-300">$ {CLI_COMMANDS[activeCmd].cmd}</span>
              {'\n'}
              {CLI_COMMANDS[activeCmd].sampleOutput}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};

export const FeaturesSection: React.FC = () => {
  const [filter, setFilter] = useState<'All' | 'Implemented' | 'Optional / Policy-Gated'>('All');
  const shown = PRODUCT_FEATURES.filter((f) => filter === 'All' || f.status === filter);

  return (
    <section id="features" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-pink-300">Capabilities</span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-1 text-white">Built for Real AI Operations</h2>
          <p className="text-purple-200/75 mt-2 max-w-2xl">
            Every capability is transparently labeled — separating implemented, tested functionality from optional policy-gated or planned items.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {(['All', 'Implemented', 'Optional / Policy-Gated'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer transition ${
                filter === tab
                  ? 'bg-purple-500/25 border-purple-300/60 text-white'
                  : 'glass-panel text-purple-200/80 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {shown.map((feat) => (
          <div key={feat.title} className="p-5 rounded-2xl glass-panel hover:border-purple-300/35 transition flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-mono text-purple-300/75">{feat.category}</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                  feat.status === 'Implemented'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                    : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                {feat.status}
              </span>
            </div>
            <h3 className="font-semibold text-white text-base mb-1.5">{feat.title}</h3>
            <p className="text-xs text-purple-100/75 leading-relaxed">{feat.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
