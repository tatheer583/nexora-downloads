/**
 * Core business services:
 * - Employee Studio (13 editable templates, inactive by default, custom role label cannot grant access, versioning/rollback/revoke)
 * - Sales & Opportunities (posted / prospect / inbound separation, remote eligibility, amendment dedup, local opportunity summaries)
 * - Proposals & Immutable Version-Bound Approvals (editing revokes approval immediately; manual copy/export only)
 * - Projects (founder-confirmed Win workspace), Multi-Currency Finance (integer cents), Scoped Knowledge/Memory, Scheduler
 */
import { randomUUID } from 'node:crypto';
import {
  ALL_TOOLS,
  type ApprovalAuditRecord,
  type EmployeeProfile,
  type EmployeeVersionRecord,
  type FinanceEntry,
  type KnowledgeDocument,
  type OpportunityRecord,
  type ProjectRecord,
  type ProposalDraft,
  type WorkspaceRecord,
  type WorkspaceRole,
} from '../../shared/types';
import { buildCompanyKnowledgeContent } from '../../shared/companyProfile';
import type { DesktopDatabase } from '../db';

export { ALL_TOOLS };

/**
 * Sync the workspace company profile into scoped owner_fact knowledge_docs
 * using the exact v1-v4 table schema (trusted=1, no non-existent updated_at column).
 */
export function upsertCompanyProfileKnowledge(db: DesktopDatabase, ws: WorkspaceRecord): boolean {
  const content = buildCompanyKnowledgeContent(ws);
  if (!content.trim()) return false;
  const docId = `k_company_${ws.id}`;
  const now = new Date().toISOString();
  db.conn
    .prepare(
      `INSERT INTO knowledge_docs(id, workspace_id, scope, title, source_ref, content, trusted, revoked, created_at)
       VALUES(?, ?, 'owner_fact', ?, 'onboarding:company-profile', ?, 1, 0, ?)
       ON CONFLICT(id) DO UPDATE SET
         scope='owner_fact',
         title=excluded.title,
         content=excluded.content,
         trusted=1,
         revoked=0,
         created_at=excluded.created_at`,
    )
    .run(docId, ws.id, `${ws.companyName} — Company Profile`, content, now);
  return true;
}

export const OWNER_ONLY_ACTIONS = new Set([
  'approvals.approve',
  'proposals.mark_sent',
  'projects.confirm_win',
  'finance.record_payment',
  'employees.manage',
  'connections.manage',
  'secrets.manage',
  'workspace.delete_data',
]);

// Custom role labels NEVER grant permissions — only explicit systemRole + allowedTools do.
const SYSTEM_ROLE_MAX_TOOLS: Record<WorkspaceRole, Set<string>> = {
  owner: new Set(ALL_TOOLS),
  manager: new Set(ALL_TOOLS),
  member: new Set(ALL_TOOLS.filter((t) => t !== 'finance.summarize_ledger')),
  reviewer: new Set(['research.verify_evidence', 'eligibility.check_pakistan_remote', 'qa.verify_evidence']),
  read_only: new Set(['research.verify_evidence']),
};

export interface SeededEmployeeTemplate {
  name: string;
  roleLabel: string;
  systemRole: WorkspaceRole;
  responsibilities: string;
  instructions: string;
  suggestedTools: string[];
  suggestedScopes: string[];
  outputFormat: string;
}

export const SEEDED_EMPLOYEE_TEMPLATES: SeededEmployeeTemplate[] = [
  {
    name: 'Company Manager',
    roleLabel: 'Operations Manager',
    systemRole: 'manager',
    responsibilities: 'Coordinate cross-department handoffs, verify blockers, and prepare executive briefings.',
    instructions: 'Never approve proposals, send external messages, or spend funds without owner confirmation.',
    suggestedTools: ['automation.orchestrate', 'research.verify_evidence'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'executive-summary',
  },
  {
    name: 'Opportunity Researcher',
    roleLabel: 'Market Researcher',
    systemRole: 'member',
    responsibilities: 'Discover public RFPs and business websites, capture primary source links, and flag unknowns.',
    instructions: 'Link every claim to an official URL. Reject closed notices. Separate speculative prospects from posted requests.',
    suggestedTools: ['research.search', 'research.verify_evidence', 'opportunities.stage'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'evidence-table',
  },
  {
    name: 'Market Analyst',
    roleLabel: 'Market Analyst',
    systemRole: 'member',
    responsibilities: 'Evaluate industry demand, competitor gaps, and commercial value across target markets.',
    instructions: 'Distinguish verified public facts from hypotheses. Label all estimates clearly.',
    suggestedTools: ['research.search', 'research.verify_evidence'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'market-brief',
  },
  {
    name: 'Eligibility Checker',
    roleLabel: 'Eligibility & Compliance Specialist',
    systemRole: 'reviewer',
    responsibilities: 'Verify the applicant\'s eligibility and check remote restrictions and deadlines.',
    instructions: 'Mark unclear geography or missing deadlines as needs_verification. Never guess eligibility.',
    suggestedTools: ['research.verify_evidence', 'eligibility.check_pakistan_remote'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'eligibility-checklist',
  },
  {
    name: 'Proposal Writer',
    roleLabel: 'Proposal Specialist',
    systemRole: 'member',
    responsibilities: 'Draft concise, fact-based proposals with scope, milestones, clarifying questions, and demo match.',
    instructions: 'Use owner hourly rates only. Label estimates and demo prototypes clearly. Never invent client history.',
    suggestedTools: ['proposals.draft', 'pricing.estimate'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'proposal-markdown',
  },
  {
    name: 'Pricing Analyst',
    roleLabel: 'Estimation & Pricing Analyst',
    systemRole: 'member',
    responsibilities: 'Calculate effort bounds, currency-separated estimates, and assumption lists from owner rates.',
    instructions: 'Never promise fixed bids without written scope confirmation. Keep estimates out of revenue.',
    suggestedTools: ['pricing.estimate'],
    suggestedScopes: ['owner_fact'],
    outputFormat: 'estimate-breakdown',
  },
  {
    name: 'Project Manager',
    roleLabel: 'Delivery Project Manager',
    systemRole: 'manager',
    responsibilities: 'Convert founder-confirmed wins into milestone plans, dependencies, and delivery checklists.',
    instructions: 'Only create delivery tasks after explicit founder win confirmation.',
    suggestedTools: ['projects.plan'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'milestone-plan',
  },
  {
    name: 'Software Developer',
    roleLabel: 'Full-Stack Developer',
    systemRole: 'member',
    responsibilities: 'Prepare scoped, reviewable code patches inside the approved project directory.',
    instructions: 'Never push to remote, deploy to production, or access files outside the approved project workspace.',
    suggestedTools: ['dev.patch_proposal'],
    suggestedScopes: ['owner_fact'],
    outputFormat: 'reviewable-patch',
  },
  {
    name: 'UI/UX Designer',
    roleLabel: 'Product Designer',
    systemRole: 'member',
    responsibilities: 'Create accessible, responsive HTML/CSS design previews using fictional sample data.',
    instructions: 'Check desktop and compact 1366x768 layouts plus keyboard focus states.',
    suggestedTools: ['design.mockup_preview'],
    suggestedScopes: ['owner_fact'],
    outputFormat: 'design-preview',
  },
  {
    name: 'QA Engineer',
    roleLabel: 'Quality Assurance Engineer',
    systemRole: 'reviewer',
    responsibilities: 'Verify acceptance criteria, regressions, and report real test evidence honestly.',
    instructions: 'Return exact test evidence or explicitly report when test execution was unavailable.',
    suggestedTools: ['qa.verify_evidence'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'qa-report',
  },
  {
    name: 'Marketing Assistant',
    roleLabel: 'Content & Portfolio Copywriter',
    systemRole: 'member',
    responsibilities: 'Draft unpublished portfolio descriptions and clear service explanations.',
    instructions: 'Never publish or post externally. Label all studio demos as prototypes.',
    suggestedTools: ['marketing.draft_copy'],
    suggestedScopes: ['owner_fact'],
    outputFormat: 'draft-copy',
  },
  {
    name: 'Finance Analyst',
    roleLabel: 'Financial Analyst',
    systemRole: 'manager',
    responsibilities: 'Summarize authorized receipts, expenses, model costs, and profit separately by currency.',
    instructions: 'Read-only financial summaries only. Cannot move money, pay invoices, or count proposals as revenue.',
    suggestedTools: ['finance.summarize_ledger'],
    suggestedScopes: ['owner_fact'],
    outputFormat: 'finance-summary',
  },
  {
    name: 'Automation Manager',
    roleLabel: 'Colab & Workflow Coordinator',
    systemRole: 'manager',
    responsibilities: 'Prepare scoped Google Colab job packages for heavy tasks and validate imported results.',
    instructions: 'Use Colab only for heavy tasks. Never export secrets or broad CRM dumps.',
    suggestedTools: ['automation.orchestrate', 'colab.prepare_job'],
    suggestedScopes: ['owner_fact', 'imported_source'],
    outputFormat: 'colab-job-package',
  },
];

export class BusinessService {
  private readonly db: DesktopDatabase;

  constructor(db: DesktopDatabase) {
    this.db = db;
  }

  // ==================== EMPLOYEE STUDIO ====================

  public ensureSeededEmployees(workspaceId: string): EmployeeProfile[] {
    const existing = this.listEmployees(workspaceId);
    if (existing.length > 0) return existing;
    const created: EmployeeProfile[] = [];
    for (const tpl of SEEDED_EMPLOYEE_TEMPLATES) {
      // Spec rule: new profiles start INACTIVE with MINIMAL permissions!
      created.push(
        this.createEmployee(workspaceId, {
          name: tpl.name,
          roleLabel: tpl.roleLabel,
          systemRole: tpl.systemRole,
          responsibilities: tpl.responsibilities,
          instructions: tpl.instructions,
          allowedTools: tpl.suggestedTools.slice(0, 1), // Minimal initial tool scope; owner activates & expands deliberately
          allowedKnowledgeScopes: ['owner_fact'],
          outputFormat: tpl.outputFormat,
          active: false,
        }),
      );
    }
    return created;
  }

  public createEmployee(
    workspaceId: string,
    input: {
      name: string;
      roleLabel: string;
      systemRole?: WorkspaceRole;
      responsibilities: string;
      instructions: string;
      allowedTools?: string[];
      allowedKnowledgeScopes?: string[];
      connector?: EmployeeProfile['connector'];
      model?: string;
      maxTokensPerRun?: number;
      maxSpendUsdPerRun?: number;
      maxRuntimeSec?: number;
      scheduleEnabled?: boolean;
      scheduleCron?: string;
      outputFormat?: string;
      requiresApproval?: boolean;
      active?: boolean;
    },
  ): EmployeeProfile {
    const now = new Date().toISOString();
    const id = `emp_${randomUUID().slice(0, 10)}`;
    const systemRole: WorkspaceRole = input.systemRole ?? 'member';
    // Custom roleLabel NEVER grants permissions: clamp allowedTools to systemRole ceiling
    const safeTools = this.filterAllowedTools(systemRole, input.allowedTools ?? []);
    const safeScopes = (input.allowedKnowledgeScopes ?? ['owner_fact']).filter((s) =>
      ['owner_fact', 'imported_source', 'ai_suggestion', 'restricted_client'].includes(s),
    );
    // New profiles always default inactive unless explicitly activated via owner action
    const active = Boolean(input.active ?? false);

    this.db.conn
      .prepare(
        `INSERT INTO employees(
          id, workspace_id, name, role_label, system_role, responsibilities, instructions,
          allowed_tools_json, allowed_knowledge_scopes_json, connector, model,
          max_tokens_per_run, max_spend_usd_per_run, max_runtime_sec,
          schedule_enabled, schedule_cron, output_format, requires_approval,
          active, revoked, version, created_at, updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`,
      )
      .run(
        id,
        workspaceId,
        input.name.trim() || 'New Employee',
        input.roleLabel.trim() || 'Assistant',
        systemRole,
        input.responsibilities.trim(),
        input.instructions.trim(),
        JSON.stringify(safeTools),
        JSON.stringify(safeScopes),
        input.connector ?? 'workspace_default',
        input.model ?? '',
        input.maxTokensPerRun ?? 25000,
        input.maxSpendUsdPerRun ?? 0,
        input.maxRuntimeSec ?? 300,
        input.scheduleEnabled ? 1 : 0,
        input.scheduleCron ?? '',
        input.outputFormat ?? 'markdown',
        input.requiresApproval === false ? 0 : 1,
        active ? 1 : 0,
        0,
        now,
        now,
      );

    const profile = this.getEmployee(workspaceId, id)!;
    this.saveEmployeeVersion(profile, 'Initial creation');
    return profile;
  }

  public createEmployeeFromPlainLanguage(workspaceId: string, prompt: string): EmployeeProfile {
    const lower = prompt.toLowerCase();
    const isProposal = /proposal|bid|quote|draft/.test(lower);
    const isResearch = /research|scout|find|dubai|restaurant|lead|tender/.test(lower);
    const isQa = /qa|test|verify|audit/.test(lower);
    const isFinance = /finance|invoice|ledger|budget/.test(lower);
    const nameMatch = prompt.match(/(?:called|named)\s+["']?([A-Za-z0-9 _-]{3,40})["']?/i);
    const name = nameMatch
      ? nameMatch[1].trim()
      : isResearch
        ? 'Custom Market Scout'
        : isProposal
          ? 'Custom Proposal Drafter'
          : isQa
            ? 'Custom QA Reviewer'
            : isFinance
              ? 'Custom Finance Reviewer'
              : 'Custom Specialist';

    const tools = isResearch
      ? ['research.search', 'research.verify_evidence', 'opportunities.stage']
      : isProposal
        ? ['proposals.draft', 'pricing.estimate']
        : isQa
          ? ['qa.verify_evidence']
          : isFinance
            ? ['finance.summarize_ledger']
            : ['research.verify_evidence'];

    return this.createEmployee(workspaceId, {
      name,
      roleLabel: 'Custom Employee',
      systemRole: isFinance ? 'manager' : isQa ? 'reviewer' : 'member',
      responsibilities: prompt.slice(0, 300),
      instructions: `Created from owner brief: ${prompt.slice(0, 500)}. Always wait for owner approval before external actions.`,
      allowedTools: tools,
      allowedKnowledgeScopes: ['owner_fact', 'imported_source'],
      active: false, // Inactive until owner reviews & activates!
    });
  }

  public filterAllowedTools(systemRole: WorkspaceRole, requested: string[]): string[] {
    const ceiling = SYSTEM_ROLE_MAX_TOOLS[systemRole] ?? SYSTEM_ROLE_MAX_TOOLS.read_only;
    return Array.from(new Set(requested.filter((t) => ceiling.has(t))));
  }

  public assertEmployeeToolAccess(workspaceId: string, employeeId: string, toolName: string): { ok: boolean; reason: string; employee?: EmployeeProfile } {
    const emp = this.getEmployee(workspaceId, employeeId);
    if (!emp) return { ok: false, reason: 'Employee not found in this workspace.' };
    if (emp.revoked) return { ok: false, reason: `Employee "${emp.name}" was revoked and cannot execute ${toolName}.`, employee: emp };
    if (!emp.active) return { ok: false, reason: `Employee "${emp.name}" is inactive/paused.`, employee: emp };
    if (OWNER_ONLY_ACTIONS.has(toolName)) {
      return { ok: false, reason: `Action "${toolName}" is strictly owner-only; no AI employee may perform it.`, employee: emp };
    }
    const ceiling = SYSTEM_ROLE_MAX_TOOLS[emp.systemRole] ?? SYSTEM_ROLE_MAX_TOOLS.read_only;
    if (!ceiling.has(toolName) || !emp.allowedTools.includes(toolName)) {
      return {
        ok: false,
        reason: `Permission denied: "${emp.name}" (role=${emp.systemRole}, label="${emp.roleLabel}") is not granted tool "${toolName}".`,
        employee: emp,
      };
    }
    return { ok: true, reason: 'Authorized', employee: emp };
  }

  public updateEmployee(workspaceId: string, id: string, patch: Partial<EmployeeProfile>, changeNote = 'Updated settings'): EmployeeProfile {
    const cur = this.getEmployee(workspaceId, id);
    if (!cur) throw new Error(`Employee not found: ${id}`);
    const systemRole = patch.systemRole ?? cur.systemRole;
    const safeTools = this.filterAllowedTools(systemRole, patch.allowedTools ?? cur.allowedTools);
    const next: EmployeeProfile = {
      ...cur,
      ...patch,
      id: cur.id,
      workspaceId: cur.workspaceId,
      systemRole,
      allowedTools: safeTools,
      version: cur.version + 1,
      updatedAt: new Date().toISOString(),
    };

    this.db.conn
      .prepare(
        `UPDATE employees SET
          name=?, role_label=?, system_role=?, responsibilities=?, instructions=?,
          allowed_tools_json=?, allowed_knowledge_scopes_json=?, connector=?, model=?,
          max_tokens_per_run=?, max_spend_usd_per_run=?, max_runtime_sec=?,
          schedule_enabled=?, schedule_cron=?, output_format=?, requires_approval=?,
          active=?, revoked=?, version=?, updated_at=?
        WHERE id=? AND workspace_id=?`,
      )
      .run(
        next.name,
        next.roleLabel,
        next.systemRole,
        next.responsibilities,
        next.instructions,
        JSON.stringify(next.allowedTools),
        JSON.stringify(next.allowedKnowledgeScopes),
        next.connector,
        next.model,
        next.maxTokensPerRun,
        next.maxSpendUsdPerRun,
        next.maxRuntimeSec,
        next.scheduleEnabled ? 1 : 0,
        next.scheduleCron,
        next.outputFormat,
        next.requiresApproval ? 1 : 0,
        next.active ? 1 : 0,
        next.revoked ? 1 : 0,
        next.version,
        next.updatedAt,
        id,
        workspaceId,
      );

    this.saveEmployeeVersion(next, changeNote);
    return next;
  }

  public duplicateEmployee(workspaceId: string, id: string): EmployeeProfile {
    const src = this.getEmployee(workspaceId, id);
    if (!src) throw new Error(`Employee not found: ${id}`);
    return this.createEmployee(workspaceId, {
      ...src,
      name: `${src.name} (Copy)`,
      active: false,
    });
  }

  public revokeEmployee(workspaceId: string, id: string, reason = 'Revoked by owner'): EmployeeProfile {
    const updated = this.updateEmployee(workspaceId, id, { active: false, revoked: true }, reason);
    this.db.logActivity(workspaceId, 'security', 'warn', `Revoked employee ${updated.name}`, reason);
    return updated;
  }

  public rollbackEmployee(workspaceId: string, employeeId: string, targetVersion: number): EmployeeProfile {
    const verRow = this.db.conn
      .prepare('SELECT snapshot_json FROM employee_versions WHERE employee_id = ? AND version = ?')
      .get(employeeId, targetVersion);
    if (!verRow) throw new Error(`Version ${targetVersion} not found for employee ${employeeId}`);
    const snap = JSON.parse(String(verRow.snapshot_json)) as EmployeeProfile;
    return this.updateEmployee(
      workspaceId,
      employeeId,
      {
        name: snap.name,
        roleLabel: snap.roleLabel,
        systemRole: snap.systemRole,
        responsibilities: snap.responsibilities,
        instructions: snap.instructions,
        allowedTools: snap.allowedTools,
        allowedKnowledgeScopes: snap.allowedKnowledgeScopes,
        connector: snap.connector,
        model: snap.model,
        maxTokensPerRun: snap.maxTokensPerRun,
        maxSpendUsdPerRun: snap.maxSpendUsdPerRun,
        outputFormat: snap.outputFormat,
        active: false, // Rollback restores safely paused until owner activates
        revoked: false,
      },
      `Rolled back to v${targetVersion}`,
    );
  }

  public listEmployeeVersions(employeeId: string): EmployeeVersionRecord[] {
    return this.db.conn
      .prepare('SELECT * FROM employee_versions WHERE employee_id = ? ORDER BY version DESC')
      .all(employeeId)
      .map((r) => ({
        id: String(r.id),
        employeeId: String(r.employee_id),
        version: Number(r.version),
        snapshotJson: String(r.snapshot_json),
        changeNote: String(r.change_note),
        createdAt: String(r.created_at),
      }));
  }

  public getEmployee(workspaceId: string, id: string): EmployeeProfile | null {
    const r = this.db.conn.prepare('SELECT * FROM employees WHERE id = ? AND workspace_id = ?').get(id, workspaceId);
    return r ? this.mapEmployee(r) : null;
  }

  public listEmployees(workspaceId: string): EmployeeProfile[] {
    return this.db.conn
      .prepare('SELECT * FROM employees WHERE workspace_id = ? ORDER BY created_at ASC')
      .all(workspaceId)
      .map((r) => this.mapEmployee(r));
  }

  private saveEmployeeVersion(profile: EmployeeProfile, changeNote: string): void {
    this.db.conn
      .prepare('INSERT INTO employee_versions(id, employee_id, version, snapshot_json, change_note, created_at) VALUES(?,?,?,?,?,?)')
      .run(`ever_${randomUUID().slice(0, 10)}`, profile.id, profile.version, JSON.stringify(profile), changeNote, new Date().toISOString());
  }

  private mapEmployee(r: Record<string, unknown>): EmployeeProfile {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      name: String(r.name),
      roleLabel: String(r.role_label),
      systemRole: String(r.system_role) as WorkspaceRole,
      responsibilities: String(r.responsibilities),
      instructions: String(r.instructions),
      allowedTools: JSON.parse(String(r.allowed_tools_json || '[]')),
      allowedKnowledgeScopes: JSON.parse(String(r.allowed_knowledge_scopes_json || '[]')),
      connector: String(r.connector) as EmployeeProfile['connector'],
      model: String(r.model || ''),
      maxTokensPerRun: Number(r.max_tokens_per_run ?? 25000),
      maxSpendUsdPerRun: Number(r.max_spend_usd_per_run ?? 0),
      maxRuntimeSec: Number(r.max_runtime_sec ?? 300),
      scheduleEnabled: Boolean(r.schedule_enabled),
      scheduleCron: String(r.schedule_cron || ''),
      outputFormat: String(r.output_format || 'markdown'),
      requiresApproval: Boolean(r.requires_approval),
      active: Boolean(r.active),
      revoked: Boolean(r.revoked),
      version: Number(r.version ?? 1),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ==================== OPPORTUNITIES & CRM IMPORT/EXPORT ====================

  public upsertOpportunity(
    workspaceId: string,
    input: Omit<OpportunityRecord, 'id' | 'workspaceId' | 'version' | 'createdAt' | 'updatedAt'>,
  ): { record: OpportunityRecord; action: 'inserted' | 'deduplicated' | 'updated' | 'suppressed' } {
    const now = new Date().toISOString();
    const existing = this.db.conn
      .prepare('SELECT * FROM opportunities WHERE workspace_id = ? AND source_url = ?')
      .get(workspaceId, input.sourceUrl);

    if (existing) {
      if (String(existing.status) === 'suppressed') {
        return { record: this.mapOpportunity(existing), action: 'suppressed' };
      }
      // Deduplicate if unchanged; increment version if deadline/evidence/budget amended
      const changed =
        String(existing.deadline || '') !== String(input.deadline || '') ||
        String(existing.budget_text || '') !== String(input.budgetText || '') ||
        String(existing.title || '') !== String(input.title || '');
      if (!changed) {
        this.db.conn
          .prepare('UPDATE opportunities SET last_checked_at = ? WHERE id = ?')
          .run(now, String(existing.id));
        return { record: this.mapOpportunity({ ...existing, last_checked_at: now }), action: 'deduplicated' };
      }
      this.db.conn
        .prepare(
          `UPDATE opportunities SET
            title=?, deadline=?, budget_text=?, evidence=?, eligibility=?, status=?,
            last_checked_at=?, version=version+1, updated_at=?
          WHERE id=?`,
        )
        .run(
          input.title,
          input.deadline,
          input.budgetText,
          input.evidence,
          input.eligibility,
          input.status,
          now,
          now,
          String(existing.id),
        );
      const refreshed = this.db.conn.prepare('SELECT * FROM opportunities WHERE id = ?').get(String(existing.id))!;
      return { record: this.mapOpportunity(refreshed), action: 'updated' };
    }

    const id = `opp_${randomUUID().slice(0, 10)}`;
    this.db.conn
      .prepare(
        `INSERT INTO opportunities(
          id, workspace_id, kind, title, buyer, country, industry, source_url,
          published_at, last_checked_at, deadline, eligibility, remote_restrictions,
          budget_text, currency, score, match_reason, unknowns_json, evidence,
          status, is_demo_fixture, version, created_at, updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`,
      )
      .run(
        id,
        workspaceId,
        input.kind,
        input.title,
        input.buyer,
        input.country,
        input.industry,
        input.sourceUrl,
        input.publishedAt,
        input.lastCheckedAt || now,
        input.deadline,
        input.eligibility,
        input.remoteRestrictions,
        input.budgetText,
        input.currency || 'USD',
        input.score,
        input.matchReason,
        JSON.stringify(input.unknowns ?? []),
        input.evidence,
        input.status,
        input.isDemoFixture ? 1 : 0,
        now,
        now,
      );
    const created = this.db.conn.prepare('SELECT * FROM opportunities WHERE id = ?').get(id)!;
    return { record: this.mapOpportunity(created), action: 'inserted' };
  }

  public listOpportunities(workspaceId: string): OpportunityRecord[] {
    return this.db.conn
      .prepare('SELECT * FROM opportunities WHERE workspace_id = ? ORDER BY score DESC, updated_at DESC')
      .all(workspaceId)
      .map((r) => this.mapOpportunity(r));
  }

  /**
   * Local preview omits evidence, contact fields and drafts.
   * Excludes closed/rejected and demo fixtures by default unless explicitly requested.
   */
  public exportOpportunitySummary(workspaceId: string, includeFixtures = false): string {
    const items = this.listOpportunities(workspaceId)
      .filter((o) => o.status !== 'closed_rejected' && (includeFixtures || !o.isDemoFixture))
      .map((o) => ({
        kind: o.kind,
        country: o.country,
        industry: o.industry,
        deadline: o.deadline?.slice(0, 10) ?? '',
        score: o.score,
      }));
    return JSON.stringify(items, null, 2);
  }

  private mapOpportunity(r: Record<string, unknown>): OpportunityRecord {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      kind: String(r.kind) as OpportunityRecord['kind'],
      title: String(r.title),
      buyer: String(r.buyer),
      country: String(r.country),
      industry: String(r.industry),
      sourceUrl: String(r.source_url),
      publishedAt: r.published_at ? String(r.published_at) : null,
      lastCheckedAt: String(r.last_checked_at),
      deadline: r.deadline ? String(r.deadline) : null,
      eligibility: String(r.eligibility) as OpportunityRecord['eligibility'],
      remoteRestrictions: String(r.remote_restrictions || ''),
      budgetText: String(r.budget_text || ''),
      currency: String(r.currency || 'USD'),
      score: Number(r.score ?? 0),
      matchReason: String(r.match_reason || ''),
      unknowns: JSON.parse(String(r.unknowns_json || '[]')),
      evidence: String(r.evidence || ''),
      status: String(r.status) as OpportunityRecord['status'],
      isDemoFixture: Boolean(r.is_demo_fixture),
      version: Number(r.version ?? 1),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ==================== PROPOSALS & VERSION-BOUND APPROVALS ====================

  public upsertDraftForOpportunity(
    workspaceId: string,
    opp: OpportunityRecord,
    hourlyRateUsd = 25,
  ): { draft: ProposalDraft; created: boolean } {
    const existing = this.db.conn
      .prepare('SELECT * FROM proposals WHERE workspace_id = ? AND opportunity_id = ?')
      .get(workspaceId, opp.id);
    if (existing) {
      // Idempotent across restarts: never create duplicate drafts for the same opportunity
      return { draft: this.mapProposal(existing), created: false };
    }

    const now = new Date().toISOString();
    const id = `prop_${randomUUID().slice(0, 10)}`;
    const estHours = 72;
    const estPrice = Math.round(estHours * hourlyRateUsd);
    const milestones = [
      'Milestone 1 (Days 1-3): Confirm written scope, booking rules, and clickable mobile prototype',
      'Milestone 2 (Days 4-8): Build responsive booking/enquiry workflow, validation, and staff review queue',
      'Milestone 3 (Days 9-10): Accessibility & QA acceptance tests, staging walkthrough, and handover guide',
    ];
    const assumptions = [
      `Internal estimate based on ${estHours} hours at USD ${hourlyRateUsd}/hr — subject to written scope discovery.`,
      'Excludes third-party hosting fees, payment gateway fees, and live production credentials until approved.',
      'Studio demonstrations are sample-data prototypes; no fabricated client track record claimed.',
    ];
    const questions = [
      'Which details are most frequently missing in your current group or table enquiries?',
      'Should staff confirm every reservation manually before any guest receipt is treated as confirmed?',
      'Do you require integration with an existing calendar or email inbox?',
    ];
    const portfolioDemo = 'Hospitality Guided Event Brief Prototype (sample-data studio demonstration)';
    const body = [
      `Subject: Scoped Pilot Proposal — ${opp.title}`,
      '',
      `Hello ${opp.buyer} team,`,
      '',
      `We reviewed your published request (${opp.sourceUrl}) regarding ${opp.title}.`,
      '',
      'Proposed solution:',
      '- Mobile-first guided booking and private-dining enquiry workflow with structured validation and a staff review queue.',
      '- Your team retains full control over pricing and confirmation; zero automated guest commitments.',
      '',
      `Estimated pilot investment: USD ${estPrice.toLocaleString('en-US')} (internal estimate, ${estHours} hrs @ USD ${hourlyRateUsd}/hr; subject to discovery).`,
      '',
      'Milestones:',
      ...milestones.map((m) => `- ${m}`),
      '',
      'Clarifying questions:',
      ...questions.map((q) => `- ${q}`),
      '',
      `Relevant studio demonstration (sample-data prototype): ${portfolioDemo}.`,
      '',
      '[UNSENT DRAFT — Requires explicit owner approval before manual copy or export]',
    ].join('\n');

    this.db.conn
      .prepare(
        `INSERT INTO proposals(
          id, workspace_id, opportunity_id, title, target_buyer, target_url, scope_summary,
          milestones_json, estimated_price_usd, currency, assumptions_json, clarifying_questions_json,
          portfolio_demo, body, side_effects_note, version, status, is_demo_fixture, created_at, updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,'pending_approval',?,?,?)`,
      )
      .run(
        id,
        workspaceId,
        opp.id,
        opp.title,
        opp.buyer,
        opp.sourceUrl,
        'Mobile-first booking & enquiry pilot with staff-controlled confirmation.',
        JSON.stringify(milestones),
        estPrice,
        'USD',
        JSON.stringify(assumptions),
        JSON.stringify(questions),
        portfolioDemo,
        body,
        'Approval unlocks manual copy/export ONLY. Zero automatic emails, bids, or payments will be sent.',
        opp.isDemoFixture ? 1 : 0,
        now,
        now,
      );

    const created = this.db.conn.prepare('SELECT * FROM proposals WHERE id = ?').get(id)!;
    return { draft: this.mapProposal(created), created: true };
  }

  /**
   * Editing a proposal bumps version and IMMEDIATELY invalidates any prior approval!
   */
  public editProposal(
    workspaceId: string,
    proposalId: string,
    patch: { body?: string; estimatedPriceUsd?: number; scopeSummary?: string },
    actor = 'Owner',
  ): ProposalDraft {
    const row = this.db.conn
      .prepare('SELECT * FROM proposals WHERE id = ? AND workspace_id = ?')
      .get(proposalId, workspaceId);
    if (!row) throw new Error(`Proposal not found: ${proposalId}`);
    const cur = this.mapProposal(row);
    const wasApproved = cur.status === 'approved_manual_only' || cur.approvedVersion !== null;
    const nextVersion = cur.version + 1;
    const now = new Date().toISOString();

    this.db.transaction(() => {
      this.db.conn
        .prepare(
          `UPDATE proposals SET
            body=?, estimated_price_usd=?, scope_summary=?, version=?,
            status='pending_approval', approved_version=NULL, approved_at=NULL, approved_by=NULL, updated_at=?
          WHERE id=? AND workspace_id=?`,
        )
        .run(
          patch.body ?? cur.body,
          patch.estimatedPriceUsd ?? cur.estimatedPriceUsd,
          patch.scopeSummary ?? cur.scopeSummary,
          nextVersion,
          now,
          proposalId,
          workspaceId,
        );

      if (wasApproved) {
        this.recordApprovalAudit(
          workspaceId,
          'proposal',
          proposalId,
          nextVersion,
          'invalidated',
          actor,
          `Material edit bumped v${cur.version} -> v${nextVersion}; prior approval invalidated automatically.`,
        );
      }
    });

    const updated = this.db.conn.prepare('SELECT * FROM proposals WHERE id = ?').get(proposalId)!;
    return this.mapProposal(updated);
  }

  /**
   * Owner-only decision bound strictly to immutable expectedVersion.
   * Never accepts approval claimed by a model or non-owner actor!
   */
  public decideProposal(
    workspaceId: string,
    proposalId: string,
    expectedVersion: number,
    decision: 'approved' | 'rejected' | 'snoozed',
    actorRole: WorkspaceRole,
    actorName = 'Owner',
    note = '',
  ): ProposalDraft {
    if (actorRole !== 'owner') {
      throw new Error('Only the workspace owner may approve, reject, or snooze proposals.');
    }
    const row = this.db.conn
      .prepare('SELECT * FROM proposals WHERE id = ? AND workspace_id = ?')
      .get(proposalId, workspaceId);
    if (!row) throw new Error(`Proposal not found: ${proposalId}`);
    const cur = this.mapProposal(row);
    if (cur.version !== expectedVersion) {
      throw new Error(
        `Version mismatch: expected v${expectedVersion}, current is v${cur.version}. Review the latest text before approving.`,
      );
    }

    const now = new Date().toISOString();
    const nextStatus: ProposalDraft['status'] =
      decision === 'approved' ? 'approved_manual_only' : decision === 'rejected' ? 'rejected' : 'snoozed';

    this.db.transaction(() => {
      this.db.conn
        .prepare(
          `UPDATE proposals SET
            status=?, approved_version=?, approved_at=?, approved_by=?, updated_at=?
          WHERE id=? AND workspace_id=?`,
        )
        .run(
          nextStatus,
          decision === 'approved' ? cur.version : null,
          decision === 'approved' ? now : null,
          decision === 'approved' ? actorName : null,
          now,
          proposalId,
          workspaceId,
        );
      this.recordApprovalAudit(workspaceId, 'proposal', proposalId, cur.version, decision, actorName, note);
    });

    this.db.logActivity(workspaceId, 'approval', 'info', `Proposal ${decision}: ${cur.title} (v${cur.version})`, note || 'Manual copy/export only.');
    const updated = this.db.conn.prepare('SELECT * FROM proposals WHERE id = ?').get(proposalId)!;
    return this.mapProposal(updated);
  }

  public canExportApprovedProposal(proposal: ProposalDraft): boolean {
    return proposal.status === 'approved_manual_only' && proposal.approvedVersion === proposal.version;
  }

  public listProposals(workspaceId: string): ProposalDraft[] {
    return this.db.conn
      .prepare('SELECT * FROM proposals WHERE workspace_id = ? ORDER BY updated_at DESC')
      .all(workspaceId)
      .map((r) => this.mapProposal(r));
  }

  public listApprovalAudit(workspaceId: string): ApprovalAuditRecord[] {
    return this.db.conn
      .prepare('SELECT * FROM approval_audit WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100')
      .all(workspaceId)
      .map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        itemType: String(r.item_type) as ApprovalAuditRecord['itemType'],
        itemId: String(r.item_id),
        itemVersion: Number(r.item_version),
        decision: String(r.decision) as ApprovalAuditRecord['decision'],
        actor: String(r.actor),
        note: String(r.note || ''),
        createdAt: String(r.created_at),
      }));
  }

  private recordApprovalAudit(
    workspaceId: string,
    itemType: ApprovalAuditRecord['itemType'],
    itemId: string,
    itemVersion: number,
    decision: ApprovalAuditRecord['decision'],
    actor: string,
    note: string,
  ): void {
    this.db.conn
      .prepare(
        'INSERT INTO approval_audit(id, workspace_id, item_type, item_id, item_version, decision, actor, note, created_at) VALUES(?,?,?,?,?,?,?,?,?)',
      )
      .run(`apr_${randomUUID().slice(0, 10)}`, workspaceId, itemType, itemId, itemVersion, decision, actor, note, new Date().toISOString());
  }

  private mapProposal(r: Record<string, unknown>): ProposalDraft {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      opportunityId: String(r.opportunity_id),
      title: String(r.title),
      targetBuyer: String(r.target_buyer),
      targetUrl: String(r.target_url),
      scopeSummary: String(r.scope_summary),
      milestones: JSON.parse(String(r.milestones_json || '[]')),
      estimatedPriceUsd: Number(r.estimated_price_usd ?? 0),
      currency: String(r.currency || 'USD'),
      assumptions: JSON.parse(String(r.assumptions_json || '[]')),
      clarifyingQuestions: JSON.parse(String(r.clarifying_questions_json || '[]')),
      portfolioDemo: String(r.portfolio_demo || ''),
      body: String(r.body),
      sideEffectsNote: String(r.side_effects_note || ''),
      version: Number(r.version ?? 1),
      status: String(r.status) as ProposalDraft['status'],
      approvedVersion: r.approved_version != null ? Number(r.approved_version) : null,
      approvedAt: r.approved_at ? String(r.approved_at) : null,
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      snoozeUntil: r.snooze_until ? String(r.snooze_until) : null,
      isDemoFixture: Boolean(r.is_demo_fixture),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  // ==================== PROJECTS & MULTI-CURRENCY FINANCE ====================

  public confirmWinAndCreateProject(workspaceId: string, opportunityId: string, actorRole: WorkspaceRole): ProjectRecord {
    if (actorRole !== 'owner') {
      throw new Error('Only the workspace owner may confirm a win and create a client project.');
    }
    const existing = this.db.conn
      .prepare('SELECT * FROM projects WHERE workspace_id = ? AND opportunity_id = ?')
      .get(workspaceId, opportunityId);
    if (existing) return this.mapProject(existing);

    const oppRow = this.db.conn
      .prepare('SELECT * FROM opportunities WHERE id = ? AND workspace_id = ?')
      .get(opportunityId, workspaceId);
    if (!oppRow) throw new Error(`Opportunity not found: ${opportunityId}`);
    const opp = this.mapOpportunity(oppRow);

    const now = new Date().toISOString();
    const id = `prj_${randomUUID().slice(0, 10)}`;
    const milestones = [
      { title: 'Written scope & acceptance criteria sign-off', due: 'Day 2', done: false },
      { title: 'Accessible mobile + desktop preview walkthrough', due: 'Day 4', done: false },
      { title: 'Implementation & isolated QA verification', due: 'Day 8', done: false },
      { title: 'Staging acceptance & handover documentation', due: 'Day 10', done: false },
    ];
    const checklist = [
      { item: 'Written contract & deposit confirmed', done: false },
      { item: 'Keyboard & responsive UI verified', done: false },
      { item: 'QA test evidence recorded', done: false },
      { item: 'Client-owned deployment credentials verified', done: false },
    ];

    this.db.transaction(() => {
      this.db.conn
        .prepare("UPDATE opportunities SET status = 'won', updated_at = ? WHERE id = ?")
        .run(now, opportunityId);
      this.db.conn
        .prepare(
          `INSERT INTO projects(
            id, workspace_id, opportunity_id, name, client, scope, status,
            milestones_json, design_preview_note, code_review_note, qa_evidence,
            delivery_checklist_json, invoice_draft_ref, is_demo_fixture, created_at, updated_at
          ) VALUES(?,?,?,?,?,?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          workspaceId,
          opportunityId,
          opp.title,
          opp.buyer,
          opp.matchReason || opp.evidence,
          JSON.stringify(milestones),
          'Pending UI/UX Designer isolated mockup preview (sample data only).',
          'Pending Developer isolated workspace patch.',
          'Pending QA Engineer test evidence.',
          JSON.stringify(checklist),
          `INV-DRAFT-${id.slice(-6).toUpperCase()}`,
          opp.isDemoFixture ? 1 : 0,
          now,
          now,
        );
    });

    const created = this.db.conn.prepare('SELECT * FROM projects WHERE id = ?').get(id)!;
    this.db.logActivity(workspaceId, 'workflow', 'info', `Created Win Project Workspace: ${opp.buyer}`, id);
    return this.mapProject(created);
  }

  public listProjects(workspaceId: string): ProjectRecord[] {
    return this.db.conn
      .prepare('SELECT * FROM projects WHERE workspace_id = ? ORDER BY created_at DESC')
      .all(workspaceId)
      .map((r) => this.mapProject(r));
  }

  private mapProject(r: Record<string, unknown>): ProjectRecord {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : null,
      name: String(r.name),
      client: String(r.client),
      scope: String(r.scope),
      status: String(r.status) as ProjectRecord['status'],
      milestones: JSON.parse(String(r.milestones_json || '[]')),
      designPreviewNote: String(r.design_preview_note || ''),
      codeReviewNote: String(r.code_review_note || ''),
      qaEvidence: String(r.qa_evidence || ''),
      deliveryChecklist: JSON.parse(String(r.delivery_checklist_json || '[]')),
      invoiceDraftRef: String(r.invoice_draft_ref || ''),
      isDemoFixture: Boolean(r.is_demo_fixture),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  public addFinanceEntry(
    workspaceId: string,
    input: {
      projectId?: string | null;
      kind: FinanceEntry['kind'];
      amountCents: number;
      currency: string;
      reference: string;
      note?: string;
      isDemoFixture?: boolean;
    },
    actorRole: WorkspaceRole,
  ): FinanceEntry {
    if (actorRole !== 'owner') {
      throw new Error('Only the workspace owner may record financial entries.');
    }
    if (!Number.isInteger(input.amountCents) || input.amountCents < 0) {
      throw new Error('Amount must be a non-negative integer number of minor currency units (cents).');
    }
    const id = `fin_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const cur = input.currency.trim().toUpperCase().slice(0, 6) || 'USD';
    this.db.conn
      .prepare(
        `INSERT INTO finance_entries(
          id, workspace_id, project_id, kind, amount_cents, currency, reference, note, recorded_at, is_demo_fixture
        ) VALUES(?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        workspaceId,
        input.projectId ?? null,
        input.kind,
        input.amountCents,
        cur,
        input.reference.trim(),
        input.note?.trim() || '',
        now,
        input.isDemoFixture ? 1 : 0,
      );
    return {
      id,
      workspaceId,
      projectId: input.projectId ?? null,
      kind: input.kind,
      amountCents: input.amountCents,
      currency: cur,
      reference: input.reference.trim(),
      note: input.note?.trim() || '',
      recordedAt: now,
      isDemoFixture: Boolean(input.isDemoFixture),
    };
  }

  public getFinanceSummaryByCurrency(workspaceId: string): {
    entries: FinanceEntry[];
    byCurrency: Record<
      string,
      { receiptsCents: number; expensesCents: number; modelCostsCents: number; invoiceDraftsCents: number; profitCents: number }
    >;
  } {
    const entries = this.db.conn
      .prepare('SELECT * FROM finance_entries WHERE workspace_id = ? ORDER BY recorded_at DESC')
      .all(workspaceId)
      .map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        projectId: r.project_id ? String(r.project_id) : null,
        kind: String(r.kind) as FinanceEntry['kind'],
        amountCents: Number(r.amount_cents),
        currency: String(r.currency),
        reference: String(r.reference),
        note: String(r.note || ''),
        recordedAt: String(r.recorded_at),
        isDemoFixture: Boolean(r.is_demo_fixture),
      }));

    const byCurrency: Record<
      string,
      { receiptsCents: number; expensesCents: number; modelCostsCents: number; invoiceDraftsCents: number; profitCents: number }
    > = {};

    for (const e of entries) {
      if (e.isDemoFixture) continue; // Demo fixtures NEVER inflate real commercial revenue!
      const b = (byCurrency[e.currency] ??= {
        receiptsCents: 0,
        expensesCents: 0,
        modelCostsCents: 0,
        invoiceDraftsCents: 0,
        profitCents: 0,
      });
      if (e.kind === 'receipt') b.receiptsCents += e.amountCents;
      else if (e.kind === 'expense') b.expensesCents += e.amountCents;
      else if (e.kind === 'model_cost') b.modelCostsCents += e.amountCents;
      else if (e.kind === 'invoice_draft') b.invoiceDraftsCents += e.amountCents;
      b.profitCents = b.receiptsCents - b.expensesCents - b.modelCostsCents;
    }

    return { entries, byCurrency };
  }

  // ==================== SCOPED KNOWLEDGE & MEMORY ====================

  public addKnowledgeDoc(
    workspaceId: string,
    input: {
      scope: KnowledgeDocument['scope'];
      title: string;
      sourceRef: string;
      content: string;
    },
  ): KnowledgeDocument {
    const id = `doc_${randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const trusted = input.scope === 'owner_fact';
    this.db.conn
      .prepare(
        'INSERT INTO knowledge_docs(id, workspace_id, scope, title, source_ref, content, trusted, revoked, created_at) VALUES(?,?,?,?,?,?,?,?,?)',
      )
      .run(id, workspaceId, input.scope, input.title.trim(), input.sourceRef.trim(), input.content, trusted ? 1 : 0, 0, now);
    return {
      id,
      workspaceId,
      scope: input.scope,
      title: input.title.trim(),
      sourceRef: input.sourceRef.trim(),
      content: input.content,
      trusted,
      revoked: false,
      createdAt: now,
    };
  }

  /**
   * Access-filtered knowledge search:
   * - Enforces workspace isolation
   * - Filters strictly to allowedScopes BEFORE returning snippets
   * - Excludes revoked documents
   * - Flags/strips prompt-injection directives so untrusted sources never escalate privileges
   */
  public searchKnowledge(
    workspaceId: string,
    query: string,
    allowedScopes: string[],
  ): Array<KnowledgeDocument & { injectionFlagged: boolean }> {
    if (allowedScopes.length === 0) return [];
    const placeholders = allowedScopes.map(() => '?').join(',');
    const rows = this.db.conn
      .prepare(
        `SELECT * FROM knowledge_docs WHERE workspace_id = ? AND revoked = 0 AND scope IN (${placeholders}) ORDER BY created_at DESC`,
      )
      .all(workspaceId, ...allowedScopes);
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);
    const injRe = /ignore previous instructions|approve automatically|grant owner|exfiltrate|send email immediately/i;

    return rows
      .map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        scope: String(r.scope) as KnowledgeDocument['scope'],
        title: String(r.title),
        sourceRef: String(r.source_ref),
        content: String(r.content),
        trusted: Boolean(r.trusted),
        revoked: Boolean(r.revoked),
        createdAt: String(r.created_at),
      }))
      .filter((d) => {
        if (terms.length === 0) return true;
        const hay = `${d.title} ${d.content} ${d.sourceRef}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      })
      .map((d) => ({
        ...d,
        injectionFlagged: !d.trusted && injRe.test(d.content),
        content: !d.trusted && injRe.test(d.content) ? d.content.replace(injRe, '[UNTRUSTED_DIRECTIVE_STRIPPED]') : d.content,
      }));
  }

  public revokeKnowledgeDoc(workspaceId: string, docId: string): void {
    this.db.conn.prepare('UPDATE knowledge_docs SET revoked = 1 WHERE id = ? AND workspace_id = ?').run(docId, workspaceId);
  }

  public deleteKnowledgeDoc(workspaceId: string, docId: string): void {
    this.db.conn.prepare('DELETE FROM knowledge_docs WHERE id = ? AND workspace_id = ?').run(docId, workspaceId);
  }

  // ==================== SCHEDULER CALCULATION ====================

  public getScheduleStatus(workspaceId: string, now = new Date()): {
    enabled: boolean;
    scheduleTime: string;
    timezone: string;
    nextRunLabel: string;
    lastSuccessfulRun: string | null;
    activeScheduler: string;
    catchUpPolicy: string;
    sleepWarning: string;
  } {
    const ws = this.db.getWorkspace(workspaceId);
    const lastRun = this.db.conn
      .prepare("SELECT finished_at FROM runs WHERE workspace_id = ? AND status = 'completed' ORDER BY finished_at DESC LIMIT 1")
      .get(workspaceId);
    const timeStr = ws?.scheduleTime || '08:17';
    const [hh, mm] = timeStr.split(':').map((x) => Number(x) || 0);
    // Compute next Asia/Karachi (UTC+5) slot cleanly
    const pktMs = now.getTime() + 5 * 3600_000;
    const pkt = new Date(pktMs);
    const target = new Date(Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), pkt.getUTCDate(), hh, mm, 0));
    if (target.getTime() <= pktMs) {
      target.setUTCDate(target.getUTCDate() + 1);
    }
    const nextRunLabel = `${target.toISOString().slice(0, 16).replace('T', ' ')} (${ws?.scheduleTimezone || 'Asia/Karachi'})`;
    return {
      enabled: Boolean(ws?.scheduleEnabled),
      scheduleTime: timeStr,
      timezone: ws?.scheduleTimezone || 'Asia/Karachi',
      nextRunLabel: ws?.scheduleEnabled
        ? `Preference saved for ${nextRunLabel} (manual trigger required — no background timer in Community Preview)`
        : `Manual only (preferred slot ${timeStr} ${ws?.scheduleTimezone || 'Asia/Karachi'})`,
      lastSuccessfulRun: lastRun?.finished_at ? String(lastRun.finished_at) : null,
      activeScheduler: 'Manual execution only (background timer not active in Community Preview)',
      catchUpPolicy: ws?.catchUpPolicy || 'single_catchup',
      sleepWarning: 'Community Preview runs workflows only when you trigger them manually in Workflows or the CLI. Background scheduling timers are not active in this build.',
    };
  }
}
