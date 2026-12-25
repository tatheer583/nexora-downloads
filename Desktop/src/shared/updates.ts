export const TRUSTED_UPDATE_MANIFEST_URL =
  'https://tatheer583.github.io/nexora-downloads/update-manifest.json';

export const TRUSTED_DOWNLOAD_URL_PREFIX =
  'https://github.com/tatheer583/nexora-downloads/releases/download/';

export interface UpdateManifestAsset {
  fileName: string;
  downloadUrl: string;
  sizeBytes: number;
  sha256: string;
  signed: boolean;
}

export interface UpdateManifest {
  schemaVersion: number;
  product: string;
  channel: 'preview' | 'stable';
  latestVersion: string;
  tag: string;
  releasedAt: string;
  releaseNotesUrl: string;
  checksumsUrl: string;
  platforms: {
    'windows-x64'?: UpdateManifestAsset | null;
    'linux-x64-deb'?: UpdateManifestAsset | null;
    'linux-x64-tarball'?: UpdateManifestAsset | null;
    'cli-windows-zip'?: UpdateManifestAsset | null;
    'cli-unix-tarball'?: UpdateManifestAsset | null;
  };
}

export type UpdatePlatformKey =
  | 'windows-x64'
  | 'linux-x64-deb'
  | 'linux-x64-tarball'
  | 'cli-windows-zip'
  | 'cli-unix-tarball';

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  trusted: boolean;
  reason: string;
  channel: string;
  asset: UpdateManifestAsset | null;
  releaseNotesUrl: string | null;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  pre: Array<number | string>;
}

export function parseSemver(input: string): ParsedSemver | null {
  if (typeof input !== 'string' || input.length > 96 || input !== input.trim()) return null;
  const clean = input.replace(/^v/, '');
  const m = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  if (!m) return null;
  const identifiers = m.slice(1, 4).concat(m[4]?.split('.') ?? []);
  if (identifiers.some(p => !p || /^0\d+$/.test(p) || (/^\d+$/.test(p) && !Number.isSafeInteger(Number(p))))) return null;
  const pre = m[4]
    ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p))
    : [];
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre };
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) throw new Error(`Invalid SemVer comparison: "${a}" vs "${b}"`);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (pa.pre.length === 0 && pb.pre.length === 0) return 0;
  if (pa.pre.length === 0) return 1; // stable > prerelease
  if (pb.pre.length === 0) return -1;
  const len = Math.max(pa.pre.length, pb.pre.length);
  for (let i = 0; i < len; i++) {
    const va = pa.pre[i];
    const vb = pb.pre[i];
    if (va === undefined) return -1;
    if (vb === undefined) return 1;
    if (va === vb) continue;
    if (typeof va === 'number' && typeof vb === 'number') return va - vb;
    if (typeof va === 'number') return -1;
    if (typeof vb === 'number') return 1;
    return va < vb ? -1 : 1;
  }
  return 0;
}

// A matching local manifest describes an expected file. It cannot prove authorship.
export function evaluateUpdateManifest(
  currentVersion: string,
  manifest: UpdateManifest,
  platform: UpdatePlatformKey,
): UpdateCheckResult {
  const reject = (reason: string): UpdateCheckResult => ({
    currentVersion, latestVersion: currentVersion, updateAvailable: false, trusted: false,
    reason, channel: 'unknown', asset: null, releaseNotesUrl: null,
  });
  if (!manifest || manifest.schemaVersion !== 1 || manifest.product !== 'Nexora AI' ||
      !['preview', 'stable'].includes(manifest.channel) || !manifest.platforms ||
      typeof manifest.platforms !== 'object' || Array.isArray(manifest.platforms)) {
    return reject('Unrecognized manifest.');
  }
  const version = manifest.latestVersion;
  if (!parseSemver(currentVersion) || !parseSemver(version) || version.startsWith('v') || manifest.tag !== 'v' + version) {
    return reject('Invalid release version or tag.');
  }
  const prefix = TRUSTED_DOWNLOAD_URL_PREFIX + manifest.tag + '/';
  const notes = 'https://github.com/tatheer583/nexora-downloads/releases/tag/' + manifest.tag;
  if (manifest.releaseNotesUrl !== notes || manifest.checksumsUrl !== prefix + 'SHA256SUMS.txt') {
    return reject('Unexpected checksum or release notes location.');
  }
  const files: Record<UpdatePlatformKey, string> = {
    'windows-x64': 'NexoraAIDesktop-Setup-' + version + '-x64.exe',
    'linux-x64-deb': 'NexoraAIDesktop-' + version + '-linux-amd64.deb',
    'linux-x64-tarball': 'NexoraAIDesktop-' + version + '-linux-x64.tar.gz',
    'cli-windows-zip': 'nexora-cli-' + version + '.zip',
    'cli-unix-tarball': 'nexora-cli-' + version + '.tar.gz',
  };
  const fileName = files[platform];
  const asset = manifest.platforms[platform];
  if (!fileName || !asset || asset.fileName !== fileName || asset.downloadUrl !== prefix + fileName) {
    return reject('Missing or unexpected platform package.');
  }
  if (!Number.isSafeInteger(asset.sizeBytes) || asset.sizeBytes < 1 ||
      typeof asset.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(asset.sha256) ||
      typeof asset.signed !== 'boolean') {
    return reject('Invalid package metadata.');
  }
  const updateAvailable = compareSemver(version, currentVersion) > 0;
  return {
    currentVersion, latestVersion: version, updateAvailable, trusted: true,
    reason: updateAvailable ? 'Newer package listed. Its bytes have not been verified.' : 'No newer package listed.',
    channel: manifest.channel, releaseNotesUrl: notes,
    asset: { fileName, downloadUrl: prefix + fileName, sizeBytes: asset.sizeBytes, sha256: asset.sha256, signed: asset.signed },
  };
}
