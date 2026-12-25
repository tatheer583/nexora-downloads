import fs from 'node:fs';
import path from 'node:path';
import {
  ColabIntegrationService,
  type DesktopDatabase,
  type UsageService,
} from '../../../Desktop/src/main/core-exports';
import type { CliResult } from './models';

export async function handleColabStatus(
  db: DesktopDatabase,
  usage: UsageService,
  workspaceId: string,
  asJson: boolean,
): Promise<CliResult> {
  const colab = new ColabIntegrationService(db, usage);
  const env = await colab.detectEnvironment(workspaceId);
  const jobs = colab.listJobs(workspaceId);
  const payload = { ...env, recentJobsCount: jobs.length };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
  }
  const mcpHeld = Boolean(env.lastError && /HOLD/i.test(env.lastError));
  const prereqLabel = (ok: boolean, version?: string, installHint = 'Missing') =>
    ok ? version || 'Ready' : mcpHeld ? 'On HOLD (CLI subprocesses disabled in this build)' : installHint;
  const lines = [
    'Google Colab Heavy-Task Environment:',
    `  Live MCP Bridge:  ${env.mcpConnected ? 'Connected' : mcpHeld ? 'On HOLD (data-only job JSON exchange available)' : 'Not connected (job JSON available)'}`,
    `  uvx (uv):         ${prereqLabel(env.prerequisites.uvx.ok, env.prerequisites.uvx.version, 'Missing (install: pip install uv)')}`,
    `  Python:           ${prereqLabel(env.prerequisites.python.ok, env.prerequisites.python.version)}`,
    `  Git:              ${prereqLabel(env.prerequisites.git.ok, env.prerequisites.git.version)}`,
    `  Default Runtime:  ${env.defaultRuntime.toUpperCase()}`,
    `  Account Label:    ${env.accountEmail || '(not set)'}`,
    `  Recorded Jobs:    ${jobs.length}`,
  ];
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}

export function handleColabExport(
  db: DesktopDatabase,
  usage: UsageService,
  workspaceId: string,
  opts: {
    title?: string;
    objective?: string;
    runtime?: string;
    outPath?: string;
  },
  asJson: boolean,
): CliResult {
  const colab = new ColabIntegrationService(db, usage);
  const rt = opts.runtime === 't4' || opts.runtime === 'l4' ? opts.runtime : 'cpu';
  const title = (opts.title || 'CLI Heavy Colab Task').trim();
  const objective = (opts.objective || 'Run scoped heavy computation in Google Colab without secrets.').trim();
  const pkg = colab.createManualJobPackage({
    workspaceId,
    title,
    objective,
    runtimePreference: rt,
    approvedFields: { sourceReferences: [] },
  });
  const targetPath = path.resolve(opts.outPath || `Nexora-Colab-Job-${pkg.job.jobId}.json`);
  if (!targetPath.toLowerCase().endsWith('.json')) {
    return { code: 1, stdout: '', stderr: 'Choose a new .json file. This export contains data only.\n' };
  }
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, pkg.jobJson, { flag: 'wx', mode: 0o600 });
  colab.recordExport(pkg.job);
  const payload = { exported: true, jobId: pkg.job.jobId, runtime: rt, filePath: targetPath };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
  }
  return {
    code: 0,
    stdout: `Exported Colab job JSON (${rt.toUpperCase()}) -> ${targetPath} (Job: ${pkg.job.jobId})\n`,
    stderr: '',
  };
}
