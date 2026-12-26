import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Cloud,
  Copy,
  Download,
  Lock,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Workflow,
  Zap,
} from 'lucide-react';
import { CLI_COMMANDS, PRODUCT_FEATURES, type ReleasesManifest } from '../data/siteData';

type CliTab = 'windows' | 'linux' | 'macos' | 'npm';

export const CliSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const [tab, setTab] = useState<CliTab>('windows');
  const [copied, setCopied] = useState(false);

  const installSnippet =
    tab === 'windows'
      ? manifest.cli.installScripts.powershell
      : tab === 'macos' || tab === 'linux'
        ? manifest.cli.installScripts.bash
        : '# Not yet published to npm — use the verified release script or direct archive below';

  const copyCommand = async () => {
    if (tab === 'npm') return;
    try {
      await navigator.clipboard.writeText(installSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section id="cli" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Command Line Interface</span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">Nexora CLI</h2>
          <p className="text-neutral-400 mt-2 max-w-2xl text-sm sm:text-base">
            Fast terminal control for Windows, Linux, and macOS (zero FFmpeg or npm runtime dependencies). The SHA-256 verified install scripts below install Community Preview{' '}
            <code className="text-white">v{manifest.cli.version}</code> with offline workflows, optional uncertified loopback Ollama, data-only Colab JSON (<code className="text-white">nexora colab</code>), and offline manifest checks (<code className="text-white">nexora update --check --manifest ./community-manifest.json</code>, with live <code className="text-white">--apply</code> on <code className="text-amber-300">HOLD</code>).
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-lg studio-card text-xs font-mono text-neutral-300">
          Requires {manifest.cli.nodeRequirement}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl studio-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.08] bg-[#0a0a0a]">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'windows', label: 'Windows PowerShell' },
                  { id: 'linux', label: 'Linux' },
                  { id: 'macos', label: 'macOS' },
                  { id: 'npm', label: 'npm' },
                ] as Array<{ id: CliTab; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition cursor-pointer ${
                    tab === item.id
                      ? 'bg-white text-black font-semibold'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {tab !== 'npm' && (
              <button
                type="button"
                onClick={() => void copyCommand()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-white/[0.08] text-white hover:bg-white/[0.16] transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>

          <div className="p-5 bg-black font-mono text-xs sm:text-sm space-y-4">
            <div>
              <div className="text-neutral-500 text-[11px] mb-1.5">
                {tab === 'npm' ? 'NPM REGISTRY STATUS' : 'VERIFIED ONE-LINE INSTALL (SHA-256 CHECKED)'}
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0a0a0a] border border-white/[0.08] text-white overflow-x-auto">
                <code>{installSnippet}</code>
              </pre>
            </div>

            {tab === 'npm' && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-sans">
                <strong>Honest Status:</strong> Nexora CLI is not yet published to the public npm registry. Install it directly via the verified Windows PowerShell or Linux/macOS Bash script above.
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <a
                href={manifest.cli.windowsZip.downloadUrl}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0d0d0d] border border-white/[0.1] hover:border-white/30 transition"
              >
                <div>
                  <div className="text-white text-xs font-semibold">Windows CLI (.zip)</div>
                  <div className="text-[11px] text-neutral-400">{manifest.cli.windowsZip.sizeLabel}</div>
                </div>
                <Download className="w-4 h-4 text-white" />
              </a>
              <a
                href={manifest.cli.unixTarball.downloadUrl}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0d0d0d] border border-white/[0.1] hover:border-white/30 transition"
              >
                <div>
                  <div className="text-white text-xs font-semibold">Linux / macOS CLI (.tar.gz)</div>
                  <div className="text-[11px] text-neutral-400">{manifest.cli.unixTarball.sizeLabel}</div>
                </div>
                <Download className="w-4 h-4 text-white" />
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl p-5 studio-card">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-white" />
              <h3 className="text-sm font-semibold text-white">Community Preview CLI Commands</h3>
            </div>
            <span className="text-[10px] font-mono text-neutral-400">Apache-2.0 source</span>
          </div>
          <div className="space-y-2">
            {CLI_COMMANDS.map((item) => (
              <div key={item.cmd} className="p-2.5 rounded-xl bg-black border border-white/[0.08]">
                <code className="text-xs font-mono text-white block">{item.cmd}</code>
                <div className="text-xs text-neutral-400 mt-0.5">{item.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const ICON_MAP = [Bot, Workflow, ShieldCheck, Activity, Cloud, Lock, Zap, RefreshCw];

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08] lazy-section">
      <div className="max-w-2xl mb-12">
        <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Community Preview Source Posture</span>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">
          Engineered for privacy, auditability, and honest scope
        </h2>
        <p className="text-neutral-400 mt-2 text-sm sm:text-base">
          Tags below reflect the <strong>Apache-2.0 Community Preview v1.0.1-preview.9</strong> source and packages (<code className="text-white">Desktop/</code> &amp; <code className="text-white">CLI/</code>), distinct from earlier historical <code className="text-white">v1.0.0-preview.8</code> archives.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {PRODUCT_FEATURES.map((feat, idx) => {
          const Icon = ICON_MAP[idx % ICON_MAP.length];
          const isReady = feat.status === 'Implemented';
          const isHeld = feat.status === 'On HOLD (Community Source)';
          return (
            <div key={feat.title} className="p-5 rounded-2xl studio-card hover:border-white/[0.2] transition flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="p-2 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white">
                  <Icon className="w-4 h-4" />
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    isReady
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : isHeld
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-white/[0.04] text-neutral-300 border-white/[0.14]'
                  }`}
                >
                  {feat.status}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-white mb-1.5">{feat.title}</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">{feat.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};
