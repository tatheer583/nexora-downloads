/** Offline candidate. Never contact a release feed or execute an installer. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateUpdateManifest,
  type UpdateCheckResult,
  type UpdateManifest,
  type UpdatePlatformKey,
} from '../../shared/updates';

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'ready_to_install'
  | 'error';

export interface UpdaterState {
  status: UpdaterStatus;
  platform: UpdatePlatformKey | 'unsupported';
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  progressPercent: number;
  downloadedPath: string | null;
  verifiedSha256: string | null;
  installCommand: string | null;
  releaseNotesUrl: string | null;
  lastCheckedAt: string | null;
  message: string;
}

export function detectDesktopUpdatePlatform(): UpdatePlatformKey | 'unsupported' {
  if (process.arch !== 'x64') return 'unsupported';
  if (process.platform === 'win32') return 'windows-x64';
  if (process.platform === 'linux') return fs.existsSync('/usr/bin/dpkg') ? 'linux-x64-deb' : 'linux-x64-tarball';
  return 'unsupported';
}

const HOLD = 'Offline rehearsal. Live update checks, downloads and installation are disabled.';
const MAX_FIXTURE_SIZE = 16 * 1024 * 1024;
const digest = (bytes: Uint8Array) => crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase();

interface StagedFixture {
  file: string;
  sha256: string;
  size: number;
  version: string;
}

function verifyFixture(item: StagedFixture): boolean {
  try {
    const stat = fs.lstatSync(item.file);
    return stat.isFile() && stat.size === item.size && digest(fs.readFileSync(item.file)) === item.sha256;
  } catch {
    return false;
  }
}

export class AutoUpdaterService {
  private state: UpdaterState;
  private lastCheck: UpdateCheckResult | null = null;
  private staged: StagedFixture | null = null;
  private previous: StagedFixture | null = null;

  constructor(
    private readonly opts: {
      currentVersion: string;
      updatesDir: string;
      // Main-process tests only. There is no IPC or environment switch for this.
      fixtureBytes?: (url: string) => Uint8Array;
      manifestUrl?: string;
      platformOverride?: UpdatePlatformKey | 'unsupported';
      shouldSkipBackgroundCheck?: () => boolean;
      onStateChange?: (state: UpdaterState) => void;
      onQuitForInstall?: () => void;
      onRevealPath?: (filePath: string) => void;
    },
  ) {
    const platform = opts.platformOverride ?? detectDesktopUpdatePlatform();
    this.state = {
      status: 'idle',
      platform,
      currentVersion: opts.currentVersion,
      latestVersion: opts.currentVersion,
      updateAvailable: false,
      progressPercent: 0,
      downloadedPath: null,
      verifiedSha256: null,
      installCommand: null,
      releaseNotesUrl: null,
      lastCheckedAt: null,
      message: HOLD,
    };
  }

  getState(): UpdaterState {
    return { ...this.state };
  }

  private emit(patch: Partial<UpdaterState>): UpdaterState {
    this.state = { ...this.state, ...patch };
    this.opts.onStateChange?.(this.getState());
    return this.getState();
  }

  startBackgroundChecks(): void { /* Deliberately disabled in the offline build. */ }
  stop(): void { /* No timers or network resources. */ }

  private reset(status: 'idle' | 'error', message: string): UpdaterState {
    this.lastCheck = null;
    return this.emit({
      status, message, latestVersion: this.opts.currentVersion, updateAvailable: false,
      releaseNotesUrl: null, progressPercent: 0, downloadedPath: null, verifiedSha256: null,
      installCommand: null, lastCheckedAt: null,
    });
  }

  async checkForUpdates(_silentOffline = false, manifestOverride?: UpdateManifest): Promise<UpdaterState> {
    if (!manifestOverride || this.state.platform === 'unsupported') return this.reset('idle', HOLD);
    const checked = evaluateUpdateManifest(this.opts.currentVersion, manifestOverride, this.state.platform);
    if (!checked.trusted) return this.reset('error', 'Security block: ' + checked.reason);
    this.lastCheck = checked;
    return this.emit({
      status: checked.updateAvailable ? 'available' : 'up_to_date',
      latestVersion: checked.latestVersion, updateAvailable: checked.updateAvailable,
      releaseNotesUrl: checked.releaseNotesUrl, lastCheckedAt: new Date().toISOString(),
      progressPercent: 0, downloadedPath: null, verifiedSha256: null, installCommand: null,
      message: checked.reason,
    });
  }

  // Check a synthetic payload against the accepted manifest. Use an isolated, non-executable
  // cache object, retaining the previous verified object until the new one is complete.
  async downloadUpdate(): Promise<UpdaterState> {
    const saved = this.lastCheck;
    this.lastCheck = null;
    if (!this.opts.fixtureBytes || !saved?.trusted || !saved.updateAvailable || !saved.asset) {
      return this.reset('error', HOLD);
    }
    const asset = saved.asset;
    let file: string | undefined;
    try {
      if (asset.sizeBytes > MAX_FIXTURE_SIZE) throw new Error('Oversized fixture.');
      const bytes = this.opts.fixtureBytes(asset.downloadUrl);
      if (bytes.byteLength !== asset.sizeBytes || digest(bytes) !== asset.sha256.toUpperCase()) {
        return this.reset('error', 'Size or SHA-256 mismatch. No bytes staged.');
      }
      fs.mkdirSync(this.opts.updatesDir, { recursive: true });
      const destination = path.join(this.opts.updatesDir, crypto.randomUUID() + '.fixture');
      fs.writeFileSync(destination, bytes, { flag: 'wx', mode: 0o600 });
      file = destination;
      const stage = { file, sha256: asset.sha256.toUpperCase(), size: asset.sizeBytes, version: saved.latestVersion };
      if (!verifyFixture(stage)) throw new Error('Cache verification failed.');
      this.previous = this.staged;
      this.staged = stage;
    } catch {
      if (file) fs.rmSync(file, { force: true });
      return this.reset('error', 'Fixture staging failed. No installer was launched.');
    }
    return this.emit({
      status: 'ready_to_install', progressPercent: 100, downloadedPath: this.staged.file,
      verifiedSha256: this.staged.sha256, installCommand: null,
      message: 'Synthetic bytes verified against the local manifest. Installation remains disabled.',
    });
  }

  // This rollback is limited to a staged test object. It cannot downgrade an installed app.
  rollbackStagedFixture(): UpdaterState {
    if (!this.previous || !verifyFixture(this.previous)) {
      return this.reset('error', 'No intact previous fixture to restore.');
    }
    this.staged = this.previous;
    this.previous = null;
    this.lastCheck = null;
    return this.emit({
      status: 'ready_to_install', progressPercent: 100, latestVersion: this.staged.version,
      updateAvailable: false, releaseNotesUrl: null, lastCheckedAt: null,
      downloadedPath: this.staged.file, verifiedSha256: this.staged.sha256, installCommand: null,
      message: 'Restored the previous verified fixture. Installed applications and profiles are unchanged.',
    });
  }

  installDownloadedUpdate(): { launched: boolean; message: string; installCommand: string | null } {
    if (this.state.status === 'ready_to_install' && this.staged && !verifyFixture(this.staged)) {
      this.reset('error', 'Staged file missing or modified. Installation blocked.');
      return { launched: false, message: this.state.message, installCommand: null };
    }
    return { launched: false, message: HOLD, installCommand: null };
  }
}
