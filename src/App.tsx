import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Download, Github, Menu, X } from 'lucide-react';
import { CliSection, FeaturesSection } from './components/CliAndFeatures';
import { DownloadsSection, HeroSection } from './components/HeroAndDownloads';
import { FALLBACK_MANIFEST, type ReleasesManifest } from './data/siteData';

const InteractiveDemoSection = lazy(() =>
  import('./components/InteractiveDemo').then((m) => ({ default: m.InteractiveDemoSection })),
);
const DocsBundle = lazy(() =>
  import('./components/DocsAndFooter').then((m) => ({
    default: ({ manifest }: { manifest: ReleasesManifest }) => (
      <>
        <m.QuickStartSection manifest={manifest} />
        <m.DocsSection />
        <m.ChangelogAndFaqSection manifest={manifest} />
        <m.Footer manifest={manifest} />
      </>
    ),
  })),
);

const NAV_LINKS = [
  { label: 'Mobile', href: '?mobile' },
  { label: 'Features', href: '#features' },
  { label: 'Downloads', href: '#downloads' },
  { label: 'CLI', href: '#cli' },
  { label: 'Workflow', href: '#demo' },
  { label: 'Quick Start', href: '#quickstart' },
  { label: 'Docs', href: '#docs' },
  { label: 'FAQ', href: '#faq' },
];

export const App: React.FC = () => {
  const [manifest, setManifest] = useState<ReleasesManifest>(
    typeof __INITIAL_RELEASES_MANIFEST__ !== 'undefined' ? __INITIAL_RELEASES_MANIFEST__ : FALLBACK_MANIFEST,
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const url = `${import.meta.env.BASE_URL}releases.json`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ReleasesManifest | null) => {
        if (data && data.latestVersion && data.desktop) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Keep embedded build-time manifest when offline
      });
  }, []);

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Ultra-minimal T3-inspired sticky navigation */}
      <header className="fixed top-0 inset-x-0 z-50 bg-black/80 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-2">
          <a href="#home" className="flex items-center gap-2.5 font-semibold text-white tracking-tight text-sm">
            <span className="w-7 h-7 rounded-lg bg-white text-black font-extrabold inline-flex items-center justify-center text-sm">
              N
            </span>
            <span>Nexora AI</span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-mono text-neutral-400 border border-white/[0.1] bg-white/[0.03]">
              v{manifest.latestVersion}
            </span>
          </a>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-[13px] text-neutral-400">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-white transition-colors">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <a
              href="https://github.com/tatheer583/nexora-downloads"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] text-neutral-300 border border-white/[0.12] bg-white/[0.03] hover:bg-white/[0.08] hover:text-white transition"
            >
              <Github className="w-3.5 h-3.5" />
              GitHub
            </a>
            <a
              href="#downloads"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-semibold bg-white text-black hover:bg-neutral-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
          </div>

          <a href="?mobile" className="lg:hidden ml-auto px-3 py-3 text-sm rounded-xl bg-white text-black">My tasks</a>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg border border-white/[0.12] bg-white/[0.03] text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden px-4 pb-4 pt-2 bg-[#0a0a0a] border-b border-white/[0.08] flex flex-col gap-1.5 text-sm">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.05]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="https://github.com/tatheer583/nexora-downloads"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg text-white font-medium inline-flex items-center gap-2"
            >
              <Github className="w-4 h-4" /> GitHub Releases
            </a>
          </div>
        )}
      </header>

      <main>
        <HeroSection manifest={manifest} />
        <DownloadsSection manifest={manifest} />
        <CliSection manifest={manifest} />
        <FeaturesSection />
        <Suspense fallback={<div className="py-16 text-center text-sm font-mono text-neutral-500">Loading interactive studio...</div>}>
          <InteractiveDemoSection />
          <DocsBundle manifest={manifest} />
        </Suspense>
      </main>
    </div>
  );
};
