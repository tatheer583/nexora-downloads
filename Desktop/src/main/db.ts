import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import * as sqliteMod from 'node:sqlite';
import type { ActivityLogEntry, ConnectorId, UserModelAuthMode, UserModelProfile, WorkspaceRecord } from '../shared/types';

export interface SqliteStatement {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

export interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

export const LATEST_SCHEMA_VERSION = 4;

export interface MigrationStep {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
}

export const MIGRATIONS: MigrationStep[] = [
  {
    version: 1,
    name: 'core_workspace_employees_chat_workflows_business',
    upSql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        company_name TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
        service_areas_json TEXT NOT NULL DEFAULT '[]',
        preferred_markets_json TEXT NOT NULL DEFAULT '[]',
        approved_project_dir TEXT NOT NULL DEFAULT '',
        theme TEXT NOT NULL DEFAULT 'dark',
        role TEXT NOT NULL DEFAULT 'owner',
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        onboarding_step INTEGER NOT NULL DEFAULT 0,
        default_connector TEXT NOT NULL DEFAULT 'offline_fixture',
        default_model TEXT NOT NULL DEFAULT 'offline-template',
        hourly_rate_usd REAL NOT NULL DEFAULT 25,
        daily_token_budget INTEGER NOT NULL DEFAULT 250000,
        monthly_budget_usd REAL NOT NULL DEFAULT 25,
        strict_cost_mode INTEGER NOT NULL DEFAULT 1,
        max_delegation_depth INTEGER NOT NULL DEFAULT 4,
        max_retries INTEGER NOT NULL DEFAULT 2,
        global_paused INTEGER NOT NULL DEFAULT 0,
        schedule_time TEXT NOT NULL DEFAULT '08:17',
        schedule_timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
        schedule_enabled INTEGER NOT NULL DEFAULT 0,
        catch_up_policy TEXT NOT NULL DEFAULT 'single_catchup',
        autostart_enabled INTEGER NOT NULL DEFAULT 0,
        minimize_to_tray INTEGER NOT NULL DEFAULT 1,
        notifications_enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS employees (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        role_label TEXT NOT NULL,
        system_role TEXT NOT NULL DEFAULT 'member',
        responsibilities TEXT NOT NULL,
        instructions TEXT NOT NULL,
        allowed_tools_json TEXT NOT NULL DEFAULT '[]',
        allowed_knowledge_scopes_json TEXT NOT NULL DEFAULT '[]',
        connector TEXT NOT NULL DEFAULT 'workspace_default',
        model TEXT NOT NULL DEFAULT '',
        max_tokens_per_run INTEGER NOT NULL DEFAULT 25000,
        max_spend_usd_per_run REAL NOT NULL DEFAULT 0,
        max_runtime_sec INTEGER NOT NULL DEFAULT 300,
        schedule_enabled INTEGER NOT NULL DEFAULT 0,
        schedule_cron TEXT NOT NULL DEFAULT '',
        output_format TEXT NOT NULL DEFAULT 'markdown',
        requires_approval INTEGER NOT NULL DEFAULT 1,
        active INTEGER NOT NULL DEFAULT 0,
        revoked INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_employees_ws ON employees(workspace_id);

      CREATE TABLE IF NOT EXISTS employee_versions (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        snapshot_json TEXT NOT NULL,
        change_note TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_emp_ver ON employee_versions(employee_id, version);

      CREATE TABLE IF NOT EXISTS connections (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        connector TEXT NOT NULL,
        endpoint TEXT NOT NULL DEFAULT '',
        account_alias TEXT NOT NULL DEFAULT '',
        selected_environment TEXT NOT NULL DEFAULT '',
        selected_project TEXT NOT NULL DEFAULT '',
        selected_model TEXT NOT NULL DEFAULT '',
        access_mode TEXT NOT NULL DEFAULT 'read_only',
        status_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, connector)
      );

      CREATE TABLE IF NOT EXISTS workflows (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        trigger_type TEXT NOT NULL DEFAULT 'manual',
        schedule_time TEXT NOT NULL DEFAULT '08:17',
        schedule_timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
        enabled INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        max_depth INTEGER NOT NULL DEFAULT 4,
        max_runtime_sec INTEGER NOT NULL DEFAULT 300,
        max_retries INTEGER NOT NULL DEFAULT 2,
        max_concurrency INTEGER NOT NULL DEFAULT 2,
        nodes_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_workflows_ws ON workflows(workspace_id);

      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        workflow_id TEXT,
        conversation_id TEXT,
        instruction TEXT NOT NULL,
        route TEXT NOT NULL,
        requested_model TEXT NOT NULL,
        actual_model TEXT,
        execution_host TEXT NOT NULL,
        client_request_id TEXT NOT NULL,
        remote_thread_id TEXT,
        status TEXT NOT NULL,
        is_demo_fixture INTEGER NOT NULL DEFAULT 0,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        steps_json TEXT NOT NULL DEFAULT '[]',
        summary TEXT NOT NULL DEFAULT '',
        error TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_runs_ws ON runs(workspace_id, started_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_runs_client_req ON runs(workspace_id, client_request_id);

      CREATE TABLE IF NOT EXISTS run_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        step_id TEXT,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_run_events_run ON run_events(run_id, seq);

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        project_id TEXT,
        title TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        temporary INTEGER NOT NULL DEFAULT 0,
        connector TEXT NOT NULL DEFAULT 'offline_fixture',
        model TEXT NOT NULL DEFAULT 'offline-template',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_conv_ws ON conversations(workspace_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        role TEXT NOT NULL,
        employee_name TEXT,
        connector TEXT,
        model TEXT,
        execution_host TEXT,
        content TEXT NOT NULL,
        attachments_json TEXT NOT NULL DEFAULT '[]',
        evidence_links_json TEXT NOT NULL DEFAULT '[]',
        run_id TEXT,
        partial INTEGER NOT NULL DEFAULT 0,
        interrupted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS opportunities (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        buyer TEXT NOT NULL,
        country TEXT NOT NULL,
        industry TEXT NOT NULL,
        source_url TEXT NOT NULL,
        published_at TEXT,
        last_checked_at TEXT NOT NULL,
        deadline TEXT,
        eligibility TEXT NOT NULL,
        remote_restrictions TEXT NOT NULL DEFAULT '',
        budget_text TEXT NOT NULL DEFAULT '',
        currency TEXT NOT NULL DEFAULT 'USD',
        score INTEGER NOT NULL DEFAULT 0,
        match_reason TEXT NOT NULL DEFAULT '',
        unknowns_json TEXT NOT NULL DEFAULT '[]',
        evidence TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        is_demo_fixture INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, source_url)
      );
      CREATE INDEX IF NOT EXISTS idx_opp_ws ON opportunities(workspace_id, kind, status);

      CREATE TABLE IF NOT EXISTS proposals (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        opportunity_id TEXT NOT NULL,
        title TEXT NOT NULL,
        target_buyer TEXT NOT NULL,
        target_url TEXT NOT NULL,
        scope_summary TEXT NOT NULL,
        milestones_json TEXT NOT NULL DEFAULT '[]',
        estimated_price_usd REAL NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'USD',
        assumptions_json TEXT NOT NULL DEFAULT '[]',
        clarifying_questions_json TEXT NOT NULL DEFAULT '[]',
        portfolio_demo TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL,
        side_effects_note TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending_approval',
        approved_version INTEGER,
        approved_at TEXT,
        approved_by TEXT,
        snooze_until TEXT,
        is_demo_fixture INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, opportunity_id)
      );
      CREATE INDEX IF NOT EXISTS idx_prop_ws ON proposals(workspace_id, status);

      CREATE TABLE IF NOT EXISTS approval_audit (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        item_id TEXT NOT NULL,
        item_version INTEGER NOT NULL,
        decision TEXT NOT NULL,
        actor TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_appr_ws ON approval_audit(workspace_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        opportunity_id TEXT,
        name TEXT NOT NULL,
        client TEXT NOT NULL,
        scope TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        milestones_json TEXT NOT NULL DEFAULT '[]',
        design_preview_note TEXT NOT NULL DEFAULT '',
        code_review_note TEXT NOT NULL DEFAULT '',
        qa_evidence TEXT NOT NULL DEFAULT '',
        delivery_checklist_json TEXT NOT NULL DEFAULT '[]',
        invoice_draft_ref TEXT NOT NULL DEFAULT '',
        is_demo_fixture INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_proj_ws ON projects(workspace_id);

      CREATE TABLE IF NOT EXISTS finance_entries (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        project_id TEXT,
        kind TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'USD',
        reference TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        recorded_at TEXT NOT NULL,
        is_demo_fixture INTEGER NOT NULL DEFAULT 0,
        UNIQUE(workspace_id, reference)
      );
      CREATE INDEX IF NOT EXISTS idx_fin_ws ON finance_entries(workspace_id, currency);

      CREATE TABLE IF NOT EXISTS knowledge_docs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        scope TEXT NOT NULL,
        title TEXT NOT NULL,
        source_ref TEXT NOT NULL,
        content TEXT NOT NULL,
        trusted INTEGER NOT NULL DEFAULT 0,
        revoked INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_know_ws ON knowledge_docs(workspace_id, scope);

      CREATE TABLE IF NOT EXISTS activity_log (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        category TEXT NOT NULL,
        level TEXT NOT NULL,
        message TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_act_ws ON activity_log(workspace_id, created_at DESC);
    `,
    downSql: `
      DROP TABLE IF EXISTS activity_log;
      DROP TABLE IF EXISTS knowledge_docs;
      DROP TABLE IF EXISTS finance_entries;
      DROP TABLE IF EXISTS projects;
      DROP TABLE IF EXISTS approval_audit;
      DROP TABLE IF EXISTS proposals;
      DROP TABLE IF EXISTS opportunities;
      DROP TABLE IF EXISTS messages;
      DROP TABLE IF EXISTS conversations;
      DROP TABLE IF EXISTS run_events;
      DROP TABLE IF EXISTS runs;
      DROP TABLE IF EXISTS workflows;
      DROP TABLE IF EXISTS connections;
      DROP TABLE IF EXISTS employee_versions;
      DROP TABLE IF EXISTS employees;
      DROP TABLE IF EXISTS workspaces;
    `,
  },
  {
    version: 2,
    name: 'usage_ledger_prices_quotas_budgets_colab_sync',
    upSql: `
      CREATE TABLE IF NOT EXISTS meter_readings (
        pk INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id TEXT NOT NULL,
        workspace_id TEXT NOT NULL,
        source TEXT NOT NULL,
        scope TEXT NOT NULL,
        aggregation_interval TEXT NOT NULL DEFAULT 'request',
        utc_date TEXT NOT NULL,
        local_date TEXT NOT NULL,
        request_id TEXT,
        run_id TEXT,
        step_id TEXT,
        employee_id TEXT,
        employee_name TEXT,
        workflow_name TEXT,
        connector TEXT NOT NULL,
        account_alias TEXT,
        provider TEXT NOT NULL,
        requested_model TEXT,
        actual_model TEXT,
        execution_host TEXT,
        kind TEXT NOT NULL,
        usage_basis TEXT NOT NULL,
        input_tokens INTEGER,
        cached_input_tokens INTEGER,
        cache_write_tokens INTEGER,
        output_tokens INTEGER,
        reasoning_tokens INTEGER,
        tool_usage_count INTEGER,
        total_tokens INTEGER,
        runtime_minutes REAL,
        accelerator TEXT,
        compute_units REAL,
        actual_charge_usd REAL,
        currency TEXT NOT NULL DEFAULT 'USD',
        charge_type TEXT NOT NULL DEFAULT 'unknown',
        latency_ms INTEGER,
        missing_reason TEXT,
        timestamp TEXT NOT NULL,
        UNIQUE(workspace_id, source, event_id)
      );
      CREATE INDEX IF NOT EXISTS idx_meter_ws_scope ON meter_readings(workspace_id, scope, utc_date);
      CREATE INDEX IF NOT EXISTS idx_meter_req ON meter_readings(workspace_id, request_id);

      CREATE TABLE IF NOT EXISTS price_versions (
        id TEXT PRIMARY KEY,
        model TEXT NOT NULL,
        provider TEXT NOT NULL,
        effective_date TEXT NOT NULL,
        source_url TEXT NOT NULL,
        currency TEXT NOT NULL DEFAULT 'USD',
        uncached_input_per_million REAL NOT NULL,
        cached_input_per_million REAL NOT NULL,
        cache_write_per_million REAL,
        output_per_million REAL NOT NULL,
        region_or_tier TEXT NOT NULL DEFAULT 'standard',
        UNIQUE(model, provider, effective_date, region_or_tier)
      );

      CREATE TABLE IF NOT EXISTS quota_snapshots (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        connector TEXT NOT NULL,
        pool TEXT NOT NULL,
        account_alias TEXT NOT NULL,
        remaining_units REAL,
        remaining_fraction REAL,
        unit_label TEXT NOT NULL DEFAULT 'percent',
        reset_at TEXT,
        as_of TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'unknown',
        note TEXT NOT NULL DEFAULT '',
        UNIQUE(workspace_id, provider, connector, pool, account_alias)
      );

      CREATE TABLE IF NOT EXISTS budget_reservations (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        employee_id TEXT,
        run_id TEXT,
        reserved_tokens INTEGER NOT NULL DEFAULT 0,
        reserved_usd REAL NOT NULL DEFAULT 0,
        actual_tokens INTEGER,
        actual_usd REAL,
        status TEXT NOT NULL DEFAULT 'reserved',
        created_at TEXT NOT NULL,
        reconciled_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_budget_ws ON budget_reservations(workspace_id, status);

      CREATE TABLE IF NOT EXISTS colab_jobs (
        job_id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        step_id TEXT NOT NULL,
        attempt_id TEXT NOT NULL,
        title TEXT NOT NULL,
        objective TEXT NOT NULL,
        runtime_preference TEXT NOT NULL DEFAULT 'cpu',
        status TEXT NOT NULL DEFAULT 'exported',
        package_json TEXT NOT NULL,
        result_json TEXT,
        imported_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_colab_ws ON colab_jobs(workspace_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS sync_checkpoints (
        key TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS protected_secrets (
        key TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        cipher_b64 TEXT NOT NULL,
        encrypted_with_os INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS protected_secrets;
      DROP TABLE IF EXISTS sync_checkpoints;
      DROP TABLE IF EXISTS colab_jobs;
      DROP TABLE IF EXISTS budget_reservations;
      DROP TABLE IF EXISTS quota_snapshots;
      DROP TABLE IF EXISTS price_versions;
      DROP TABLE IF EXISTS meter_readings;
    `,
  },
  {
    version: 3,
    name: 'workspace_company_profile_details',
    upSql: `
      ALTER TABLE workspaces ADD COLUMN company_description TEXT NOT NULL DEFAULT '';
      ALTER TABLE workspaces ADD COLUMN company_industry TEXT NOT NULL DEFAULT '';
      ALTER TABLE workspaces ADD COLUMN company_website TEXT NOT NULL DEFAULT '';
      ALTER TABLE workspaces ADD COLUMN company_contact TEXT NOT NULL DEFAULT '';
    `,
    downSql: `
      ALTER TABLE workspaces DROP COLUMN company_contact;
      ALTER TABLE workspaces DROP COLUMN company_website;
      ALTER TABLE workspaces DROP COLUMN company_industry;
      ALTER TABLE workspaces DROP COLUMN company_description;
    `,
  },
  {
    version: 4,
    name: 'user_ai_models_and_colab_profile',
    upSql: `
      CREATE TABLE IF NOT EXISTS user_ai_models (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        label TEXT NOT NULL,
        connector TEXT NOT NULL,
        model_id TEXT NOT NULL,
        base_url TEXT NOT NULL DEFAULT '',
        auth_mode TEXT NOT NULL DEFAULT 'api_key',
        secret_key_name TEXT NOT NULL DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 1,
        is_default INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_user_models_ws ON user_ai_models(workspace_id, enabled);
      ALTER TABLE workspaces ADD COLUMN colab_account_email TEXT NOT NULL DEFAULT '';
      ALTER TABLE workspaces ADD COLUMN colab_default_runtime TEXT NOT NULL DEFAULT 'cpu';
      ALTER TABLE workspaces ADD COLUMN colab_mcp_command TEXT NOT NULL DEFAULT '';
    `,
    downSql: `
      ALTER TABLE workspaces DROP COLUMN colab_mcp_command;
      ALTER TABLE workspaces DROP COLUMN colab_default_runtime;
      ALTER TABLE workspaces DROP COLUMN colab_account_email;
      DROP TABLE IF EXISTS user_ai_models;
    `,
  },
];

export class DesktopDatabase {
  public readonly dbPath: string;
  public readonly conn: SqliteDatabase;

  constructor(dbPath: string, autoMigrate = true) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.conn = new sqliteMod.DatabaseSync(dbPath);
    this.conn.exec(
      'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA cache_size = -16000; PRAGMA temp_store = MEMORY; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;',
    );
    if (autoMigrate) {
      this.migrateTo(LATEST_SCHEMA_VERSION);
    }
  }

  public getSchemaVersion(): number {
    const exists = this.conn
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'")
      .get();
    if (!exists) return 0;
    const row = this.conn.prepare('SELECT MAX(version) AS v FROM schema_migrations').get();
    return Number(row?.v ?? 0);
  }

  public migrateTo(targetVersion = LATEST_SCHEMA_VERSION, extraMigrations: MigrationStep[] = []): number {
    const allSteps = [...MIGRATIONS, ...extraMigrations].sort((a, b) => a.version - b.version);
    const current = this.getSchemaVersion();
    for (const step of allSteps) {
      if (step.version > current && step.version <= targetVersion) {
        this.transaction(() => {
          this.conn.exec(step.upSql);
          this.conn
            .prepare('INSERT OR REPLACE INTO schema_migrations(version, name, applied_at) VALUES(?, ?, ?)')
            .run(step.version, step.name, new Date().toISOString());
        });
      }
    }
    return this.getSchemaVersion();
  }

  public rollbackTo(targetVersion: number): number {
    const current = this.getSchemaVersion();
    const descending = [...MIGRATIONS].sort((a, b) => b.version - a.version);
    for (const step of descending) {
      if (step.version <= current && step.version > targetVersion) {
        this.transaction(() => {
          this.conn.exec(step.downSql);
          this.conn.prepare('DELETE FROM schema_migrations WHERE version = ?').run(step.version);
        });
      }
    }
    return this.getSchemaVersion();
  }

  public transaction<T>(fn: () => T): T {
    this.conn.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.conn.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.conn.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }
  }

  public integrityCheck(): boolean {
    const row = this.conn.prepare('PRAGMA integrity_check').get();
    const val = Object.values(row ?? {})[0];
    return val === 'ok';
  }

  public backupTo(targetPath: string): { path: string; sizeBytes: number; integrityOk: boolean } {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    // Use SQLite VACUUM INTO for a consistent snapshot even under WAL mode
    const escaped = targetPath.replace(/'/g, "''");
    this.conn.exec(`VACUUM INTO '${escaped}'`);
    const verify = new sqliteMod.DatabaseSync(targetPath);
    try {
      const row = verify.prepare('PRAGMA integrity_check').get();
      const ok = Object.values(row ?? {})[0] === 'ok';
      if (!ok) {
        throw new Error('Backup integrity check failed');
      }
      return { path: targetPath, sizeBytes: fs.statSync(targetPath).size, integrityOk: true };
    } finally {
      verify.close();
    }
  }

  public static restoreFromBackup(backupPath: string, targetPath: string): { restored: boolean; schemaVersion: number } {
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup file not found: ${backupPath}`);
    }
    const probe = new sqliteMod.DatabaseSync(backupPath);
    try {
      const row = probe.prepare('PRAGMA integrity_check').get();
      if (Object.values(row ?? {})[0] !== 'ok') {
        throw new Error('Refusing to restore corrupt backup (integrity_check failed)');
      }
    } finally {
      probe.close();
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    // Remove stale WAL/SHM files before replacing target database
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(targetPath + suffix)) {
        fs.unlinkSync(targetPath + suffix);
      }
    }
    fs.copyFileSync(backupPath, targetPath);
    const restored = new DesktopDatabase(targetPath, true);
    try {
      return { restored: restored.integrityCheck(), schemaVersion: restored.getSchemaVersion() };
    } finally {
      restored.close();
    }
  }

  public ensureDefaultWorkspace(): WorkspaceRecord {
    const existing = this.listWorkspaces();
    if (existing.length > 0) return existing[0];
    return this.createWorkspace({
      name: 'Personal Workspace',
      companyName: 'My Company',
      language: 'en',
      timezone: 'Asia/Karachi',
    });
  }

  public createWorkspace(input: {
    name: string;
    companyName: string;
    companyDescription?: string;
    companyIndustry?: string;
    companyWebsite?: string;
    companyContact?: string;
    language?: 'en' | 'ur' | 'ur-Latn';
    timezone?: string;
    serviceAreas?: string[];
    preferredMarkets?: string[];
    approvedProjectDir?: string;
    role?: WorkspaceRecord['role'];
  }): WorkspaceRecord {
    const now = new Date().toISOString();
    const id = `ws_${randomUUID().slice(0, 12)}`;
    const serviceAreas = input.serviceAreas ?? [
      'Website Development',
      'Booking & Enquiry Systems',
      'Operations & Inventory Tools',
      'AI-Assisted Workflow Automation',
    ];
    const preferredMarkets = input.preferredMarkets ?? ['UAE', 'UK', 'USA', 'Canada', 'Australia', 'Saudi Arabia', 'EU'];
    this.conn
      .prepare(
        `INSERT INTO workspaces(
          id, name, company_name, company_description, company_industry, company_website, company_contact,
          language, timezone, service_areas_json, preferred_markets_json,
          approved_project_dir, theme, role, onboarding_completed, onboarding_step,
          default_connector, default_model, hourly_rate_usd, daily_token_budget, monthly_budget_usd,
          strict_cost_mode, max_delegation_depth, max_retries, global_paused,
          schedule_time, schedule_timezone, schedule_enabled, catch_up_policy,
          autostart_enabled, minimize_to_tray, notifications_enabled, created_at, updated_at
        ) VALUES(?,?,?,?,?,?,?, ?,?,?,?, ?, 'dark', ?, 0, 0, 'offline_fixture', 'offline-template', 25, 250000, 25, 1, 4, 2, 0, '08:17', 'Asia/Karachi', 0, 'single_catchup', 0, 1, 0, ?, ?)`,
      )
      .run(
        id,
        input.name.trim() || 'Workspace',
        input.companyName.trim() || 'My Company',
        (input.companyDescription ?? '').trim(),
        (input.companyIndustry ?? '').trim(),
        (input.companyWebsite ?? '').trim(),
        (input.companyContact ?? '').trim(),
        input.language ?? 'en',
        input.timezone ?? 'Asia/Karachi',
        JSON.stringify(serviceAreas),
        JSON.stringify(preferredMarkets),
        input.approvedProjectDir ?? '',
        input.role ?? 'owner',
        now,
        now,
      );
    this.logActivity(id, 'system', 'info', 'Workspace created', `${input.companyName} (${input.timezone ?? 'Asia/Karachi'})`);
    return this.getWorkspace(id)!;
  }

  public getWorkspace(id: string): WorkspaceRecord | null {
    const row = this.conn.prepare('SELECT * FROM workspaces WHERE id = ?').get(id);
    return row ? this.mapWorkspace(row) : null;
  }

  public listWorkspaces(): WorkspaceRecord[] {
    return this.conn.prepare('SELECT * FROM workspaces ORDER BY created_at ASC').all().map((r) => this.mapWorkspace(r));
  }

  public updateWorkspace(id: string, patch: Partial<WorkspaceRecord>): WorkspaceRecord {
    const current = this.getWorkspace(id);
    if (!current) throw new Error(`Workspace not found: ${id}`);
    const next: WorkspaceRecord = { ...current, ...patch, id, updatedAt: new Date().toISOString() };
    this.conn
      .prepare(
        `UPDATE workspaces SET
          name=?, company_name=?, company_description=?, company_industry=?, company_website=?, company_contact=?,
          language=?, timezone=?, service_areas_json=?, preferred_markets_json=?,
          approved_project_dir=?, theme=?, role=?, onboarding_completed=?, onboarding_step=?,
          default_connector=?, default_model=?, colab_account_email=?, colab_default_runtime=?, colab_mcp_command=?,
          hourly_rate_usd=?, daily_token_budget=?, monthly_budget_usd=?,
          strict_cost_mode=?, max_delegation_depth=?, max_retries=?, global_paused=?,
          schedule_time=?, schedule_timezone=?, schedule_enabled=?, catch_up_policy=?,
          autostart_enabled=?, minimize_to_tray=?, notifications_enabled=?, updated_at=?
        WHERE id=?`,
      )
      .run(
        next.name,
        next.companyName,
        next.companyDescription ?? '',
        next.companyIndustry ?? '',
        next.companyWebsite ?? '',
        next.companyContact ?? '',
        next.language,
        next.timezone,
        JSON.stringify(next.serviceAreas),
        JSON.stringify(next.preferredMarkets),
        next.approvedProjectDir,
        next.theme,
        next.role,
        next.onboardingCompleted ? 1 : 0,
        next.onboardingStep,
        next.defaultConnector,
        next.defaultModel,
        (next.colabAccountEmail ?? '').trim(),
        next.colabDefaultRuntime === 't4' || next.colabDefaultRuntime === 'l4' ? next.colabDefaultRuntime : 'cpu',
        (next.colabMcpCommand ?? '').trim(),
        next.hourlyRateUsd,
        next.dailyTokenBudget,
        next.monthlyBudgetUsd,
        next.strictCostMode ? 1 : 0,
        next.maxDelegationDepth,
        next.maxRetries,
        next.globalPaused ? 1 : 0,
        next.scheduleTime,
        next.scheduleTimezone,
        next.scheduleEnabled ? 1 : 0,
        next.catchUpPolicy,
        next.autostartEnabled ? 1 : 0,
        next.minimizeToTray ? 1 : 0,
        next.notificationsEnabled ? 1 : 0,
        next.updatedAt,
        id,
      );
    return next;
  }

  public listUserModels(workspaceId: string): UserModelProfile[] {
    return this.conn
      .prepare('SELECT * FROM user_ai_models WHERE workspace_id = ? ORDER BY is_default DESC, created_at ASC')
      .all(workspaceId)
      .map((r) => this.mapUserModel(r));
  }

  public getUserModel(workspaceId: string, id: string): UserModelProfile | null {
    const r = this.conn.prepare('SELECT * FROM user_ai_models WHERE id = ? AND workspace_id = ?').get(id, workspaceId);
    return r ? this.mapUserModel(r) : null;
  }

  public upsertUserModel(
    workspaceId: string,
    input: {
      id?: string;
      label: string;
      connector: ConnectorId;
      modelId: string;
      baseUrl?: string;
      authMode?: UserModelAuthMode;
      secretKeyName?: string;
      enabled?: boolean;
      isDefault?: boolean;
      notes?: string;
    },
  ): UserModelProfile {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `um_${randomUUID().slice(0, 10)}`;
    const existing = this.getUserModel(workspaceId, id);
    const modelId = input.modelId.trim();
    if (!modelId) {
      throw new Error('Model ID cannot be empty.');
    }
    const label = input.label.trim() || `${input.connector} (${modelId})`;
    const baseUrl = (input.baseUrl ?? existing?.baseUrl ?? '').trim();
    const authMode: UserModelAuthMode = input.authMode ?? existing?.authMode ?? 'api_key';
    if (existing?.secretKeyName && (existing.connector !== input.connector || existing.baseUrl !== baseUrl ||
        existing.authMode !== authMode || existing.secretKeyName !== 'um_key_' + id)) {
      throw new Error('Create a separate model profile for a different provider or endpoint.');
    }
    const secretKeyName = (input.secretKeyName ?? existing?.secretKeyName ?? '').trim();
    const enabled = input.enabled !== undefined ? input.enabled : (existing?.enabled ?? true);
    const isDefault = input.isDefault !== undefined ? input.isDefault : (existing?.isDefault ?? false);
    const notes = (input.notes ?? existing?.notes ?? '').trim();

    this.transaction(() => {
      if (isDefault) {
        this.conn.prepare('UPDATE user_ai_models SET is_default = 0 WHERE workspace_id = ?').run(workspaceId);
      }
      if (existing) {
        this.conn
          .prepare(
            `UPDATE user_ai_models SET
              label=?, connector=?, model_id=?, base_url=?, auth_mode=?, secret_key_name=?,
              enabled=?, is_default=?, notes=?, updated_at=?
             WHERE id=? AND workspace_id=?`,
          )
          .run(label, input.connector, modelId, baseUrl, authMode, secretKeyName, enabled ? 1 : 0, isDefault ? 1 : 0, notes, now, id, workspaceId);
      } else {
        this.conn
          .prepare(
            `INSERT INTO user_ai_models(
              id, workspace_id, label, connector, model_id, base_url, auth_mode, secret_key_name,
              enabled, is_default, notes, created_at, updated_at
            ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(id, workspaceId, label, input.connector, modelId, baseUrl, authMode, secretKeyName, enabled ? 1 : 0, isDefault ? 1 : 0, notes, now, now);
      }
    });
    return this.getUserModel(workspaceId, id)!;
  }

  public deleteUserModel(workspaceId: string, id: string): UserModelProfile | null {
    const existing = this.getUserModel(workspaceId, id);
    if (!existing) return null;
    this.conn.prepare('DELETE FROM user_ai_models WHERE id = ? AND workspace_id = ?').run(id, workspaceId);
    return existing;
  }

  private mapUserModel(r: Record<string, unknown>): UserModelProfile {
    return {
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      label: String(r.label),
      connector: String(r.connector) as ConnectorId,
      modelId: String(r.model_id),
      baseUrl: String(r.base_url || ''),
      authMode: String(r.auth_mode || 'api_key') as UserModelAuthMode,
      secretKeyName: String(r.secret_key_name || ''),
      enabled: Boolean(r.enabled),
      isDefault: Boolean(r.is_default),
      notes: String(r.notes || ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  public deleteWorkspaceData(workspaceId: string): void {
    this.transaction(() => {
      // Remove employee_versions before employees (keyed by employee_id, no workspace_id column)
      this.conn
        .prepare('DELETE FROM employee_versions WHERE employee_id IN (SELECT id FROM employees WHERE workspace_id = ?)')
        .run(workspaceId);
      for (const table of [
        'employees',
        'connections',
        'workflows',
        'runs',
        'run_events',
        'conversations',
        'messages',
        'opportunities',
        'proposals',
        'approval_audit',
        'projects',
        'finance_entries',
        'knowledge_docs',
        'activity_log',
        'meter_readings',
        'quota_snapshots',
        'budget_reservations',
        'colab_jobs',
        'user_ai_models',
        'sync_checkpoints',
        'protected_secrets',
      ]) {
        this.conn.prepare(`DELETE FROM ${table} WHERE workspace_id = ?`).run(workspaceId);
      }
      this.conn.prepare('DELETE FROM workspaces WHERE id = ?').run(workspaceId);
    });
  }

  public logActivity(
    workspaceId: string,
    category: ActivityLogEntry['category'],
    level: ActivityLogEntry['level'],
    message: string,
    detail = '',
  ): ActivityLogEntry {
    const entry: ActivityLogEntry = {
      id: `act_${randomUUID().slice(0, 12)}`,
      workspaceId,
      category,
      level,
      message: message.slice(0, 300),
      detail: detail.slice(0, 2000),
      createdAt: new Date().toISOString(),
    };
    this.conn
      .prepare('INSERT INTO activity_log(id, workspace_id, category, level, message, detail, created_at) VALUES(?,?,?,?,?,?,?)')
      .run(entry.id, entry.workspaceId, entry.category, entry.level, entry.message, entry.detail, entry.createdAt);
    return entry;
  }

  public listActivity(workspaceId: string, limit = 100): ActivityLogEntry[] {
    return this.conn
      .prepare('SELECT * FROM activity_log WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?')
      .all(workspaceId, Math.min(500, Math.max(1, limit)))
      .map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        category: String(r.category) as ActivityLogEntry['category'],
        level: String(r.level) as ActivityLogEntry['level'],
        message: String(r.message),
        detail: String(r.detail ?? ''),
        createdAt: String(r.created_at),
      }));
  }

  private mapWorkspace(r: Record<string, unknown>): WorkspaceRecord {
    return {
      id: String(r.id),
      name: String(r.name),
      companyName: String(r.company_name),
      companyDescription: String(r.company_description || ''),
      companyIndustry: String(r.company_industry || ''),
      companyWebsite: String(r.company_website || ''),
      companyContact: String(r.company_contact || ''),
      language: String(r.language) as WorkspaceRecord['language'],
      timezone: String(r.timezone),
      serviceAreas: JSON.parse(String(r.service_areas_json || '[]')),
      preferredMarkets: JSON.parse(String(r.preferred_markets_json || '[]')),
      approvedProjectDir: String(r.approved_project_dir || ''),
      theme: String(r.theme) as WorkspaceRecord['theme'],
      role: String(r.role) as WorkspaceRecord['role'],
      onboardingCompleted: Boolean(r.onboarding_completed),
      onboardingStep: Number(r.onboarding_step ?? 0),
      defaultConnector: String(r.default_connector) as WorkspaceRecord['defaultConnector'],
      defaultModel: String(r.default_model || 'offline-template'),
      colabAccountEmail: String(r.colab_account_email || ''),
      colabDefaultRuntime:
        r.colab_default_runtime === 't4' || r.colab_default_runtime === 'l4'
          ? (r.colab_default_runtime as 't4' | 'l4')
          : 'cpu',
      colabMcpCommand: String(r.colab_mcp_command || ''),
      hourlyRateUsd: Number(r.hourly_rate_usd ?? 25),
      dailyTokenBudget: Number(r.daily_token_budget ?? 250000),
      monthlyBudgetUsd: Number(r.monthly_budget_usd ?? 25),
      strictCostMode: Boolean(r.strict_cost_mode),
      maxDelegationDepth: Number(r.max_delegation_depth ?? 4),
      maxRetries: Number(r.max_retries ?? 2),
      globalPaused: Boolean(r.global_paused),
      scheduleTime: String(r.schedule_time || '08:17'),
      scheduleTimezone: String(r.schedule_timezone || 'Asia/Karachi'),
      scheduleEnabled: Boolean(r.schedule_enabled),
      catchUpPolicy: String(r.catch_up_policy || 'single_catchup') as WorkspaceRecord['catchUpPolicy'],
      autostartEnabled: Boolean(r.autostart_enabled),
      minimizeToTray: Boolean(r.minimize_to_tray),
      notificationsEnabled: Boolean(r.notifications_enabled),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  public close(): void {
    this.conn.close();
  }
}
