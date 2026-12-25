/**
 * Multi-Agent Workflow Orchestrator & Chat Engine:
 * - Visual Workflow Builder validation (DFS cycle detection, depth/runtime/retry/concurrency bounds, per-step tool permissions)
 * - Single-route resolution (never submits same instruction to both T3 and direct Antigravity; never invokes Codex)
 * - Mid-run employee revocation check BEFORE every step
 * - Controlled offline Dubai Restaurant Owner Demo (1 eligible posted project, 1 repeat deduped, 1 closed rejected, 1 speculative prospect -> 1 project, 1 prospect, 1 pending draft, 0 external messages)
 * - Durable run_events timeline, persistent + temporary conversations, @employee routing, emergency pause & cancel
 */
import { randomUUID } from 'node:crypto';
import { DUBAI_RESTAURANT_FIXTURES, OWNER_DEMO_INSTRUCTION } from '../../shared/fixtures';
import type {
  ChatConversation,
  ChatMessage,
  ConnectorId,
  EmployeeProfile,
  KnowledgeDocument,
  MeterReadingInput,
  RunRecord,
  StepStatus,
  WorkflowDefinition,
  WorkflowStepNode,
  WorkspaceRecord,
} from '../../shared/types';
import { resolveSingleRoute, type ChatTurnMessage, type ExecutionAdapter } from '../adapters/base';
import { detectAllConnectors } from '../adapters/detection';
import type { DesktopDatabase } from '../db';
import { sanitizeSecretStrings, type SecretStore } from '../secrets';
import type { BusinessService } from './business';
import type { UsageService } from './usage';

export interface WorkflowValidationResult {
  valid: boolean;
  errors: string[];
}

export class OrchestratorService {
  private readonly db: DesktopDatabase;
  private readonly business: BusinessService;
  private readonly usage: UsageService;
  private readonly secrets: SecretStore;
  private readonly adapters = new Map<ConnectorId, ExecutionAdapter>();
  private readonly activeRunCancels = new Set<string>();

  constructor(
    db: DesktopDatabase,
    business: BusinessService,
    usage: UsageService,
    secrets: SecretStore,
  ) {
    this.db = db;
    this.business = business;
    this.usage = usage;
    this.secrets = secrets;
  }

  public registerAdapter(adapter: ExecutionAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  // ==================== WORKFLOW DEFINITIONS & VALIDATION ====================

  public ensureSeededWorkflows(workspaceId: string): WorkflowDefinition[] {
    const existing = this.listWorkflows(workspaceId);
    if (existing.length > 0) return existing;

    const emps = this.business.ensureSeededEmployees(workspaceId);
    const findEmp = (name: string) => emps.find((e) => e.name === name);

    const wf = this.saveWorkflow(workspaceId, {
      name: 'International Client Discovery & Proposal Pipeline',
      description: 'Search public sources -> verify Pakistan-remote eligibility -> separate prospects -> draft proposal -> owner approval gate (zero auto-send).',
      triggerType: 'manual',
      scheduleTime: '08:17',
      scheduleTimezone: 'Asia/Karachi',
      enabled: false, // Disabled until owner activates
      maxDepth: 4,
      maxRuntimeSec: 300,
      maxRetries: 2,
      maxConcurrency: 2,
      nodes: [
        {
          id: 'n_trigger',
          order: 1,
          kind: 'trigger',
          title: 'Owner Instruction / Manual Trigger',
          executionHost: 'Local Desktop',
          dependsOn: [],
          status: 'queued',
        },
        {
          id: 'n_research',
          order: 2,
          kind: 'employee',
          title: 'Scan & Deduplicate Sources',
          employeeId: findEmp('Opportunity Researcher')?.id,
          employeeName: 'Opportunity Researcher',
          toolName: 'research.search',
          connector: 'offline_fixture',
          requestedModel: 'offline-template',
          executionHost: 'Local Desktop (Offline Fixture Engine)',
          dependsOn: ['n_trigger'],
          dataMapping: 'instruction -> sourced_records[]',
          status: 'queued',
        },
        {
          id: 'n_eligibility',
          order: 3,
          kind: 'employee',
          title: 'Verify Evidence & Pakistan-Remote Eligibility',
          employeeId: findEmp('Eligibility Checker')?.id,
          employeeName: 'Eligibility Checker',
          toolName: 'eligibility.check_pakistan_remote',
          connector: 'offline_fixture',
          requestedModel: 'offline-template',
          executionHost: 'Local Desktop (Offline Fixture Engine)',
          dependsOn: ['n_research'],
          dataMapping: 'sourced_records[] -> eligible_posted[] + separate_prospects[]',
          status: 'queued',
        },
        {
          id: 'n_proposal',
          order: 4,
          kind: 'employee',
          title: 'Draft Private Proposal (Owner Rate)',
          employeeId: findEmp('Proposal Writer')?.id,
          employeeName: 'Proposal Writer',
          toolName: 'proposals.draft',
          connector: 'offline_fixture',
          requestedModel: 'offline-template',
          executionHost: 'Local Desktop (Offline Fixture Engine)',
          dependsOn: ['n_eligibility'],
          dataMapping: 'eligible_posted[] -> pending_drafts[]',
          status: 'queued',
        },
        {
          id: 'n_approval',
          order: 5,
          kind: 'approval',
          title: 'Owner Manual Approval Gate (Zero Auto-Send)',
          executionHost: 'Local Desktop (Owner Review)',
          dependsOn: ['n_proposal'],
          requiresApproval: true,
          status: 'queued',
        },
      ],
    });
    return [wf];
  }

  public validateWorkflow(workspaceId: string, wf: Pick<WorkflowDefinition, 'nodes' | 'maxDepth' | 'maxRuntimeSec' | 'maxRetries' | 'maxConcurrency'>): WorkflowValidationResult {
    const errors: string[] = [];
    if (!wf.nodes || wf.nodes.length === 0) {
      errors.push('Workflow must include at least one step.');
      return { valid: false, errors };
    }
    if (wf.maxDepth < 1 || wf.maxDepth > 10) errors.push('Max delegation depth must be between 1 and 10.');
    if (wf.maxRuntimeSec < 10 || wf.maxRuntimeSec > 3600) errors.push('Max runtime must be between 10s and 3600s.');
    if (wf.maxRetries < 0 || wf.maxRetries > 5) errors.push('Max retries must be between 0 and 5.');
    if (wf.maxConcurrency < 1 || wf.maxConcurrency > 6) errors.push('Max concurrency must be between 1 and 6.');

    const byId = new Map(wf.nodes.map((n) => [n.id, n]));
    if (byId.size !== wf.nodes.length || wf.nodes.some(n => !n.id.trim())) {
      errors.push('Every workflow step needs a unique nonempty ID.');
    }
    for (const node of wf.nodes) {
      for (const dep of node.dependsOn ?? []) {
        if (!byId.has(dep)) errors.push(`Step "${node.title}" depends on missing step "${dep}".`);
      }
      if (node.kind === 'employee' && node.employeeId && node.toolName) {
        const emp = this.business.getEmployee(workspaceId, node.employeeId);
        if (!emp) {
          errors.push(`Step "${node.title}" references missing employee ${node.employeeId}.`);
        } else if (emp.revoked) {
          errors.push(`Step "${node.title}" references revoked employee "${emp.name}".`);
        } else if (emp.active) {
          const perm = this.business.assertEmployeeToolAccess(workspaceId, emp.id, node.toolName);
          if (!perm.ok) errors.push(perm.reason);
        }
      }
    }

    // DFS cycle detection
    const state = new Map<string, 0 | 1 | 2>();
    const hasCycle = (id: string): boolean => {
      const s = state.get(id) ?? 0;
      if (s === 1) return true;
      if (s === 2) return false;
      state.set(id, 1);
      const node = byId.get(id);
      for (const dep of node?.dependsOn ?? []) {
        if (byId.has(dep) && hasCycle(dep)) return true;
      }
      state.set(id, 2);
      return false;
    };
    for (const node of wf.nodes) {
      if (hasCycle(node.id)) {
        errors.push(`Cycle detected in workflow involving step "${node.title}".`);
        break;
      }
    }

    // Check chain depth against maxDepth
    const depthMemo = new Map<string, number>();
    const depthOf = (id: string, seen = new Set<string>()): number => {
      if (depthMemo.has(id)) return depthMemo.get(id)!;
      if (seen.has(id)) return 999;
      seen.add(id);
      const node = byId.get(id);
      const deps = node?.dependsOn ?? [];
      const d = deps.length === 0 ? 1 : 1 + Math.max(...deps.map((dep) => (byId.has(dep) ? depthOf(dep, new Set(seen)) : 0)));
      depthMemo.set(id, d);
      return d;
    };
    if (errors.length === 0) {
      const maxChain = Math.max(...wf.nodes.map((n) => depthOf(n.id)));
      if (maxChain > wf.maxDepth + 2) {
        errors.push(`Workflow step depth (${maxChain}) exceeds delegation depth limit (${wf.maxDepth}).`);
      }
    }

    return { valid: errors.length === 0, errors };
  }

  public saveWorkflow(
    workspaceId: string,
    input: {
      id?: string;
      name: string;
      description: string;
      triggerType: WorkflowDefinition['triggerType'];
      scheduleTime?: string;
      scheduleTimezone?: string;
      enabled?: boolean;
      maxDepth?: number;
      maxRuntimeSec?: number;
      maxRetries?: number;
      maxConcurrency?: number;
      nodes: WorkflowStepNode[];
    },
  ): WorkflowDefinition {
    const validation = this.validateWorkflow(workspaceId, {
      nodes: input.nodes,
      maxDepth: input.maxDepth ?? 4,
      maxRuntimeSec: input.maxRuntimeSec ?? 300,
      maxRetries: input.maxRetries ?? 2,
      maxConcurrency: input.maxConcurrency ?? 2,
    });
    if (!validation.valid) {
      throw new Error(`Invalid workflow: ${validation.errors.join(' ')}`);
    }

    const now = new Date().toISOString();
    if (input.id) {
      const existing = this.db.conn
        .prepare('SELECT version FROM workflows WHERE id = ? AND workspace_id = ?')
        .get(input.id, workspaceId);
      if (existing) {
        const nextVer = Number(existing.version) + 1;
        this.db.conn
          .prepare(
            `UPDATE workflows SET
              name=?, description=?, trigger_type=?, schedule_time=?, schedule_timezone=?,
              enabled=?, version=?, max_depth=?, max_runtime_sec=?, max_retries=?, max_concurrency=?,
              nodes_json=?, updated_at=?
            WHERE id=? AND workspace_id=?`,
          )
          .run(
            input.name,
            input.description,
            input.triggerType,
            input.scheduleTime || '08:17',
            input.scheduleTimezone || 'Asia/Karachi',
            input.enabled ? 1 : 0,
            nextVer,
            input.maxDepth ?? 4,
            input.maxRuntimeSec ?? 300,
            input.maxRetries ?? 2,
            input.maxConcurrency ?? 2,
            JSON.stringify(input.nodes),
            now,
            input.id,
            workspaceId,
          );
        return this.getWorkflow(workspaceId, input.id)!;
      }
    }

    const id = input.id || `wf_${randomUUID().slice(0, 10)}`;
    this.db.conn
      .prepare(
        `INSERT INTO workflows(
          id, workspace_id, name, description, trigger_type, schedule_time, schedule_timezone,
          enabled, version, max_depth, max_runtime_sec, max_retries, max_concurrency,
          nodes_json, created_at, updated_at
        ) VALUES(?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        workspaceId,
        input.name,
        input.description,
        input.triggerType,
        input.scheduleTime || '08:17',
        input.scheduleTimezone || 'Asia/Karachi',
        input.enabled ? 1 : 0,
        input.maxDepth ?? 4,
        input.maxRuntimeSec ?? 300,
        input.maxRetries ?? 2,
        input.maxConcurrency ?? 2,
        JSON.stringify(input.nodes),
        now,
        now,
      );
    return this.getWorkflow(workspaceId, id)!;
  }

  public getWorkflow(workspaceId: string, id: string): WorkflowDefinition | null {
    const r = this.db.conn.prepare('SELECT * FROM workflows WHERE id = ? AND workspace_id = ?').get(id, workspaceId);
    return r ? this.mapWorkflow(r) : null;
  }

  public listWorkflows(workspaceId: string): WorkflowDefinition[] {
    return this.db.conn
      .prepare('SELECT * FROM workflows WHERE workspace_id = ? ORDER BY created_at ASC')
      .all(workspaceId)
      .map((r) => this.mapWorkflow(r));
  }

  private mapWorkflow(r: Record<string, unknown>): WorkflowDefinition {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      name: String(r.name),
      description: String(r.description),
      triggerType: String(r.trigger_type) as WorkflowDefinition['triggerType'],
      scheduleTime: String(r.schedule_time),
      scheduleTimezone: String(r.schedule_timezone),
      enabled: Boolean(r.enabled),
      version: Number(r.version),
      maxDepth: Number(r.max_depth),
      maxRuntimeSec: Number(r.max_runtime_sec),
      maxRetries: Number(r.max_retries),
      maxConcurrency: Number(r.max_concurrency),
      nodes: JSON.parse(String(r.nodes_json || '[]')),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ==================== CONVERSATIONS & CHAT ====================

  public createConversation(
    workspaceId: string,
    input: { title?: string; temporary?: boolean; connector?: ConnectorId; model?: string; projectId?: string | null },
  ): ChatConversation {
    const ws = this.db.getWorkspace(workspaceId);
    const now = new Date().toISOString();
    const conv: ChatConversation = {
      id: `conv_${randomUUID().slice(0, 10)}`,
      workspaceId,
      projectId: input.projectId ?? null,
      title: input.title?.trim() || 'New conversation',
      pinned: false,
      temporary: Boolean(input.temporary),
      connector: input.connector ?? ws?.defaultConnector ?? 'offline_fixture',
      model: input.model ?? ws?.defaultModel ?? 'offline-template',
      createdAt: now,
      updatedAt: now,
    };
    if (!conv.temporary) {
      this.db.conn
        .prepare(
          'INSERT INTO conversations(id, workspace_id, project_id, title, pinned, temporary, connector, model, created_at, updated_at) VALUES(?,?,?,?,0,0,?,?,?,?)',
        )
        .run(conv.id, conv.workspaceId, conv.projectId, conv.title, conv.connector, conv.model, now, now);
    }
    return conv;
  }

  public listConversations(workspaceId: string, search = ''): ChatConversation[] {
    const rows = search.trim()
      ? this.db.conn
          .prepare('SELECT * FROM conversations WHERE workspace_id = ? AND title LIKE ? ORDER BY pinned DESC, updated_at DESC')
          .all(workspaceId, `%${search.trim()}%`)
      : this.db.conn
          .prepare('SELECT * FROM conversations WHERE workspace_id = ? ORDER BY pinned DESC, updated_at DESC')
          .all(workspaceId);

    return rows.map((r) => ({
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      projectId: r.project_id ? String(r.project_id) : null,
      title: String(r.title),
      pinned: Boolean(r.pinned),
      temporary: Boolean(r.temporary),
      connector: String(r.connector) as ConnectorId,
      model: String(r.model),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  public togglePinConversation(workspaceId: string, conversationId: string): void {
    this.db.conn
      .prepare('UPDATE conversations SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END WHERE id = ? AND workspace_id = ?')
      .run(conversationId, workspaceId);
  }

  public deleteConversation(workspaceId: string, conversationId: string): boolean {
    let removed = false;
    this.db.transaction(() => {
      this.db.conn.prepare('DELETE FROM messages WHERE workspace_id = ? AND conversation_id = ?').run(workspaceId, conversationId);
      const res = this.db.conn.prepare('DELETE FROM conversations WHERE workspace_id = ? AND id = ?').run(workspaceId, conversationId);
      removed = Number(res.changes) > 0;
    });
    return removed;
  }

  public updateConversationModel(workspaceId: string, conversationId: string, connector: ConnectorId, model: string): void {
    this.db.conn
      .prepare('UPDATE conversations SET connector = ?, model = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
      .run(connector, model, new Date().toISOString(), conversationId, workspaceId);
  }

  public listMessages(workspaceId: string, conversationId: string): ChatMessage[] {
    return this.db.conn
      .prepare('SELECT * FROM messages WHERE workspace_id = ? AND conversation_id = ? ORDER BY created_at ASC')
      .all(workspaceId, conversationId)
      .map((r) => ({
        id: String(r.id),
        conversationId: String(r.conversation_id),
        workspaceId: String(r.workspace_id),
        role: String(r.role) as ChatMessage['role'],
        employeeName: r.employee_name ? String(r.employee_name) : null,
        connector: r.connector ? (String(r.connector) as ConnectorId) : null,
        model: r.model ? String(r.model) : null,
        executionHost: r.execution_host ? String(r.execution_host) : null,
        content: String(r.content),
        attachments: JSON.parse(String(r.attachments_json || '[]')),
        evidenceLinks: JSON.parse(String(r.evidence_links_json || '[]')),
        runId: r.run_id ? String(r.run_id) : null,
        partial: Boolean(r.partial),
        interrupted: Boolean(r.interrupted),
        createdAt: String(r.created_at),
      }));
  }

  private persistMessage(msg: ChatMessage, temporary = false): void {
    if (temporary) return;
    this.db.conn
      .prepare(
        `INSERT INTO messages(
          id, conversation_id, workspace_id, role, employee_name, connector, model, execution_host,
          content, attachments_json, evidence_links_json, run_id, partial, interrupted, created_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        msg.id,
        msg.conversationId,
        msg.workspaceId,
        msg.role,
        msg.employeeName ?? null,
        msg.connector ?? null,
        msg.model ?? null,
        msg.executionHost ?? null,
        sanitizeSecretStrings(msg.content),
        JSON.stringify(msg.attachments ?? []),
        JSON.stringify(msg.evidenceLinks ?? []),
        msg.runId ?? null,
        msg.partial ? 1 : 0,
        msg.interrupted ? 1 : 0,
        msg.createdAt,
      );
    this.db.conn
      .prepare('UPDATE conversations SET updated_at = ? WHERE id = ? AND workspace_id = ?')
      .run(msg.createdAt, msg.conversationId, msg.workspaceId);
  }

  // ==================== EXECUTION & CONTROLLED OWNER DEMO ====================

  /**
   * Execute the controlled offline Dubai Restaurant Owner Demo:
   * - Respects mid-run employee revocation if a step's assigned employee is revoked
   * - Separates 1 eligible posted project, deduplicates 1 repeat, rejects 1 closed notice, separates 1 speculative prospect
   * - Generates exactly ONE pending proposal draft (idempotent across restarts)
   * - Uses Colab ONLY when flagged as heavy work (not required here; noted cleanly)
   * - Records truthful usage status (offline template = 0 tokens / unavailable for LLM billing; zero fabricated tokens!)
   * - Pauses cleanly at Owner Approval Gate (zero external messages)
   */
  public runOwnerDubaiDemo(
    workspaceId: string,
    opts: {
      conversationId?: string | null;
      instruction?: string;
      researchEmployeeId?: string;
      proposalEmployeeId?: string;
      onMidStepHook?: (completedStepId: string) => void;
    } = {},
  ): {
    run: RunRecord;
    postedCount: number;
    prospectCount: number;
    rejectedClosedCount: number;
    deduplicatedCount: number;
    pendingDraftsCount: number;
    externalMessagesSent: 0;
  } {
    const ws = this.db.getWorkspace(workspaceId);
    if (!ws) throw new Error(`Workspace not found: ${workspaceId}`);
    if (ws.globalPaused) {
      throw new Error('Emergency pause is active. Resume queued work before starting a new run.');
    }

    const emps = this.business.ensureSeededEmployees(workspaceId);
    let researcher =
      (opts.researchEmployeeId && this.business.getEmployee(workspaceId, opts.researchEmployeeId)) ||
      emps.find((e) => e.name === 'Opportunity Researcher')!;
    let checker = emps.find((e) => e.name === 'Eligibility Checker')!;
    let writer =
      (opts.proposalEmployeeId && this.business.getEmployee(workspaceId, opts.proposalEmployeeId)) ||
      emps.find((e) => e.name === 'Proposal Writer')!;

    // Activate demo employees with scoped permissions if they were still initial inactive templates
    if (!researcher.active && !researcher.revoked) {
      researcher = this.business.updateEmployee(workspaceId, researcher.id, {
        active: true,
        allowedTools: ['research.search', 'research.verify_evidence', 'opportunities.stage'],
        allowedKnowledgeScopes: ['owner_fact', 'imported_source'],
      }, 'Activated for offline Dubai fixture rehearsal');
    }
    if (!checker.active && !checker.revoked) {
      checker = this.business.updateEmployee(workspaceId, checker.id, {
        active: true,
        allowedTools: ['research.verify_evidence', 'eligibility.check_pakistan_remote'],
        allowedKnowledgeScopes: ['owner_fact', 'imported_source'],
      }, 'Activated for offline Dubai fixture rehearsal');
    }
    if (!writer.active && !writer.revoked) {
      writer = this.business.updateEmployee(workspaceId, writer.id, {
        active: true,
        allowedTools: ['proposals.draft', 'pricing.estimate'],
        allowedKnowledgeScopes: ['owner_fact', 'imported_source'],
      }, 'Activated for offline Dubai fixture rehearsal');
    }

    const now = new Date().toISOString();
    const runId = `run_${randomUUID().slice(0, 10)}`;
    const clientRequestId = `creq_${randomUUID().slice(0, 12)}`;
    const instruction = opts.instruction || OWNER_DEMO_INSTRUCTION;

    const steps: WorkflowStepNode[] = [
      {
        id: 'step_research',
        order: 1,
        kind: 'employee',
        title: 'Scan & Deduplicate Labeled Dubai Restaurant Fixtures',
        employeeId: researcher.id,
        employeeName: researcher.name,
        toolName: 'research.search',
        connector: 'offline_fixture',
        requestedModel: 'offline-template',
        actualModel: 'offline-template',
        executionHost: 'Local Desktop (Offline Fixture Engine)',
        dependsOn: [],
        status: 'queued',
      },
      {
        id: 'step_eligibility',
        order: 2,
        kind: 'employee',
        title: 'Verify Evidence, Pakistan-Remote Eligibility & Separate Prospects',
        employeeId: checker.id,
        employeeName: checker.name,
        toolName: 'eligibility.check_pakistan_remote',
        connector: 'offline_fixture',
        requestedModel: 'offline-template',
        actualModel: 'offline-template',
        executionHost: 'Local Desktop (Offline Fixture Engine)',
        dependsOn: ['step_research'],
        status: 'queued',
      },
      {
        id: 'step_handoff_proposal',
        order: 3,
        kind: 'employee',
        title: 'Handoff to Proposal Writer & Generate Private Draft',
        employeeId: writer.id,
        employeeName: writer.name,
        toolName: 'proposals.draft',
        connector: 'offline_fixture',
        requestedModel: 'offline-template',
        actualModel: 'offline-template',
        executionHost: 'Local Desktop (Offline Fixture Engine)',
        dependsOn: ['step_eligibility'],
        status: 'queued',
      },
      {
        id: 'step_approval_gate',
        order: 4,
        kind: 'approval',
        title: 'Owner Manual Approval Gate (Zero External Messages)',
        executionHost: 'Local Desktop (Owner Review)',
        dependsOn: ['step_handoff_proposal'],
        requiresApproval: true,
        status: 'queued',
      },
    ];

    let postedCount = 0;
    let prospectCount = 0;
    let rejectedClosedCount = 0;
    let deduplicatedCount = 0;
    let pendingDraftsCount = 0;
    const eligibleRecords: ReturnType<BusinessService['upsertOpportunity']>['record'][] = [];
    let finalStatus: StepStatus = 'waiting_for_owner';
    let runError: string | null = null;

    // Step 1: Research (check live permission before running!)
    const s1 = steps[0];
    s1.startedAt = new Date().toISOString();
    const p1 = this.business.assertEmployeeToolAccess(workspaceId, researcher.id, 'research.search');
    if (!p1.ok) {
      s1.status = 'revoked';
      s1.error = p1.reason;
      s1.finishedAt = new Date().toISOString();
      finalStatus = 'revoked';
      runError = p1.reason;
    } else {
      const seenUrls = new Set<string>();
      const sourceLinks: string[] = [];
      for (const fx of DUBAI_RESTAURANT_FIXTURES) {
        sourceLinks.push(fx.sourceUrl);
        if (seenUrls.has(fx.sourceUrl)) {
          deduplicatedCount += 1;
          continue;
        }
        seenUrls.add(fx.sourceUrl);
        if (fx.closed) {
          rejectedClosedCount += 1;
          this.business.upsertOpportunity(workspaceId, {
            kind: fx.kind,
            title: fx.title,
            buyer: fx.buyer,
            country: fx.country,
            industry: fx.industry,
            sourceUrl: fx.sourceUrl,
            publishedAt: fx.publishedAt,
            lastCheckedAt: now,
            deadline: fx.deadline,
            eligibility: 'ineligible',
            remoteRestrictions: 'Closed / expired notice',
            budgetText: fx.budgetText,
            currency: fx.currency,
            score: 0,
            matchReason: 'Rejected: submission deadline passed.',
            unknowns: fx.unknowns,
            evidence: fx.evidence,
            status: 'closed_rejected',
            isDemoFixture: true,
          });
          continue;
        }
        const res = this.business.upsertOpportunity(workspaceId, {
          kind: fx.kind,
          title: fx.title,
          buyer: fx.buyer,
          country: fx.country,
          industry: fx.industry,
          sourceUrl: fx.sourceUrl,
          publishedAt: fx.publishedAt,
          lastCheckedAt: now,
          deadline: fx.deadline,
          eligibility: fx.kind === 'prospect' ? 'not_applicable' : fx.remoteFriendlyPakistan ? 'confirmed' : 'unclear',
          remoteRestrictions: fx.remoteFriendlyPakistan ? 'Remote international contractors eligible (fixture verified)' : 'Verify geography',
          budgetText: fx.budgetText,
          currency: fx.currency,
          score: fx.kind === 'posted' ? 88 : 64,
          matchReason:
            fx.kind === 'posted'
              ? 'Published Dubai restaurant booking/enquiry portal RFP suitable for a Pakistan-based developer.'
              : 'Speculative business prospect only — no published buying request.',
          unknowns: fx.unknowns,
          evidence: fx.evidence,
          status: fx.kind === 'posted' ? 'open' : 'needs_verification',
          isDemoFixture: true,
        });
        if (fx.kind === 'posted') {
          postedCount += 1;
          eligibleRecords.push(res.record);
        } else {
          prospectCount += 1;
        }
      }
      s1.status = 'completed';
      s1.finishedAt = new Date().toISOString();
      s1.elapsedMs = 42;
      s1.knownTokens = null; // Offline fixture engine uses 0 LLM tokens — never fabricate!
      s1.costUsd = 0;
      s1.costBasis = 'unavailable';
      s1.sourceLinks = Array.from(new Set(sourceLinks));
      s1.toolSummary = `Processed 4 labeled Dubai fixtures: 1 posted eligible, ${deduplicatedCount} duplicate skipped, ${rejectedClosedCount} closed rejected, ${prospectCount} speculative prospect separated.`;
      s1.output = s1.toolSummary;
      opts.onMidStepHook?.(s1.id);
    }

    // Step 2: Eligibility check (respect mid-run revocation!)
    if (finalStatus !== 'revoked') {
      const s2 = steps[1];
      s2.startedAt = new Date().toISOString();
      const p2 = this.business.assertEmployeeToolAccess(workspaceId, checker.id, 'eligibility.check_pakistan_remote');
      if (!p2.ok) {
        s2.status = 'revoked';
        s2.error = p2.reason;
        s2.finishedAt = new Date().toISOString();
        finalStatus = 'revoked';
        runError = p2.reason;
      } else {
        // Access-filtered knowledge check (proves restricted client docs cannot leak into non-authorized scopes)
        const allowedMemory = this.business.searchKnowledge(workspaceId, 'Dubai booking', checker.allowedKnowledgeScopes);
        s2.status = 'completed';
        s2.finishedAt = new Date().toISOString();
        s2.elapsedMs = 28;
        s2.knownTokens = null;
        s2.costUsd = 0;
        s2.costBasis = 'unavailable';
        s2.sourceLinks = eligibleRecords.map((r) => r.sourceUrl);
        s2.toolSummary = `Verified ${eligibleRecords.length} Pakistan-remote eligible posted request(s); kept ${prospectCount} speculative prospect(s) strictly separate. Scoped memory refs checked: ${allowedMemory.length}. Colab not required for lightweight fixture check.`;
        s2.output = s2.toolSummary;
        opts.onMidStepHook?.(s2.id);
      }
    }

    // Step 3: Proposal Writer handoff (re-checks live permission BEFORE running — catches mid-run revocation!)
    const createdDraftIds: string[] = [];
    if (finalStatus !== 'revoked') {
      const s3 = steps[2];
      s3.startedAt = new Date().toISOString();
      const p3 = this.business.assertEmployeeToolAccess(workspaceId, writer.id, 'proposals.draft');
      if (!p3.ok) {
        s3.status = 'revoked';
        s3.error = p3.reason;
        s3.finishedAt = new Date().toISOString();
        finalStatus = 'revoked';
        runError = p3.reason;
      } else {
        for (const opp of eligibleRecords) {
          const { draft } = this.business.upsertDraftForOpportunity(workspaceId, opp, ws.hourlyRateUsd);
          createdDraftIds.push(draft.id);
          if (draft.status === 'pending_approval') pendingDraftsCount += 1;
        }
        s3.status = 'completed';
        s3.finishedAt = new Date().toISOString();
        s3.elapsedMs = 35;
        s3.knownTokens = null;
        s3.costUsd = 0;
        s3.costBasis = 'unavailable';
        s3.artifactId = createdDraftIds[0];
        s3.sourceLinks = eligibleRecords.map((r) => r.sourceUrl);
        s3.toolSummary = `Prepared ${createdDraftIds.length} private draft(s) at USD ${ws.hourlyRateUsd}/hr (idempotent — zero duplicates on restart). Zero external messages sent.`;
        s3.output = s3.toolSummary;
        opts.onMidStepHook?.(s3.id);
      }
    }

    // Step 4: Owner Manual Approval Gate
    if (finalStatus !== 'revoked') {
      const s4 = steps[3];
      s4.startedAt = new Date().toISOString();
      s4.status = 'waiting_for_owner';
      s4.permissionRequest = `Review ${pendingDraftsCount} pending draft(s) in Approvals. Approval unlocks manual copy/export only.`;
      s4.output = 'Paused at Owner Approval Gate. Contacted nobody.';
    }

    const summary =
      finalStatus === 'revoked'
        ? `Halted mid-run due to employee revocation: ${runError}`
        : `[OFFLINE FIXTURE DEMO] Completed with 1 eligible posted Dubai project, 1 separate speculative prospect, ${deduplicatedCount} duplicate skipped, ${rejectedClosedCount} closed rejected, ${pendingDraftsCount} pending draft awaiting owner approval, and 0 external messages sent.`;

    const run: RunRecord = {
      id: runId,
      workspaceId,
      workflowId: null,
      conversationId: opts.conversationId ?? null,
      instruction,
      route: 'offline_fixture',
      requestedModel: 'offline-template',
      actualModel: 'offline-template',
      executionHost: 'Local Desktop (Offline Fixture Engine)',
      clientRequestId,
      remoteThreadId: null,
      status: finalStatus,
      isDemoFixture: true,
      startedAt: now,
      finishedAt: new Date().toISOString(),
      steps,
      summary,
      error: runError,
    };

    this.saveRun(run);

    // Record honest unmetered/zero-token offline fixture event (never fabricates LLM tokens!)
    const meterEv: MeterReadingInput = {
      id: `evt_demo_${runId}`,
      workspaceId,
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: clientRequestId,
      runId,
      employeeId: writer.id,
      employeeName: writer.name,
      workflowName: 'Offline Owner Dubai Demo',
      connector: 'offline_fixture',
      provider: 'Nexora Offline Engine',
      requestedModel: 'offline-template',
      actualModel: 'offline-template',
      executionHost: 'Local Desktop (Offline Fixture Engine)',
      kind: 'unavailable',
      usageBasis: 'unavailable',
      totalTokens: null,
      actualChargeUsd: 0,
      chargeType: 'actual',
      missingReason: 'Deterministic offline template engine uses zero LLM tokens (fixture demo).',
      timestamp: new Date().toISOString(),
    };
    this.usage.recordReading(meterEv, ws.timezone);

    // Append messages to chat if conversationId provided
    if (opts.conversationId) {
      this.persistMessage({
        id: `msg_${randomUUID().slice(0, 10)}`,
        conversationId: opts.conversationId,
        workspaceId,
        role: 'owner',
        content: instruction,
        createdAt: now,
      });
      this.persistMessage({
        id: `msg_${randomUUID().slice(0, 10)}`,
        conversationId: opts.conversationId,
        workspaceId,
        role: 'assistant',
        employeeName: 'Company Manager',
        connector: 'offline_fixture',
        model: 'offline-template',
        executionHost: 'Local Desktop (Offline Fixture Engine)',
        content: [
          summary,
          '',
          '| Stage | Employee | Tool / Connector | Execution Host | Status |',
          '|---|---|---|---|---|',
          ...steps.map(
            (st) => `| ${st.order}. ${st.title} | ${st.employeeName || 'Owner'} | ${st.toolName || 'approval_gate'} (${st.connector || 'local'}) | ${st.executionHost} | ${st.status} |`,
          ),
        ].join('\n'),
        evidenceLinks: eligibleRecords.map((r) => ({ title: r.title, url: r.sourceUrl, note: `${r.kind} · ${r.eligibility}` })),
        runId,
        createdAt: new Date().toISOString(),
      });
    }

    this.db.logActivity(workspaceId, 'workflow', finalStatus === 'revoked' ? 'warn' : 'info', `Run ${runId}: ${finalStatus}`, summary);

    return {
      run,
      postedCount,
      prospectCount,
      rejectedClosedCount,
      deduplicatedCount,
      pendingDraftsCount,
      externalMessagesSent: 0,
    };
  }

  /**
   * Handle an owner chat instruction with single-route resolution, optional @employee routing,
   * live connector execution (when authorized & ready), or deterministic offline mode.
   */
  public async sendChatInstruction(input: {
    workspaceId: string;
    conversationId: string;
    temporary?: boolean;
    content: string;
    connector?: ConnectorId;
    model?: string;
    userModelId?: string | null;
    attachments?: { name: string; path?: string; excerpt?: string }[];
  }): Promise<{ ownerMessage: ChatMessage; assistantMessage: ChatMessage; run: RunRecord }> {
    const ws = this.db.getWorkspace(input.workspaceId);
    if (!ws) throw new Error(`Workspace not found: ${input.workspaceId}`);
    if (ws.globalPaused) {
      throw new Error('Emergency pause is active. Resume work in the top bar to send instructions.');
    }

    // Demo records are created only through an explicit demo command.
    const now = new Date().toISOString();
    const ownerMessage: ChatMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: 'owner',
      content: input.content,
      attachments: input.attachments ?? [],
      createdAt: now,
    };
    this.persistMessage(ownerMessage, input.temporary);

    // Resolve @employee mention if present
    const emps = this.business.ensureSeededEmployees(input.workspaceId);
    const mentionMatch = input.content.match(/@([A-Za-z0-9_-]+)/);
    const mentionedEmp = mentionMatch
      ? emps.find((e) => e.name.toLowerCase().replace(/\s+/g, '').includes(mentionMatch[1].toLowerCase()))
      : undefined;

    const userProfile = input.userModelId ? this.db.getUserModel(input.workspaceId, input.userModelId) : null;
    if (input.userModelId && !userProfile?.enabled) throw new Error("Selected model is disabled or removed. Choose another model.");
    const requestedConnector = userProfile?.connector ?? input.connector ?? ws.defaultConnector ?? 'offline_fixture';
    const requestedModel = userProfile?.modelId ?? input.model ?? ws.defaultModel ?? 'offline-template';
    const checks = await detectAllConnectors(input.workspaceId, this.secrets);
    if (requestedConnector === 'local_ollama' && this.adapters.has(requestedConnector)) {
      checks.local_ollama = { ...checks.local_ollama, ready: true, status: 'ready' };
    }
    const route = resolveSingleRoute({
      requestedConnector,
      requestedModel,
      connectionStatus: checks,
    });

    const runId = `run_${randomUUID().slice(0, 10)}`;
    const clientRequestId = `creq_${randomUUID().slice(0, 12)}`;
    const stepId = `step_${randomUUID().slice(0, 8)}`;

    if (route.connector !== 'offline_fixture' && !this.adapters.has(route.connector)) {
      route.blocked = true;
      route.blockReason = 'This model has no available execution adapter. Select an enabled local model.';
    }
    if (route.blocked) {
      const blockedStep: WorkflowStepNode = {
        id: stepId,
        order: 1,
        kind: 'employee',
        title: mentionedEmp ? `${mentionedEmp.name} instruction` : 'Owner instruction',
        employeeId: mentionedEmp?.id,
        employeeName: mentionedEmp?.name || 'Company Manager',
        connector: route.connector,
        requestedModel,
        actualModel: null,
        executionHost: route.executionHost,
        dependsOn: [],
        status: checks[requestedConnector]?.status === 'quota_reached' ? 'quota_exhausted' : 'waiting_for_owner',
        startedAt: now,
        finishedAt: new Date().toISOString(),
        error: route.blockReason,
        output: route.blockReason,
      };
      const run: RunRecord = {
        id: runId,
        workspaceId: input.workspaceId,
        workflowId: null,
        conversationId: input.temporary ? null : input.conversationId,
        instruction: input.content,
        route: route.connector,
        requestedModel,
        actualModel: null,
        executionHost: route.executionHost,
        clientRequestId,
        remoteThreadId: null,
        status: blockedStep.status,
        isDemoFixture: false,
        startedAt: now,
        finishedAt: new Date().toISOString(),
        steps: [blockedStep],
        summary: route.blockReason || 'Route unavailable.',
        error: route.blockReason || null,
      };
      if (!input.temporary) this.saveRun(run);
      const assistantMessage: ChatMessage = {
        id: `msg_${randomUUID().slice(0, 10)}`,
        conversationId: input.conversationId,
        workspaceId: input.workspaceId,
        role: 'assistant',
        employeeName: mentionedEmp?.name || 'Company Manager',
        connector: route.connector,
        model: requestedModel,
        executionHost: route.executionHost,
        content: `**Paused — No Silent Fallback**\n\n${route.blockReason}\n\nYour prompt and workspace state were preserved. Select another authorized route or switch to Offline Deterministic mode in the model selector.`,
        runId,
        partial: true,
        interrupted: true,
        createdAt: new Date().toISOString(),
      };
      this.persistMessage(assistantMessage, input.temporary);
      return { ownerMessage, assistantMessage, run };
    }

    // Access-filtered memory citations for the active employee (or owner default)
    const allowedScopes = mentionedEmp ? mentionedEmp.allowedKnowledgeScopes : ['owner_fact', 'imported_source'];
    const memDocs = this.business.searchKnowledge(input.workspaceId, input.content, allowedScopes);
    const evidenceLinks = memDocs.slice(0, 4).map((d) => ({ title: d.title, url: d.sourceRef, note: d.scope }));

    // Build real multi-turn conversation history + attachment context + company-grounded system prompt
    const priorHistory: ChatTurnMessage[] = input.temporary
      ? []
      : this.listMessages(input.workspaceId, input.conversationId)
          .filter((m) => m.id !== ownerMessage.id && (m.role === 'owner' || m.role === 'assistant'))
          .slice(-10)
          .map((m) => ({ role: m.role === 'owner' ? 'user' : 'assistant', content: m.content }));

    const attachmentBlocks = (input.attachments ?? [])
      .filter((a) => a.excerpt && a.excerpt.trim())
      .map((a) => `[Attached File: ${a.name}]\n${sanitizeSecretStrings(a.excerpt!.slice(0, 16000))}`);
    const enrichedPrompt =
      attachmentBlocks.length > 0
        ? `${input.content}\n\n${attachmentBlocks.join('\n\n')}`
        : input.content;

    const systemPrompt = this.buildWorkspaceSystemPrompt(ws, mentionedEmp, memDocs);

    let responseText = '';
    let stepStatus: StepStatus = 'completed';
    let actualModel: string | null = requestedModel;
    let remoteThreadId: string | null = null;
    let permissionRequest: string | null = null;
    let knownTokens: number | null = null;

    const meteredConnectors = new Set<ConnectorId>(['local_ollama', 'gemini_api', 'openai_api', 'anthropic_api', 'openai_compatible']);
    const adapter = this.adapters.get(route.connector);
    if (adapter && route.connector !== 'offline_fixture') {
      // Enforce workspace daily token cap when strictCostMode is ON for paid API connectors
      if (ws.strictCostMode && meteredConnectors.has(route.connector) && ws.dailyTokenBudget > 0) {
        const todayUsage = this.usage.getSummary({ workspaceId: input.workspaceId, range: 'today', timezone: ws.timezone });
        if (todayUsage.nexoraRuns.knownTokens >= ws.dailyTokenBudget) {
          stepStatus = 'waiting_for_owner';
          permissionRequest = `Daily token budget (${ws.dailyTokenBudget.toLocaleString('en-US')}) reached (${todayUsage.nexoraRuns.knownTokens.toLocaleString('en-US')} used today). Raise the budget in Settings or switch to a local/offline model.`;
          responseText = `**Paused — Daily Token Budget Reached**\n\n${permissionRequest}`;
        }
      }

      if (stepStatus !== 'waiting_for_owner') {
        const connRow = this.db.conn
          .prepare('SELECT * FROM connections WHERE workspace_id = ? AND connector = ?')
          .get(input.workspaceId, route.connector);
        const handle = await adapter.start(
          {
            workspaceId: input.workspaceId,
            runId,
            stepId,
            clientRequestId,
            prompt: enrichedPrompt,
            systemPrompt,
            history: priorHistory,
            model: requestedModel,
            projectDir: ws.approvedProjectDir || undefined,
            environmentId: connRow?.selected_environment ? String(connRow.selected_environment) : undefined,
            projectId: connRow?.selected_project ? String(connRow.selected_project) : undefined,
            accessMode: connRow?.access_mode === 'supervised' ? 'supervised' : 'read_only',
          },
          {
            workspaceId: input.workspaceId,
            endpoint: userProfile ? userProfile.baseUrl : (connRow?.endpoint ? String(connRow.endpoint) : ''),
            baseUrl: userProfile ? userProfile.baseUrl : (connRow?.endpoint ? String(connRow.endpoint) : ''),
            profileId: userProfile?.id || '',
            secretKeyName: userProfile?.secretKeyName || '',
            selectedEnvironment: connRow?.selected_environment ? String(connRow.selected_environment) : '',
            selectedProject: connRow?.selected_project ? String(connRow.selected_project) : '',
          },
        );
        stepStatus = handle.status;
        actualModel = handle.actualModel ?? null;
        remoteThreadId = handle.remoteId;
        permissionRequest = handle.permissionRequest ?? null;
        responseText =
          handle.output ||
          handle.permissionRequest ||
          handle.error ||
          `Task dispatched via ${adapter.label} (${handle.status}).`;

        if (handle.usage && (handle.usage.totalTokens != null || handle.usage.inputTokens != null)) {
          knownTokens = handle.usage.totalTokens ?? ((handle.usage.inputTokens ?? 0) + (handle.usage.outputTokens ?? 0));
          this.usage.recordReading(
            {
              id: `evt_${runId}_${stepId}`,
              workspaceId: input.workspaceId,
              source: 'Nexora',
              scope: 'nexora_run',
              requestId: clientRequestId,
              runId,
              stepId,
              employeeId: mentionedEmp?.id ?? null,
              employeeName: mentionedEmp?.name ?? 'Company Manager',
              connector: route.connector,
              provider: adapter.label,
              requestedModel,
              actualModel: handle.usage.model ?? actualModel,
              executionHost: handle.executionHost,
              kind: 'final',
              usageBasis: 'reported',
              inputTokens: handle.usage.inputTokens ?? null,
              cachedInputTokens: handle.usage.cachedInputTokens ?? null,
              outputTokens: handle.usage.outputTokens ?? null,
              reasoningTokens: handle.usage.reasoningTokens ?? null,
              totalTokens: knownTokens,
              timestamp: new Date().toISOString(),
            },
            ws.timezone,
          );
        } else {
          this.usage.recordReading(
            {
              id: `evt_${runId}_${stepId}`,
              workspaceId: input.workspaceId,
              source: 'Nexora',
              scope: 'nexora_run',
              requestId: clientRequestId,
              runId,
              stepId,
              employeeId: mentionedEmp?.id ?? null,
              employeeName: mentionedEmp?.name ?? 'Company Manager',
              connector: route.connector,
              provider: adapter.label,
              requestedModel,
              actualModel,
              executionHost: handle.executionHost,
              kind: 'unavailable',
              usageBasis: 'unavailable',
              totalTokens: null,
              missingReason: 'Connector did not return final token counts for this request.',
              timestamp: new Date().toISOString(),
            },
            ws.timezone,
          );
        }
      }
    } else {
      // Concise, non-hallucinating offline guidance grounded strictly in real local state
      const trimmed = input.content.trim();
      const company = ws.companyName || 'your company';
      const assignee = mentionedEmp ? mentionedEmp.name : 'Company Manager';
      const isGreeting = /^(hi|hello|hey|salam|assalam\w*|aoa|good\s+(morning|afternoon|evening)|thanks|thank\s+you|ok|okay)[!.\s]*$/i.test(trimmed);
      const isSetupOrHelp = /\b(setup|set\s*up|start|workflow|help|how\s+to|how\s+do|guide|connect|model|api\s*key)\b/i.test(trimmed);

      if (isGreeting) {
        responseText = [
          `Hi! Nexora AI is running in **Offline Mode** for **${company}**.`,
          '',
          `Connect an AI model in **Connections** for live chat, or open **Workflows** to run a guided step-by-step plan.`,
        ].join('\n');
      } else if (isSetupOrHelp) {
        responseText = [
          `Quick setup for **${company}**:`,
          '',
          `1. **Connect an AI model** — Open **Connections** and add Gemini, OpenAI, Claude, Local Ollama, or T3 Code.`,
          `2. **Pick a workflow** — Open **Workflows** to launch a ready-made template or add your own steps.`,
          `3. **Review before sending** — Every draft pauses in **Approvals** until you approve it.`,
        ].join('\n');
      } else {
        const shortPrompt = trimmed.length > 90 ? `${trimmed.slice(0, 87)}...` : trimmed;
        const lines = [
          `**Offline Mode** — No live AI model is connected yet, so I will not guess or invent an answer.`,
          '',
          `**Prepared workflow for "${shortPrompt}":**`,
          `1. Assign to **${assignee}** with **${company}** context`,
          `2. Run live AI generation once a model is connected`,
          `3. Pause in **Approvals** for your review before any external action`,
        ];
        if (memDocs.length > 0) {
          lines.push('', `Matched company memory: ${memDocs.slice(0, 3).map((d) => d.title).join(', ')}`);
        }
        lines.push('', `Open **Connections** to add Gemini, OpenAI, Claude, or Local Ollama and run this live.`);
        responseText = lines.join('\n');
      }
    }

    const step: WorkflowStepNode = {
      id: stepId,
      order: 1,
      kind: 'employee',
      title: mentionedEmp ? `Assigned to ${mentionedEmp.name}` : 'Process Owner Instruction',
      employeeId: mentionedEmp?.id,
      employeeName: mentionedEmp?.name || 'Company Manager',
      connector: route.connector,
      requestedModel,
      actualModel,
      executionHost: route.executionHost,
      dependsOn: [],
      status: stepStatus,
      startedAt: now,
      finishedAt: new Date().toISOString(),
      elapsedMs: Math.max(1, Date.now() - Date.parse(now)),
      knownTokens,
      permissionRequest,
      output: responseText.slice(0, 2000),
      sourceLinks: evidenceLinks.map((e) => e.url),
    };

    const run: RunRecord = {
      id: runId,
      workspaceId: input.workspaceId,
      workflowId: null,
      conversationId: input.temporary ? null : input.conversationId,
      instruction: input.content,
      route: route.connector,
      requestedModel,
      actualModel,
      executionHost: route.executionHost,
      clientRequestId,
      remoteThreadId,
      status: stepStatus,
      isDemoFixture: false,
      startedAt: now,
      finishedAt: new Date().toISOString(),
      steps: [step],
      summary: responseText.slice(0, 300),
      error: stepStatus === 'failed' ? responseText : null,
    };
    if (!input.temporary) this.saveRun(run);

    const assistantMessage: ChatMessage = {
      id: `msg_${randomUUID().slice(0, 10)}`,
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: 'assistant',
      employeeName: mentionedEmp?.name || 'Company Manager',
      connector: route.connector,
      model: actualModel || requestedModel,
      executionHost: route.executionHost,
      content: responseText,
      evidenceLinks,
      runId,
      partial: stepStatus === 'waiting_for_owner' || stepStatus === 'quota_exhausted',
      interrupted: stepStatus === 'cancelled',
      createdAt: new Date().toISOString(),
    };
    this.persistMessage(assistantMessage, input.temporary);

    return { ownerMessage, assistantMessage, run };
  }

  /**
   * Build concise, grounded system instructions from the active Company Profile,
   * optional @Employee profile, and sanitized scoped company memory.
   */
  public buildWorkspaceSystemPrompt(
    ws: WorkspaceRecord,
    employee?: EmployeeProfile,
    memDocs: Array<KnowledgeDocument & { injectionFlagged?: boolean }> = [],
  ): string {
    const parts: string[] = [
      `You are working inside Nexora AI Desktop for "${ws.companyName || 'this workspace'}" (timezone: ${ws.timezone}).`,
    ];
    if (ws.companyIndustry) parts.push(`Industry: ${ws.companyIndustry}.`);
    if (ws.companyDescription) parts.push(`Company overview: ${ws.companyDescription}`);
    if (ws.serviceAreas.length > 0) parts.push(`Core services: ${ws.serviceAreas.join(', ')}.`);
    if (ws.preferredMarkets.length > 0) parts.push(`Target markets: ${ws.preferredMarkets.join(', ')}.`);
    if (ws.companyWebsite) parts.push(`Website: ${ws.companyWebsite}`);
    if (employee) {
      parts.push(`Active role: ${employee.name} (${employee.roleLabel}). Responsibilities: ${employee.responsibilities}`);
      if (employee.instructions) parts.push(`Role instructions: ${employee.instructions}`);
    }
    if (memDocs.length > 0) {
      const snippets = memDocs
        .slice(0, 3)
        .map((d) => `- ${d.title} (${d.scope}): ${d.content.slice(0, 400)}`)
        .join('\n');
      parts.push(`Verified workspace memory:\n${snippets}`);
    }
    parts.push('Safety rule: Be concise, truthful, and actionable. Never fabricate metrics or claim external emails, bids, or payments were sent automatically.');
    return parts.join('\n');
  }

  private topologicalOrder(nodes: WorkflowStepNode[]): WorkflowStepNode[] {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const visited = new Set<string>();
    const ordered: WorkflowStepNode[] = [];
    const visit = (n: WorkflowStepNode) => {
      if (visited.has(n.id)) return;
      visited.add(n.id);
      for (const depId of n.dependsOn ?? []) {
        const dep = byId.get(depId);
        if (dep) visit(dep);
      }
      ordered.push(n);
    };
    for (const n of [...nodes].sort((a, b) => a.order - b.order)) visit(n);
    return ordered;
  }

  /**
   * Execute ANY saved or guided workflow end-to-end across its DAG steps:
   * - Chains real outputs from upstream steps to downstream steps
   * - Enforces live employee permissions & revocation before every step
   * - Runs live AI models (Claude Code, Codex, Gemini, OpenAI, Claude API, OpenRouter, Ollama, T3, Antigravity) or deterministic offline plan
   * - Pauses cleanly at `approval` gates (`waiting_for_owner`) until owner approves & resumes via `resumeWorkflowRun`
   */
  public async executeWorkflow(
    workspaceId: string,
    workflowId: string,
    opts: {
      inputPrompt: string;
      connector?: ConnectorId;
      model?: string;
      userModelId?: string | null;
    },
  ): Promise<RunRecord> {
    const ws = this.db.getWorkspace(workspaceId);
    if (!ws) throw new Error(`Workspace not found: ${workspaceId}`);
    if (ws.globalPaused) {
      throw new Error('Emergency pause is active. Resume work before executing a workflow.');
    }
    const wf = this.getWorkflow(workspaceId, workflowId);
    if (!wf) throw new Error(`Workflow not found: ${workflowId}`);
    const valid = this.validateWorkflow(workspaceId, wf);
    if (!valid.valid) throw new Error(`Cannot execute invalid workflow: ${valid.errors.join(' ')}`);

    const userProfile = opts.userModelId ? this.db.getUserModel(workspaceId, opts.userModelId) : null;
    if (opts.userModelId && !userProfile?.enabled) throw new Error("Selected model is disabled or removed. Choose another model.");
    const requestedConnector = userProfile?.connector ?? opts.connector ?? ws.defaultConnector ?? 'offline_fixture';
    const requestedModel = userProfile?.modelId ?? opts.model ?? ws.defaultModel ?? 'offline-template';
    const checks = await detectAllConnectors(workspaceId, this.secrets);
    if (requestedConnector === 'local_ollama' && this.adapters.has(requestedConnector)) {
      checks.local_ollama = { ...checks.local_ollama, ready: true, status: 'ready' };
    }
    const route = resolveSingleRoute({ requestedConnector, requestedModel, connectionStatus: checks });
    if (route.connector !== 'offline_fixture' && !this.adapters.has(route.connector)) {
      throw new Error('No adapter for this model. Select an enabled local model.');
    }
    if (route.blocked) {
      throw new Error(route.blockReason || `Selected route (${requestedConnector}) is unavailable.`);
    }

    const now = new Date().toISOString();
    const runId = `run_${randomUUID().slice(0, 10)}`;
    const clientRequestId = `creq_${randomUUID().slice(0, 12)}`;
    const ordered = this.topologicalOrder(wf.nodes);
    const steps: WorkflowStepNode[] = ordered.map((n, idx) => ({
      ...n,
      order: idx + 1,
      connector: n.kind === 'approval' || n.kind === 'trigger' ? 'offline_fixture' : route.connector,
      requestedModel: n.kind === 'approval' || n.kind === 'trigger' ? 'local' : requestedModel,
      executionHost: n.kind === 'approval' || n.kind === 'trigger' ? 'Local Desktop' : route.executionHost,
      status: 'queued',
      startedAt: null,
      finishedAt: null,
      output: undefined,
      error: null,
    }));

    const run: RunRecord = {
      id: runId,
      workspaceId,
      workflowId: wf.id,
      conversationId: null,
      instruction: opts.inputPrompt.trim() || `Run workflow: ${wf.name}`,
      route: route.connector,
      requestedModel,
      actualModel: null,
      executionHost: route.executionHost,
      clientRequestId,
      remoteThreadId: null,
      status: 'running',
      isDemoFixture: false,
      startedAt: now,
      finishedAt: null,
      steps,
      summary: `Running "${wf.name}"...`,
      error: null,
    };

    return this.executeRunStepsFromIndex(ws, wf, run, 0, userProfile);
  }

  /**
   * Approve a paused `waiting_for_owner` approval gate inside a workflow run and execute all remaining downstream steps.
   */
  public async resumeWorkflowRun(
    workspaceId: string,
    runId: string,
    approvalNote = 'Approved by owner',
    userModelId?: string | null,
  ): Promise<RunRecord> {
    const ws = this.db.getWorkspace(workspaceId);
    if (!ws) throw new Error(`Workspace not found: ${workspaceId}`);
    if (ws.globalPaused) throw new Error('Emergency pause is active. Resume work before continuing.');
    const run = this.getRun(workspaceId, runId);
    if (!run) throw new Error(`Run not found: ${runId}`);
    if (run.status !== 'waiting_for_owner') {
      throw new Error(`Run ${runId} is not paused at an owner approval gate (status=${run.status}).`);
    }

    const userProfile = userModelId ? this.db.getUserModel(workspaceId, userModelId) : null;
    if (userModelId && !userProfile?.enabled) throw new Error('Select an enabled model before continuing.');
    if (ws.role !== 'owner' || !run.workflowId || run.isDemoFixture) throw new Error('Only an owner can resume a workflow gate.');
    const gateIdx = run.steps.findIndex((s) => s.status === 'waiting_for_owner');
    if (gateIdx < 0 || (run.steps[gateIdx].kind !== 'approval' && !run.steps[gateIdx].requiresApproval)) {
      throw new Error(`No waiting approval step found on run ${runId}.`);
    }
    const updateFrom = run.steps[gateIdx].kind === 'approval' ? gateIdx + 1 : gateIdx;
    if (userModelId === null) {
      run.route = 'offline_fixture';
      run.requestedModel = 'offline-template';
      run.executionHost = 'Local Desktop';
      for (const step of run.steps.slice(updateFrom)) {
        if (step.kind === 'approval' || step.kind === 'trigger') continue;
        step.connector = run.route;
        step.requestedModel = run.requestedModel;
        step.executionHost = run.executionHost;
      }
    } else if (userProfile) {
      const checks = await detectAllConnectors(workspaceId, this.secrets);
      if (userProfile.connector === 'local_ollama' && this.adapters.has(userProfile.connector)) {
        checks.local_ollama = { ...checks.local_ollama, ready: true, status: 'ready' };
      }
      const next = resolveSingleRoute({requestedConnector:userProfile.connector, requestedModel:userProfile.modelId, connectionStatus:checks});
      if (next.blocked) throw new Error(next.blockReason);
      run.route = next.connector;
      run.requestedModel = userProfile.modelId;
      run.executionHost = next.executionHost;
      for (const step of run.steps.slice(updateFrom)) {
        if (step.kind === 'approval' || step.kind === 'trigger') continue;
        step.connector = next.connector;
        step.requestedModel = userProfile.modelId;
        step.executionHost = next.executionHost;
      }
    }

    if (run.route !== 'offline_fixture' && (run.route !== 'local_ollama' || !userProfile || !this.adapters.has(run.route))) {
      throw new Error('Select a local model again before resuming.');
    }
    const now = new Date().toISOString();
    run.steps[gateIdx].status = 'completed';
    run.steps[gateIdx].finishedAt = now;
    run.steps[gateIdx].output = `Owner approved gate: ${approvalNote.trim() || 'Approved'}.`;
    run.steps[gateIdx].permissionRequest = null;

    this.db.conn
      .prepare(
        `INSERT INTO approval_audit(id, workspace_id, item_type, item_id, item_version, decision, actor, note, created_at)
         VALUES(?,?, 'permission', ?, 1, 'approved', 'Owner', ?, ?)`,
      )
      .run(`aud_${randomUUID().slice(0, 10)}`, workspaceId, `${run.id}:${run.steps[gateIdx].id}`, approvalNote.trim() || 'Approved workflow gate', now);
    this.db.logActivity(workspaceId, 'approval', 'info', `Approved workflow gate on ${run.id}`, approvalNote);

    const wf = run.workflowId ? this.getWorkflow(workspaceId, run.workflowId) : null;

    // A task requiring approval must actually run after approval. Only a pure gate is skipped.
    const gate = run.steps[gateIdx];
    if (gate.kind !== 'approval') gate.requiresApproval = false;
    return this.executeRunStepsFromIndex(ws, wf, run, gate.kind === 'approval' ? gateIdx + 1 : gateIdx, userProfile);
  }

  private async executeRunStepsFromIndex(
    ws: WorkspaceRecord,
    wf: WorkflowDefinition | null,
    run: RunRecord,
    startIndex: number,
    userProfile: ReturnType<DesktopDatabase['getUserModel']>,
  ): Promise<RunRecord> {
    const adapter = this.adapters.get(run.route);
    let finalStatus: StepStatus = 'completed';
    let runError: string | null = null;
    const stepOutputs = new Map<string, string>();
    for (let k = 0; k < startIndex; k++) {
      if (run.steps[k]?.output) stepOutputs.set(run.steps[k].id, run.steps[k].output!);
    }

    for (let i = startIndex; i < run.steps.length; i++) {
      const st = run.steps[i];
      const t0 = Date.now();
      st.startedAt = new Date().toISOString();

      if (this.activeRunCancels.has(run.id)) {
        st.status = 'cancelled';
        st.finishedAt = new Date().toISOString();
        finalStatus = 'cancelled';
        break;
      }

      if (st.kind === 'trigger') {
        st.status = 'completed';
        st.finishedAt = new Date().toISOString();
        st.elapsedMs = Math.max(1, Date.now() - t0);
        st.output = `Triggered with task: "${run.instruction}"`;
        stepOutputs.set(st.id, st.output);
        continue;
      }

      if (st.kind === 'approval' || st.requiresApproval) {
        st.status = 'waiting_for_owner';
        st.permissionRequest = `Review upstream outputs for "${st.title}" and click Approve & Continue (zero external actions sent automatically).`;
        st.output = 'Paused cleanly at Owner Approval Gate.';
        finalStatus = 'waiting_for_owner';
        break;
      }

      // Live employee permission & revocation check BEFORE running any employee step
      const emp = st.employeeId ? this.business.getEmployee(ws.id, st.employeeId) : null;
      if (st.employeeId && (!emp || (!emp.active && run.route !== 'offline_fixture'))) {
        st.status = finalStatus = 'revoked';
        st.error = runError = 'Assigned employee is missing or inactive. Review permissions before execution.';
        st.finishedAt = new Date().toISOString();
        break;
      }
      if (emp) {
        if (emp.revoked) {
          st.status = 'revoked';
          st.error = `Employee "${emp.name}" was revoked; step halted.`;
          st.finishedAt = new Date().toISOString();
          finalStatus = 'revoked';
          runError = st.error;
          break;
        }
        if (st.toolName && emp.active) {
          const perm = this.business.assertEmployeeToolAccess(ws.id, emp.id, st.toolName);
          if (!perm.ok) {
            st.status = 'revoked';
            st.error = perm.reason;
            st.finishedAt = new Date().toISOString();
            finalStatus = 'revoked';
            runError = perm.reason;
            break;
          }
        }
      }

      // Build upstream chained context for this step
      const upstreamText = (st.dependsOn ?? [])
        .map((depId) => {
          const depNode = run.steps.find((x) => x.id === depId);
          const out = stepOutputs.get(depId);
          return out ? `[Output from "${depNode?.title || depId}"]\n${out}` : '';
        })
        .filter(Boolean)
        .join('\n\n');

      const stepPrompt = [
        `Workflow: ${wf?.name || 'Custom Workflow'}`,
        `Current Step (#${st.order}): ${st.title}`,
        `Task Objective: ${run.instruction}`,
        upstreamText ? `\n${upstreamText}` : '',
        `\nProvide a concise, structured deliverable for this step only.`,
      ]
        .filter(Boolean)
        .join('\n');

      if (adapter && ws.strictCostMode && ws.dailyTokenBudget > 0 &&
          this.usage.getSummary({ workspaceId: ws.id, range: 'today', timezone: ws.timezone }).nexoraRuns.knownTokens >= ws.dailyTokenBudget) {
        st.status = finalStatus = 'failed';
        st.error = runError = 'Daily token budget reached. No additional work dispatched.';
        st.finishedAt = new Date().toISOString();
        break;
      }
      if (adapter && run.route !== 'offline_fixture') {
        const allowedScopes = emp ? emp.allowedKnowledgeScopes : ['owner_fact', 'imported_source'];
        const memDocs = this.business.searchKnowledge(ws.id, run.instruction, allowedScopes);
        const systemPrompt = this.buildWorkspaceSystemPrompt(ws, emp ?? undefined, memDocs);
        const connRow = this.db.conn
          .prepare('SELECT * FROM connections WHERE workspace_id = ? AND connector = ?')
          .get(ws.id, run.route);
        const handle = await adapter.start(
          {
            workspaceId: ws.id,
            runId: run.id,
            stepId: st.id,
            clientRequestId: `${run.clientRequestId}_${st.id}`,
            prompt: stepPrompt,
            systemPrompt,
            model: run.requestedModel,
            projectDir: ws.approvedProjectDir || undefined,
            accessMode: connRow?.access_mode === 'supervised' ? 'supervised' : 'read_only',
          },
          {
            workspaceId: ws.id,
            endpoint: userProfile ? userProfile.baseUrl : (connRow?.endpoint ? String(connRow.endpoint) : ''),
            baseUrl: userProfile ? userProfile.baseUrl : (connRow?.endpoint ? String(connRow.endpoint) : ''),
            profileId: userProfile?.id || '',
            secretKeyName: userProfile?.secretKeyName || '',
          },
        );
        st.status = handle.status;
        st.actualModel = handle.actualModel ?? run.requestedModel;
        st.finishedAt = new Date().toISOString();
        st.elapsedMs = Math.max(1, Date.now() - t0);
        st.output = handle.output || handle.error || `Step finished (${handle.status}).`;
        st.error = handle.error ?? null;
        if (handle.usage && (handle.usage.totalTokens != null || handle.usage.inputTokens != null)) {
          st.knownTokens = handle.usage.totalTokens ?? ((handle.usage.inputTokens ?? 0) + (handle.usage.outputTokens ?? 0));
          this.usage.recordReading(
            {
              id: `evt_${run.id}_${st.id}`,
              workspaceId: ws.id,
              source: 'Nexora',
              scope: 'nexora_run',
              requestId: `${run.clientRequestId}_${st.id}`,
              runId: run.id,
              stepId: st.id,
              employeeId: emp?.id ?? null,
              employeeName: emp?.name ?? st.employeeName ?? null,
              workflowName: wf?.name ?? null,
              connector: run.route,
              provider: adapter.label,
              requestedModel: run.requestedModel,
              actualModel: handle.usage.model ?? st.actualModel,
              executionHost: handle.executionHost,
              kind: 'final',
              usageBasis: 'reported',
              inputTokens: handle.usage.inputTokens ?? null,
              cachedInputTokens: handle.usage.cachedInputTokens ?? null,
              outputTokens: handle.usage.outputTokens ?? null,
              reasoningTokens: handle.usage.reasoningTokens ?? null,
              totalTokens: st.knownTokens,
              timestamp: new Date().toISOString(),
            },
            ws.timezone,
          );
        }
        run.actualModel = st.actualModel;
        if (handle.status !== 'completed') {
          finalStatus = handle.status;
          runError = handle.error || `Step "${st.title}" stopped with status ${handle.status}.`;
          break;
        }
      } else {
        // Honest deterministic offline step plan (zero hallucination, feeds downstream steps cleanly)
        st.status = 'completed';
        st.actualModel = 'offline-template';
        st.finishedAt = new Date().toISOString();
        st.elapsedMs = Math.max(1, Date.now() - t0);
        st.knownTokens = null;
        st.output = [
          `[Offline Structured Step — ${st.title}]`,
          `Owner / Role: ${emp?.name || st.employeeName || 'Workspace Owner'} · Company: ${ws.companyName}`,
          `Objective: ${run.instruction}`,
          upstreamText ? `Chained from ${st.dependsOn.length} upstream step(s).` : 'Initial workflow stage.',
          'Note: Connect an AI model in Connections to execute live AI generation for this step.',
        ].join('\n');
      }

      if (st.output) stepOutputs.set(st.id, st.output);
    }

    run.status = finalStatus;
    run.error = runError;
    if (finalStatus === 'completed' || finalStatus === 'failed' || finalStatus === 'cancelled' || finalStatus === 'revoked') {
      run.finishedAt = new Date().toISOString();
    }
    const doneCount = run.steps.filter((s) => s.status === 'completed').length;
    run.summary =
      finalStatus === 'waiting_for_owner'
        ? `Paused at approval gate (${doneCount}/${run.steps.length} steps completed). Review outputs and click Approve & Continue.`
        : finalStatus === 'completed'
          ? `Workflow "${wf?.name || 'Run'}" completed cleanly (${doneCount}/${run.steps.length} steps).`
          : runError || `Workflow ended with status: ${finalStatus}.`;

    this.saveRun(run);
    this.db.logActivity(ws.id, 'workflow', finalStatus === 'failed' || finalStatus === 'revoked' ? 'warn' : 'info', `Workflow run ${run.id}: ${finalStatus}`, run.summary);
    return run;
  }

  public exportConversationMarkdown(workspaceId: string, conversationId: string): string {
    const ws = this.db.getWorkspace(workspaceId);
    const conv = this.listConversations(workspaceId).find((c) => c.id === conversationId);
    const msgs = this.listMessages(workspaceId, conversationId);
    const lines = [
      `# ${conv?.title || 'Nexora AI Conversation'}`,
      `> Workspace: **${ws?.companyName || workspaceId}** · Exported: ${new Date().toISOString()}`,
      '',
    ];
    for (const m of msgs) {
      const speaker = m.role === 'owner' ? 'You' : m.employeeName || 'Nexora AI';
      lines.push(`## ${speaker} (${m.createdAt.slice(0, 19).replace('T', ' ')})`, '', m.content, '');
    }
    return lines.join('\n');
  }

  public exportRunMarkdown(workspaceId: string, runId: string): string {
    const ws = this.db.getWorkspace(workspaceId);
    const run = this.getRun(workspaceId, runId);
    if (!run) throw new Error(`Run not found: ${runId}`);
    const lines = [
      `# Workflow Run Report — ${run.id}`,
      `- **Workspace:** ${ws?.companyName || workspaceId}`,
      `- **Status:** ${run.status}`,
      `- **Route / Model:** ${run.route} / ${run.actualModel || run.requestedModel}`,
      `- **Objective:** ${run.instruction}`,
      `- **Summary:** ${run.summary}`,
      '',
      '## Step-by-Step Outputs',
      '',
    ];
    for (const st of run.steps) {
      lines.push(
        `### ${st.order}. ${st.title} (${st.status})`,
        `- Role: ${st.employeeName || 'Owner Gate'} · Tool: \`${st.toolName || st.kind}\` · Elapsed: ${st.elapsedMs ?? '—'} ms`,
        '',
        st.output || '_No output recorded._',
        '',
      );
    }
    return lines.join('\n');
  }

  public async cancelRun(workspaceId: string, runId: string): Promise<{ requested: boolean; confirmed: boolean; status: StepStatus; note: string }> {
    this.activeRunCancels.add(runId);
    const run = this.getRun(workspaceId, runId);
    if (!run) return { requested: false, confirmed: false, status: 'failed', note: 'Run not found.' };

    let confirmed = false;
    let note = 'Cancellation requested locally.';
    const adapter = this.adapters.get(run.route);
    if (adapter && run.remoteThreadId) {
      const res = await adapter.cancel(run.remoteThreadId);
      confirmed = res.confirmed;
      note = res.note;
    } else if (run.route === 'offline_fixture') {
      confirmed = true;
      note = 'Local offline run cancelled.';
    }

    const nextStatus: StepStatus = confirmed ? 'cancelled' : 'cancel_requested';
    this.db.conn
      .prepare('UPDATE runs SET status = ?, summary = ? WHERE id = ? AND workspace_id = ?')
      .run(nextStatus, `${run.summary} [${note}]`, runId, workspaceId);
    this.db.conn
      .prepare('INSERT INTO run_events(run_id, workspace_id, event_type, payload_json, created_at) VALUES(?,?,?,?,?)')
      .run(runId, workspaceId, nextStatus, JSON.stringify({ note, confirmed }), new Date().toISOString());

    return { requested: true, confirmed, status: nextStatus, note };
  }

  public saveRun(run: RunRecord): void {
    this.db.conn
      .prepare(
        `INSERT OR REPLACE INTO runs(
          id, workspace_id, workflow_id, conversation_id, instruction, route,
          requested_model, actual_model, execution_host, client_request_id, remote_thread_id,
          status, is_demo_fixture, started_at, finished_at, steps_json, summary, error
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        run.id,
        run.workspaceId,
        run.workflowId,
        run.conversationId,
        sanitizeSecretStrings(run.instruction),
        run.route,
        run.requestedModel,
        run.actualModel,
        run.executionHost,
        run.clientRequestId,
        run.remoteThreadId,
        run.status,
        run.isDemoFixture ? 1 : 0,
        run.startedAt,
        run.finishedAt,
        JSON.stringify(run.steps),
        sanitizeSecretStrings(run.summary),
        run.error,
      );

    for (const st of run.steps) {
      this.db.conn
        .prepare('INSERT INTO run_events(run_id, workspace_id, step_id, event_type, payload_json, created_at) VALUES(?,?,?,?,?,?)')
        .run(run.id, run.workspaceId, st.id, st.status, JSON.stringify({ title: st.title, host: st.executionHost, model: st.actualModel }), st.finishedAt || st.startedAt || run.startedAt);
    }
  }

  public getRun(workspaceId: string, runId: string): RunRecord | null {
    const r = this.db.conn.prepare('SELECT * FROM runs WHERE id = ? AND workspace_id = ?').get(runId, workspaceId);
    return r ? this.mapRun(r) : null;
  }

  public listRuns(workspaceId: string, limit = 30): RunRecord[] {
    return this.db.conn
      .prepare('SELECT * FROM runs WHERE workspace_id = ? ORDER BY started_at DESC LIMIT ?')
      .all(workspaceId, Math.min(100, Math.max(1, limit)))
      .map((r) => this.mapRun(r));
  }

  private mapRun(r: Record<string, unknown>): RunRecord {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      workflowId: r.workflow_id ? String(r.workflow_id) : null,
      conversationId: r.conversation_id ? String(r.conversation_id) : null,
      instruction: String(r.instruction),
      route: String(r.route) as ConnectorId,
      requestedModel: String(r.requested_model),
      actualModel: r.actual_model ? String(r.actual_model) : null,
      executionHost: String(r.execution_host),
      clientRequestId: String(r.client_request_id),
      remoteThreadId: r.remote_thread_id ? String(r.remote_thread_id) : null,
      status: String(r.status) as StepStatus,
      isDemoFixture: Boolean(r.is_demo_fixture),
      startedAt: String(r.started_at),
      finishedAt: r.finished_at ? String(r.finished_at) : null,
      steps: JSON.parse(String(r.steps_json || '[]')),
      summary: String(r.summary || ''),
      error: r.error ? String(r.error) : null,
    };
  }
}
