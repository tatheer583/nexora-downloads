/// <reference types="vite/client" />
import type { ReleasesManifest } from './data/siteData';

declare global {
  const __INITIAL_RELEASES_MANIFEST__: ReleasesManifest | undefined;
}
