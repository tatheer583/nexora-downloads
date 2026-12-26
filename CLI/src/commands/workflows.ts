import type { OrchestratorService } from '../../../Desktop/src/main/core-exports';
import type { CliResult } from './models';

export function handleWorkflowsList(
  orchestrator: OrchestratorService,
  workspaceId: string,
  asJson: boolean,
): CliResult {
  const workflows = orchestrator.listWorkflows(workspaceId);
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(workflows, null, 2) + '\n', stderr: '' };
  }
  if (workflows.length === 0) {
    return { code: 0, stdout: 'No workflows configured in this workspace.\n', stderr: '' };
  }
  const lines = [`Workflows (${workflows.length}):`];
  for (const wf of workflows) {
    lines.push(`  [${wf.enabled ? 'enabled ' : 'manual  '}] ${wf.id}  ${wf.name} (v${wf.version}, ${wf.nodes.length} steps)`);
  }
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}

export async function handleWorkflowRun(
  orchestrator: OrchestratorService,
  workspaceId: string,
  workflowRef: string,
  opts: { inputPrompt?: string; userModelId?: string },
  asJson: boolean,
): Promise<CliResult> {
  const list = orchestrator.listWorkflows(workspaceId);
  const wf = list.find((w) => w.id === workflowRef || w.name.toLowerCase() === workflowRef.toLowerCase()) || (!workflowRef ? list[0] : undefined);
  if (!wf) {
    return { code: 1, stdout: '', stderr: `Workflow not found: ${workflowRef}\n` };
  }
  const run = await orchestrator.executeWorkflow(workspaceId, wf.id, {
    inputPrompt: opts.inputPrompt || `Execute workflow ${wf.name}`,
    userModelId: opts.userModelId || null,
  });
  if (asJson) {
    return { code: 0, stdout: JSON.stringify(run, null, 2) + '\n', stderr: '' };
  }
  const lines = [
    `Workflow Run ${run.id} — ${run.status}`,
    `  Summary: ${run.summary}`,
    ...run.steps.map((s) => `  #${s.order} [${s.status}] ${s.title}`),
  ];
  return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
}
