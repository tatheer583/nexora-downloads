/**
 * Squirrel.Windows lifecycle event handler (Start Menu + optional Desktop shortcut, clean install/update/uninstall).
 * Uses safe spawn without shell so paths with spaces or Unicode work cleanly.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export function handleSquirrelEvent(argv: string[] = process.argv): boolean {
  if (process.platform !== 'win32') return false;
  const cmd = argv[1];
  if (!cmd || !cmd.startsWith('--squirrel-')) return false;

  const appFolder = path.resolve(process.execPath, '..');
  const rootAtomFolder = path.resolve(appFolder, '..');
  const updateExe = path.resolve(rootAtomFolder, 'Update.exe');
  const exeName = path.basename(process.execPath);

  const runUpdate = (args: string[]) => {
    try {
      spawnSync(updateExe, args, { windowsHide: true, timeout: 15000 });
    } catch {
      // Ignore if Update.exe is not present during unpackaged dev runs
    }
  };

  switch (cmd) {
    case '--squirrel-install':
    case '--squirrel-updated':
      // Create Start Menu & Desktop shortcuts via Squirrel Update.exe
      runUpdate(['--createShortcut', exeName, '--shortcut-locations', 'StartMenu,Desktop']);
      return true;
    case '--squirrel-uninstall':
      // Remove shortcuts only; preserve userData outside install directory so uninstall and data deletion remain separate
      runUpdate(['--removeShortcut', exeName]);
      return true;
    case '--squirrel-obsolete':
      return true;
    case '--squirrel-firstrun':
      // Let app continue normally on first run after install
      return false;
    default:
      return false;
  }
}
