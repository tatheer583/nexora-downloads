import React, { useEffect, useState } from 'react';
import { Github, Menu, X } from 'lucide-react';
import { CliSection, FeaturesSection } from './components/CliAndFeatures';
import { ChangelogAndFaqSection, DocsSection, Footer, QuickStartSection } from './components/DocsAndFooter';
import { DownloadsSection, HeroSection } from './components/HeroAndDownloads';
import { InteractiveDemoSection } from './components/InteractiveDemo';
import { FALLBACK_MANIFEST, type ReleasesManifest } from './data/siteData';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'Downloads', href: '#downloads' },
  { label: 'CLI', href: '#cli' },
  { label: 'Documentation', href: '#docs' },
  { label: 'Quick Start', href: '#quickstart' },
  { label: 'Changelog', href: '#changelog' },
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
        // Gracefully keep embedded fallback manifest on network/offline error
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0814] text-[#f3effc]">
      {/* Sticky Glass Navigation */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#0a0814]/80 backdrop-blur-md border-b border-purple-300/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-2.5 font-bold text-white tracking-tight">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="Nexora AI Logo" className="w-8 h-8 rounded-lg" />
            <span>Nexora AI</span>
          </a>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-5 text-sm text-purple-100/80">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-white transition">
                {item.label}
              </a>
            ))}
            <a
              href="https://github.com/tatheer583/nexora-downloads"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-white hover:bg-white/10 transition"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg glass-panel text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden px-4 pb-4 pt-2 bg-[#100b1e] border-b border-purple-300/15 flex flex-col gap-2 text-sm">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-lg text-purple-100 hover:bg-white/5"
              >
                {item.label}
              </a>
            ))}
            <a
              href="https://github.com/tatheer583/nexora-downloads"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg text-orange-300 font-medium inline-flex items-center gap-2"
            >
              <Github className="w-4 h-4" /> GitHub
            </a>
          </div>
        )}
      </header>

      <main>
        <HeroSection manifest={manifest} />
        <FeaturesSection />
        <DownloadsSection manifest={manifest} />
        <CliSection manifest={manifest} />
        <InteractiveDemoSection />
        <QuickStartSection manifest={manifest} />
        <DocsSection />
        <ChangelogAndFaqSection manifest={manifest} />
      </main>

      <Footer manifest={manifest} />
    </div>
  );
};
