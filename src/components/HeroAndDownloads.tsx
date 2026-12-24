import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Github,
  Monitor,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { ReleasesManifest } from '../data/siteData';

type PlatformKey = 'windows-x64' | 'windows-arm64' | 'macos' | 'linux';

export function detectVisitorPlatform(): PlatformKey {
  if (typeof navigator === 'undefined') return 'windows-x64';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('mac')) return 'macos';
  if (ua.includes('linux') && !ua.includes('android')) return 'linux';
  if (ua.includes('arm64') || ua.includes('aarch64')) return 'windows-arm64';
  return 'windows-x64';
}

export const HeroSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const base = import.meta.env.BASE_URL;
  return (
    <section
      id="home"
      className="relative min-h-[88vh] flex items-center overflow-hidden pt-24 pb-20 border-b border-purple-300/15"
    >
      {/* Pixel-art sunset mountain landscape background */}
      <div className="absolute inset-0 z-0">
        <img
          src={`${base}assets/hero-landscape.jpg`}
          alt="Pixel-art purple, lavender, pink and orange sunset mountain landscape"
          className="w-full h-full object-cover object-center opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#170b2b]/55 via-[#170b2b]/35 to-[#0a0814]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0a0814] via-[#0a0814]/80 to-transparent" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 w-full grid lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-7 text-center lg:text-left"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-panel text-xs font-mono text-purple-100 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>v{manifest.latestVersion}</span>
            <span className="text-purple-300/50">·</span>
            <span className="text-orange-300">{manifest.releaseStatus}</span>
            <span className="text-purple-300/50 hidden sm:inline">·</span>
            <span className="text-purple-200/80 hidden sm:inline">{manifest.releaseDate}</span>
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight sunset-text drop-shadow-sm mb-4">
            Nexora AI
          </h1>
          <p className="text-xl sm:text-2xl font-semibold text-white/95 mb-4 tracking-tight">
            Your AI workforce. One powerful workspace.
          </p>
          <p className="text-base sm:text-lg text-purple-100/85 max-w-xl mx-auto lg:mx-0 mb-8 leading-relaxed">
            Manage AI agents, automate workflows, connect coding tools and monitor model usage from a single workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
            <a
              href="#downloads"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#d8b4fe] via-[#f9a8d4] to-[#fb923c] text-[#0a0814] hover:brightness-110 transition shadow-lg shadow-orange-500/20"
            >
              <Download className="w-4 h-4" />
              Download Desktop
            </a>
            <a
              href="#cli"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm glass-panel text-white hover:border-orange-300/60 transition"
            >
              <Terminal className="w-4 h-4 text-emerald-300" />
              Download CLI
            </a>
            <a
              href="#demo"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm glass-panel text-white hover:border-purple-300/60 transition"
            >
              <Play className="w-4 h-4 text-pink-300" />
              Try Interactive Demo
            </a>
            <a
              href="https://github.com/tatheer583/nexora-downloads"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm bg-white/5 border border-white/15 text-purple-100 hover:bg-white/10 transition"
            >
              <Github className="w-4 h-4" />
              View on GitHub
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-mono text-purple-200/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Local-first SQLite
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Zero auto-sending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              SHA-256 verified releases
            </span>
          </div>
        </motion.div>

        {/* Cute Futuristic Pixel-Art AI Robot Mascot with Red Scarf */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1 }}
          className="lg:col-span-5 flex flex-col items-center"
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative group"
          >
            <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-purple-500/30 via-pink-500/25 to-orange-400/35 blur-2xl opacity-80 group-hover:opacity-100 transition" />
            <div className="relative rounded-3xl p-2 glass-panel sunset-glow">
              <img
                src={`${base}assets/mascot-robot.jpg`}
                alt="Nexora AI futuristic pixel-art robot mascot wearing a red scarf"
                className="w-60 h-60 sm:w-72 sm:h-72 object-cover rounded-2xl pixel-art"
              />
              <div className="mt-2 px-3 py-2 rounded-xl bg-[#0a0814]/80 border border-purple-300/15 flex items-center justify-between text-xs font-mono">
                <span className="text-emerald-300">● Nexora Mascot · Ready</span>
                <span className="text-purple-200/80">13 AI Roles</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export const DownloadsSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const detected = useMemo(() => detectVisitorPlatform(), []);
  const [selected, setSelected] = useState<PlatformKey>(detected);
  const [copiedSha, setCopiedSha] = useState(false);

  const platforms: PlatformKey[] = ['windows-x64', 'windows-arm64', 'macos', 'linux'];
  const active = manifest.desktop[selected];

  const copyChecksum = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // Clipboard blocked in restricted browsers
    }
  };

  return (
    <section id="downloads" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-orange-300">Desktop Application</span>
          <h2 className="text-3xl sm:text-4xl font-bold mt-1 text-white">Download Nexora AI Desktop</h2>
          <p className="text-purple-200/75 mt-2 max-w-2xl">
            Install and launch like a standard desktop app — no developer terminal, Node, Python, Git, or Docker needed.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-panel text-xs font-mono text-purple-100">
          <Monitor className="w-4 h-4 text-orange-300" />
          <span>Detected OS: <strong className="text-white">{manifest.desktop[detected].label}</strong></span>
        </div>
      </div>

      {/* Platform Selector Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {platforms.map((key) => {
          const item = manifest.desktop[key];
          const isSelected = selected === key;
          const isDetected = detected === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                isSelected
                  ? 'bg-[#1b1333] border-orange-400/70 shadow-lg shadow-orange-500/10'
                  : 'glass-panel hover:border-purple-300/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-semibold text-sm text-white">{item.label}</span>
                {isDetected && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-orange-400/20 text-orange-200 border border-orange-400/40">
                    Your OS
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className={item.available ? 'text-emerald-300' : 'text-purple-300/60'}>
                  {item.available ? (item.preview ? 'Preview Ready' : 'Available') : 'Planned'}
                </span>
                <span className="text-purple-200/70">{item.sizeLabel}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Platform Card */}
      <div className="rounded-3xl p-6 sm:p-8 glass-panel">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-2xl font-bold text-white">{active.label}</h3>
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-purple-500/20 text-purple-100 border border-purple-400/30">
                v{manifest.latestVersion}
              </span>
              {active.available && !active.signed && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-200 border border-amber-400/30">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Unsigned Preview Build
                </span>
              )}
              {!active.available && (
                <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-white/10 text-purple-200 border border-white/15">
                  Not Yet Built
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#0a0814]/70 border border-purple-300/10">
                <div className="text-purple-300/60">Release Date</div>
                <div className="text-white mt-0.5">{manifest.releaseDate}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0a0814]/70 border border-purple-300/10">
                <div className="text-purple-300/60">File Size</div>
                <div className="text-white mt-0.5">{active.sizeLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0a0814]/70 border border-purple-300/10">
                <div className="text-purple-300/60">Package</div>
                <div className="text-white mt-0.5 truncate" title={active.fileName || 'Pending'}>
                  {active.fileName || 'Pending build'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-purple-300/70 mb-1">System Requirements</div>
              <p className="text-sm text-purple-100/85">{active.requirements}</p>
            </div>

            {active.sha256 && (
              <div className="p-3.5 rounded-xl bg-[#0a0814]/80 border border-purple-300/15">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-mono text-emerald-300">SHA-256 Checksum</span>
                  <button
                    type="button"
                    onClick={() => void copyChecksum(active.sha256!)}
                    className="inline-flex items-center gap-1 text-xs font-mono text-purple-200 hover:text-white cursor-pointer"
                  >
                    {copiedSha ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSha ? 'Copied' : 'Copy SHA-256'}
                  </button>
                </div>
                <code className="block text-xs font-mono text-purple-100/90 break-all">{active.sha256}</code>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              {active.available && active.downloadUrl ? (
                <a
                  href={active.downloadUrl}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#d8b4fe] via-[#f9a8d4] to-[#fb923c] text-[#0a0814] hover:brightness-110 transition"
                >
                  <Download className="w-4 h-4" />
                  Download {active.fileName}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white/5 border border-white/10 text-purple-200/50 cursor-not-allowed"
                >
                  Installer Not Yet Available for {active.label}
                </button>
              )}
              {active.available && active.secondaryPackage?.downloadUrl && (
                <a
                  href={active.secondaryPackage.downloadUrl}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-white/10 border border-purple-300/30 text-white hover:bg-white/15 transition"
                >
                  <Download className="w-4 h-4" />
                  {active.secondaryPackage.label} ({active.secondaryPackage.sizeLabel})
                </a>
              )}
              <a
                href={manifest.releaseTagUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium bg-white/5 border border-white/15 text-purple-100 hover:bg-white/10 transition"
              >
                <ExternalLink className="w-4 h-4" />
                GitHub Release & Fallback Links
              </a>
              <a
                href={manifest.checksumsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-mono bg-white/5 border border-white/15 text-purple-200 hover:bg-white/10 transition"
              >
                SHA256SUMS.txt
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0a0814]/80 border border-purple-300/15">
            <h4 className="text-sm font-semibold text-white mb-3">Installation Instructions</h4>
            <ol className="space-y-3 text-sm text-purple-100/85 list-decimal list-inside">
              {active.installSteps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">{step}</li>
              ))}
            </ol>
            <div className="mt-5 pt-4 border-t border-purple-300/10 text-xs text-purple-200/75">
              User data is stored outside the install directory so upgrades preserve workspaces and uninstall does not wipe your records.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
