import {
  extractCompanyDetailsFromDescription,
  type DesktopDatabase,
} from '../../../Desktop/src/main/core-exports';
import type { CliResult } from './models';

export function handleCompanyCommand(
  db: DesktopDatabase,
  workspaceId: string,
  opts: {
    name?: string;
    description?: string;
    industry?: string;
    website?: string;
    autoFill?: boolean;
  },
  asJson: boolean,
): CliResult {
  const ws = db.getWorkspace(workspaceId);
  if (!ws) return { code: 1, stdout: '', stderr: 'Active workspace not found.\n' };

  const hasMutation = Boolean(opts.name || opts.description || opts.industry || opts.website || opts.autoFill);
  let target = ws;

  if (hasMutation) {
    const desc = opts.description ?? ws.companyDescription;
    const baseName = opts.name ?? ws.companyName;
    const extracted = opts.autoFill && desc ? extractCompanyDetailsFromDescription(desc, baseName) : null;
    target = db.updateWorkspace(ws.id, {
      companyName: (opts.name || extracted?.companyName || ws.companyName).trim(),
      companyDescription: desc.trim(),
      companyIndustry: (opts.industry || extracted?.companyIndustry || ws.companyIndustry).trim(),
      companyWebsite: (opts.website || extracted?.companyWebsite || ws.companyWebsite).trim(),
      serviceAreas: extracted?.serviceAreas.length ? extracted.serviceAreas : ws.serviceAreas,
      preferredMarkets: extracted?.preferredMarkets.length ? extracted.preferredMarkets : ws.preferredMarkets,
    });
  }

  const payload = {
    companyName: target.companyName,
    industry: target.companyIndustry,
    description: target.companyDescription,
    website: target.companyWebsite,
    serviceAreas: target.serviceAreas,
    preferredMarkets: target.preferredMarkets,
    updated: hasMutation,
  };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
  }
  const lines = [
    `Company Profile${hasMutation ? ' (Updated)' : ''}: ${target.companyName}`,
    `  Industry:  ${target.companyIndustry || '(not set)'}`,
    `  Website:   ${target.companyWebsite || '(not set)'}`,
    `  Services:  ${target.serviceAreas.join(', ') || '(none)'}`,
    `  Markets:   ${target.preferredMarkets.join(', ') || '(none)'}`,
  ];
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}
