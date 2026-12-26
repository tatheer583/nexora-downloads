import type { BusinessService } from '../../../Desktop/src/main/core-exports';
import type { CliResult } from './models';

export function handleApprovalsList(
  business: BusinessService,
  workspaceId: string,
  asJson: boolean,
): CliResult {
  const proposals = business.listProposals(workspaceId);
  const pending = proposals.filter((p) => p.status === 'pending_approval');
  const payload = {
    total: proposals.length,
    pendingCount: pending.length,
    items: proposals.map((p) => ({
      id: p.id,
      version: p.version,
      title: p.title,
      status: p.status,
      estimatedPriceUsd: p.estimatedPriceUsd,
    })),
  };
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
  }
  if (proposals.length === 0) {
    return { code: 0, stdout: 'No proposal drafts waiting for approval.\n', stderr: '' };
  }
  const lines = [`Approvals (${pending.length} pending / ${proposals.length} total):`];
  for (const p of proposals) {
    lines.push(`  [${p.status}] v${p.version} ${p.title} ($${p.estimatedPriceUsd})`);
  }
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}
