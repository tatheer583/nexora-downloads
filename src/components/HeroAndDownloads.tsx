import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { ReleasesManifest } from '../data/siteData';

export type PlatformKey = 'windows-x64' | 'linux' | 'windows-arm64' | 'macos';

export function detectVisitorPlatform(): PlatformKey {
  if (typeof navigator === 'undefined') return 'windows-x64';
  const ua = `${navigator.userAgent} ${(navigator as unknown as { platform?: string }).platform || ''}`.toLowerCase();
  if (ua.includes('mac')) return 'macos';
  if (ua.includes('linux') && !ua.includes('android')) return 'linux';
  if (ua.includes('arm64') || ua.includes('aarch64')) return 'windows-arm64';
  return 'windows-x64';
}

const PREVIEW_TABS = [
  { id: 'workspace', label: 'Clean Chat (preview.8)', file: 'screenshots/desktop-workspace-chat.png', caption: 'Screenshot from the existing v1.0.0-preview.8 build: local-first pure-black workspace with workflow routing and approval gates.' },
  { id: 'models', label: 'AI Models (HOLD in source)', file: 'screenshots/desktop-models-hub.png', caption: 'Screenshot from existing v1.0.0-preview.8. In the new Apache-2.0 Community Preview source, external APIs & subscription CLIs (Claude Code, Codex, Gemini, OpenAI, Anthropic, custom endpoints, Antigravity, T3) fail closed (HOLD); offline engine and optional loopback Local Ollama are available.' },
  { id: 'colab', label: 'Google Colab (JSON-only in source)', file: 'screenshots/desktop-colab-mcp.png', caption: 'Screenshot from existing v1.0.0-preview.8. In the new Apache-2.0 Community Preview source, live colab-mcp subprocess execution is on HOLD — only data-only JSON job export/import (zero .ipynb notebooks) is enabled.' },
  { id: 'onboarding', label: 'Setup Wizard (preview.8)', file: 'screenshots/desktop-onboarding.png', caption: 'Screenshot from existing v1.0.0-preview.8. The Community Preview source guides offline setup and optional loopback Local Ollama while disclosing held external providers.' },
  { id: 'workflow', label: 'Workflows (preview.8)', file: 'screenshots/desktop-workflow.png', caption: 'Guided workflow templates, manual run inspector, and immutable version-bound owner approvals (zero auto-send).' },
  { id: 'security', label: 'Security (preview.8)', file: 'screenshots/desktop-security-updates.png', caption: 'Screenshot from existing v1.0.0-preview.8. The Community Preview source keeps strict Electron sandboxing, CSP, and OS credential protection; live auto-update downloads are on HOLD (offline manifest inspection only).' },
] as const;

export const HeroSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const baseUrl = import.meta.env.BASE_URL;
  const detected = useMemo(() => detectVisitorPlatform(), []);
  const primaryPlatform: PlatformKey = manifest.desktop[detected]?.available ? detected : 'windows-x64';
  const primaryAsset = manifest.desktop[primaryPlatform];
  const [activeShot, setActiveShot] = useState<(typeof PREVIEW_TABS)[number]['id']>('workspace');
  const [copiedCli, setCopiedCli] = useState(false);

  const cliOneLiner =
    detected === 'linux' || detected === 'macos'
      ? manifest.cli.installScripts.bash
      : manifest.cli.installScripts.powershell;

  const currentShot = PREVIEW_TABS.find((t) => t.id === activeShot) ?? PREVIEW_TABS[0];

  const copyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliOneLiner);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section id="home" className="relative pt-28 pb-20 border-b border-white/[0.08] studio-grid-bg overflow-hidden">
      <div className="absolute inset-0 studio-hero-glow pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/[0.12] bg-[#0a0a0a] text-xs font-mono text-neutral-300 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Unsigned Community Preview v{manifest.latestVersion} · Manual Install Only · Apache-2.0 Source</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.04em] leading-[1.03] text-white">
            Local-first workspace to manage your AI workforce.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-neutral-400 max-w-2xl mx-auto leading-relaxed">
            Built for Windows, Linux, and your terminal from the reviewed <strong className="text-neutral-200">Apache-2.0 Community Preview source</strong> (<code className="text-neutral-200">Desktop/</code>, <code className="text-neutral-200">CLI/</code>).
            Download unsigned <strong className="text-neutral-200">v{manifest.latestVersion}</strong> packages with SHA-256 verification and LGPL-2.1 FFmpeg corresponding source —
            featuring human approvals, data-only Colab JSON exchange, optional uncertified loopback Ollama, disabled live auto-updates, and external providers on <code className="text-amber-300">HOLD</code>.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {primaryAsset?.available && primaryAsset.downloadUrl ? (
              <a
                href={primaryAsset.downloadUrl}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-white text-black hover:bg-neutral-200 transition"
              >
                <Download className="w-4 h-4" />
                Download for {primaryAsset.label}
              </a>
            ) : (
              <a
                href="#downloads"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-white text-black hover:bg-neutral-200 transition"
              >
                <Download className="w-4 h-4" />
                Download Nexora AI
              </a>
            )}
            <a
              href="#downloads"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-sm border border-white/[0.14] bg-[#0d0d0d] text-white hover:bg-white/[0.08] transition"
            >
              <Monitor className="w-4 h-4 text-neutral-400" />
              Windows &amp; Linux
            </a>
            <a
              href={manifest.releaseTagUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-sm border border-white/[0.14] bg-[#0d0d0d] text-neutral-200 hover:bg-white/[0.08] hover:text-white transition"
            >
              <ExternalLink className="w-4 h-4 text-neutral-400" />
              Release Notes
            </a>
          </div>

          {/* Instant 1-Click CLI Copy Bar */}
          <div className="mt-5 inline-flex items-center gap-3 px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#0a0a0a] max-w-full">
            <Terminal className="w-4 h-4 text-neutral-400 shrink-0" />
            <code className="text-xs font-mono text-neutral-200 truncate">{cliOneLiner}</code>
            <button
              type="button"
              onClick={() => void copyCli()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono bg-white/[0.08] hover:bg-white/[0.15] text-white transition cursor-pointer shrink-0"
            >
              {copiedCli ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCli ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Real Desktop App Interactive Showcase */}
        <div className="mt-14 max-w-5xl mx-auto">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            {PREVIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveShot(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer border ${
                  activeShot === tab.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-[#0a0a0a] text-neutral-400 border-white/[0.1] hover:text-white hover:border-white/[0.22]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl overflow-hidden border border-white/[0.14] bg-[#0a0a0a] shadow-2xl shadow-black">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] bg-[#0d0d0d]">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
              </div>
              <span className="text-[11px] font-mono text-neutral-400">
                Nexora AI Desktop · UI Reference (v1.0.0-preview.8) · {currentShot.label}
              </span>
              <span className="text-[11px] font-mono text-emerald-400">Pure Black UI</span>
            </div>
            <div className="bg-black">
              <img
                src={`${baseUrl}${currentShot.file}`}
                alt={`Nexora AI Desktop — ${currentShot.label}`}
                width={1280}
                height={800}
                decoding="async"
                className="w-full h-auto block"
              />
            </div>
            <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0a0a0a] text-xs text-neutral-400 flex flex-wrap items-center justify-between gap-2">
              <span>{currentShot.caption}</span>
              <span className="font-mono text-neutral-500">Captured from earlier v1.0.0-preview.8 build</span>
            </div>
          </div>
        </div>

        {/* Minimal Platform & Scope Strip */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl mx-auto">
          {[
            { title: `v${manifest.latestVersion} Prerelease`, sub: 'Unsigned · Manual install' },
            { title: 'Apache-2.0 Source', sub: 'Desktop/, CLI/ & 11 docs' },
            { title: 'Providers on HOLD', sub: 'Offline + uncertified Ollama' },
            { title: 'Colab JSON Only', sub: 'Zero .ipynb · Auto-update off' },
          ].map((item) => (
            <div key={item.title} className="p-4 rounded-xl studio-card text-center">
              <div className="text-sm font-semibold text-white">{item.title}</div>
              <div className="text-xs font-mono text-neutral-400 mt-1">{item.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const DownloadsSection: React.FC<{ manifest: ReleasesManifest }> = ({ manifest }) => {
  const detected = useMemo(() => detectVisitorPlatform(), []);
  const [selected, setSelected] = useState<PlatformKey>(
    manifest.desktop[detected]?.available ? detected : 'windows-x64',
  );
  const [copiedSha, setCopiedSha] = useState(false);

  const platforms: PlatformKey[] = ['windows-x64', 'linux', 'windows-arm64', 'macos'];
  const active = manifest.desktop[selected];

  const copyChecksum = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <section id="downloads" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Unsigned Community Prerelease · Manual Install Only</span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">
            Download Community Preview v{manifest.latestVersion}
          </h2>
          <p className="text-neutral-400 mt-2 max-w-2xl text-sm sm:text-base">
            Built from the reviewed Apache-2.0 community source tree (<code className="text-white">Desktop/</code>, <code className="text-white">CLI/</code>). Always verify SHA-256 checksums against <code className="text-white">SHA256SUMS.txt</code> (integrity only, not publisher identity) and back up your closed workspace before upgrading. Live automatic updates remain disabled.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl studio-card text-xs font-mono text-neutral-300">
          <Monitor className="w-4 h-4 text-white" />
          <span>Detected OS: <strong className="text-white">{manifest.desktop[detected].label}</strong></span>
        </div>
      </div>

      {/* Explicit Licensing, FFmpeg Source & Disclosed Limitations Banner */}
      <div className="mb-6 grid md:grid-cols-2 gap-3.5 text-xs">
        <div className="p-4 rounded-xl bg-[#0d0d0d] border border-white/[0.12] space-y-2">
          <div className="font-mono uppercase tracking-wider text-neutral-200 font-semibold">
            Source License, Notices &amp; LGPL-2.1 FFmpeg Source
          </div>
          <p className="text-neutral-400 leading-relaxed">
            First-party community source is under <a href="https://github.com/tatheer583/nexora-downloads/blob/v1.0.1-preview.9/COMMUNITY_LICENSE_SCOPE.md" target="_blank" rel="noopener noreferrer" className="underline text-white hover:text-neutral-200">Apache-2.0</a>; third-party software retains its own licenses (<a href={manifest.ffmpegNotice?.noticesUrl || 'https://github.com/tatheer583/nexora-downloads/blob/v1.0.1-preview.9/THIRD_PARTY_NOTICES.md'} target="_blank" rel="noopener noreferrer" className="underline text-white hover:text-neutral-200">THIRD_PARTY_NOTICES.md</a> · <a href="https://github.com/tatheer583/nexora-downloads/blob/v1.0.1-preview.9/sbom-community.json" target="_blank" rel="noopener noreferrer" className="underline text-white hover:text-neutral-200">SBOM</a>).
            Desktop dynamically links official non-proprietary Chromium FFmpeg under <a href={manifest.ffmpegNotice?.lgplUrl || 'https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html'} target="_blank" rel="noopener noreferrer" className="underline text-white hover:text-neutral-200">GNU LGPL v2.1+</a>; matching source archive:{' '}
            {manifest.ffmpegNotice ? (
              <a href={manifest.ffmpegNotice.sourceArchiveUrl} className="underline text-emerald-300 hover:text-emerald-200 break-all">
                {manifest.ffmpegNotice.sourceArchive} ({manifest.ffmpegNotice.sourceArchiveSizeLabel})
              </a>
            ) : (
              <code className="text-neutral-200">ffmpeg-source-electron-v45.8.2-chromium-9db86ce5.tar.gz</code>
            )}. Standalone CLI bundles no FFmpeg.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-amber-500/[0.06] border border-amber-500/30 space-y-2">
          <div className="font-mono uppercase tracking-wider text-amber-300 font-semibold">
            Disclosed Preview Limitations &amp; Scope
          </div>
          <p className="text-neutral-300 leading-relaxed">
            Windows packages are <strong>unsigned</strong> (SmartScreen may warn or block; Windows portable ZIP is not published). Hosted Windows x64 and Ubuntu 22.04 x64 acceptance passed; <strong>physical interactive Windows installation, physical Linux desktops, Wayland, and KDE KWallet remain unverified</strong>. Optional loopback Local Ollama is <strong>uncertified</strong> (<code className="text-white">OLLAMA_NO_CLOUD=1</code>). External AI providers remain on <strong>HOLD</strong>, Google Colab is <strong>JSON-only</strong>, and live automatic updates remain disabled (legacy <code className="text-white">update-manifest.json</code> stays on <code className="text-white">preview.8</code>).
          </p>
        </div>
      </div>

      {/* Platform Tabs */}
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
              className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                isSelected
                  ? 'bg-[#141416] border-white/40'
                  : 'studio-card hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-semibold text-sm text-white">{item.label}</span>
                {isDetected && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white text-black font-semibold">
                    Your OS
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className={item.available ? 'text-emerald-400' : 'text-neutral-500'}>
                  {item.available ? 'Available' : 'Planned'}
                </span>
                <span className="text-neutral-400">{item.sizeLabel}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Platform Card */}
      <div className="rounded-2xl p-6 sm:p-8 studio-card">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-2xl font-bold tracking-tight text-white">{active.label}</h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-white/[0.08] text-white border border-white/[0.12]">
                v{manifest.latestVersion}
              </span>
              {active.available && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-white/[0.06] text-neutral-200 border border-white/[0.14]">
                  <RefreshCw className="w-3 h-3" />
                  Manual Install Only
                </span>
              )}
              {active.available && !active.signed && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  <ShieldCheck className="w-3 h-3" />
                  Unsigned Preview (Verify SHA-256)
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-black border border-white/[0.08]">
                <div className="text-neutral-500">Release Date</div>
                <div className="text-white mt-0.5">{manifest.releaseDate}</div>
              </div>
              <div className="p-3 rounded-xl bg-black border border-white/[0.08]">
                <div className="text-neutral-500">File Size</div>
                <div className="text-white mt-0.5">{active.sizeLabel}</div>
              </div>
              <div className="p-3 rounded-xl bg-black border border-white/[0.08]">
                <div className="text-neutral-500">Package</div>
                <div className="text-white mt-0.5 truncate" title={active.fileName || 'Pending'}>
                  {active.fileName || 'Pending build'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1">System Requirements</div>
              <p className="text-sm text-neutral-300">{active.requirements}</p>
            </div>

            {active.sha256 && (
              <div className="p-3.5 rounded-xl bg-black border border-white/[0.08]">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-mono text-emerald-400">SHA-256 Checksum</span>
                  <button
                    type="button"
                    onClick={() => void copyChecksum(active.sha256!)}
                    className="inline-flex items-center gap-1 text-xs font-mono text-neutral-300 hover:text-white cursor-pointer"
                  >
                    {copiedSha ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSha ? 'Copied' : 'Copy SHA-256'}
                  </button>
                </div>
                <code className="block text-xs font-mono text-neutral-200 break-all">{active.sha256}</code>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              {active.available && active.downloadUrl ? (
                <a
                  href={active.downloadUrl}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white text-black hover:bg-neutral-200 transition"
                >
                  <Download className="w-4 h-4" />
                  Download {active.fileName}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white/[0.04] border border-white/[0.08] text-neutral-500 cursor-not-allowed"
                >
                  Installer Not Yet Available for {active.label}
                </button>
              )}
              {active.available && active.secondaryPackage?.downloadUrl && (
                <a
                  href={active.secondaryPackage.downloadUrl}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-[#141416] border border-white/[0.16] text-white hover:bg-white/[0.12] transition"
                >
                  <Download className="w-4 h-4" />
                  {active.secondaryPackage.label} ({active.secondaryPackage.sizeLabel})
                </a>
              )}
              <a
                href={manifest.checksumsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-mono bg-black border border-white/[0.12] text-neutral-300 hover:text-white hover:border-white/30 transition"
              >
                SHA256SUMS.txt
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-xl bg-black border border-white/[0.08]">
              <h4 className="text-sm font-semibold text-white mb-3">Quick Installation Steps</h4>
              <ol className="space-y-3 text-sm text-neutral-300 list-decimal list-inside">
                {active.installSteps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">{step}</li>
                ))}
              </ol>
              <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs text-neutral-400">
                Your local SQLite database stays outside the install directory and is preserved across upgrades and uninstalls; back up your closed workspace before upgrading manually.
              </div>
            </div>

            {selected === 'windows-x64' && active.available && !active.signed && (
              <div className="p-4 rounded-xl bg-amber-500/[0.07] border border-amber-500/30 text-xs text-amber-100 space-y-2">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Unsigned Windows Build — SmartScreen Notice</span>
                </div>
                <p className="text-neutral-300 leading-relaxed">
                  This preview <code className="text-white">.exe</code> is not Authenticode-signed, so Windows Defender SmartScreen may warn or block installation. Keep Windows Defender and SmartScreen protections enabled.
                </p>
                <ol className="list-decimal list-inside space-y-1 text-neutral-200">
                  <li>Verify the <strong>SHA-256 checksum</strong> above against <code className="text-white">SHA256SUMS.txt</code> (integrity check only, not publisher authentication).</li>
                  <li>Physical interactive Windows setup remains unverified; stop immediately if antivirus flags malware.</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
