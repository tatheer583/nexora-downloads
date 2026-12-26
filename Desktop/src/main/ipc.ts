/**
 * Narrow, sender-validated IPC handler layer.
 * Zero raw shell execution or arbitrary filesystem access exposed to renderer.
 */
import fs from 'node:fs';
import path from 'node:path';
import { app, clipboard, dialog, ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { ACCOUNTING_ACCEPTANCE_FIXTURE } from '../shared/fixtures';
import type { ConnectorId, WorkspaceRecord } from '../shared/types';
import { AntigravityAcpAdapter } from './adapters/antigravity';
import {
  ClaudeCodeAdapter,
  CodexCliAdapter,
  OpenAiCompatibleAdapter,
  launchInteractiveCliLogin,
  validateCustomProviderUrl,
} from './adapters/cli-agents';
import { COLAB_MCP_CONFIG_SNIPPET, ColabIntegrationService } from './adapters/colab';
import { detectAllConnectors } from './adapters/detection';
import { DirectProviderAdapter, validateLocalEndpoint } from './adapters/providers';
import { parseT3UsageReportJson, T3Adapter, validateT3Endpoint } from './adapters/t3';
import { DesktopDatabase } from './db';
import type { SecretStore } from './secrets';
import { upsertCompanyProfileKnowledge, type BusinessService } from './services/business';
import type { OrchestratorService } from './services/orchestrator';
import type { AutoUpdaterService } from './services/updater';
import type { UsageService } from './services/usage';
import { TRUSTED_UPDATE_MANIFEST_URL } from '../shared/updates';
import { communityStatus } from '../shared/communityStatus';

export interface AppRuntimeContext {
  db: DesktopDatabase;
  secrets: SecretStore;
  usage: UsageService;
  business: BusinessService;
  orchestrator: OrchestratorService;
  colab: ColabIntegrationService;
  t3: T3Adapter;
  antigravity: AntigravityAcpAdapter;
  claudeCode: ClaudeCodeAdapter;
  codexCli: CodexCliAdapter;
  openaiCompatible: OpenAiCompatibleAdapter;
  providers: Record<'gemini_api' | 'openai_api' | 'anthropic_api' | 'local_ollama', DirectProviderAdapter>;
  updater: AutoUpdaterService;
  productVersion: string;
  getMainWindow: () => BrowserWindow | null;
}

function assertAuthorizedSender(ev: IpcMainInvokeEvent, getMainWindow: () => BrowserWindow | null): void {
  const win = getMainWindow();
  if (!win || ev.sender.id !== win.webContents.id) {
    throw new Error('Unauthorized IPC sender rejected.');
  }
  const url = ev.senderFrame?.url || '';
  if (!url.startsWith('file://')) {
    throw new Error('IPC only allowed from packaged local UI.');
  }
}

export function registerIpcHandlers(ctx: AppRuntimeContext): void {
  const handle = <T>(channel: string, fn: (...args: unknown[]) => T | Promise<T>) => {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, async (ev, ...args) => {
      assertAuthorizedSender(ev, ctx.getMainWindow);
      return fn(...args);
    });
  };

  // --- Bootstrap & Workspaces ---
  handle('nexora:bootstrap', async () => {
    const ws = ctx.db.ensureDefaultWorkspace();
    ctx.business.ensureSeededEmployees(ws.id);
    ctx.orchestrator.ensureSeededWorkflows(ws.id);
    const saved = getSavedConnectorConfigs(ctx.db, ws.id);
    const connections = await detectAllConnectors(ws.id, ctx.secrets, saved);
    const userModels = ctx.db.listUserModels(ws.id).map((m) => ({
      ...m,
      hasSecret: m.secretKeyName ? ctx.secrets.hasSecret(ws.id, m.secretKeyName) : false,
    }));
    const colabEnv = await ctx.colab.detectEnvironment(ws.id);
    return {
      appVersion: ctx.productVersion || app.getVersion(),
      platform: process.platform,
      userDataPath: app.getPath('userData'),
      osEncryptionAvailable: ctx.secrets.isOsEncryptionAvailable(),
      workspaces: ctx.db.listWorkspaces(),
      activeWorkspace: ws,
      connections,
      userModels,
      colabStatus: ctx.colab.getStatus(),
      colabEnv,
      updaterState: ctx.updater.getState(),
    };
  });

  handle('nexora:workspace:create', (input: unknown) => {
    const data = input as Parameters<DesktopDatabase['createWorkspace']>[0];
    const ws = ctx.db.createWorkspace(data);
    ctx.business.ensureSeededEmployees(ws.id);
    ctx.orchestrator.ensureSeededWorkflows(ws.id);
    return ws;
  });

  handle('nexora:workspace:update', (workspaceId: unknown, patch: unknown) => {
    const ws = ctx.db.updateWorkspace(String(workspaceId), patch as Partial<WorkspaceRecord>);
    const p = (patch || {}) as Partial<WorkspaceRecord>;
    if (
      p.companyName !== undefined ||
      p.companyDescription !== undefined ||
      p.companyIndustry !== undefined ||
      p.companyWebsite !== undefined ||
      p.companyContact !== undefined ||
      p.serviceAreas !== undefined ||
      p.preferredMarkets !== undefined
    ) {
      upsertCompanyProfileKnowledge(ctx.db, ws);
    }
    if (typeof p.autostartEnabled === 'boolean') {
      try {
        app.setLoginItemSettings({ openAtLogin: ws.autostartEnabled });
      } catch {
        // Ignore on unsupported environments
      }
    }
    return ws;
  });

  handle('nexora:workspace:pickDir', async () => {
    const win = ctx.getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined as never, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select Approved Project Directory',
    });
    return res.canceled ? null : res.filePaths[0] ?? null;
  });

  handle('nexora:workspace:deleteData', (workspaceId: unknown) => {
    const wsId = String(workspaceId);
    ctx.secrets.clearWorkspaceMemory(wsId);
    ctx.db.deleteWorkspaceData(wsId);
    return ctx.db.ensureDefaultWorkspace();
  });

  handle('nexora:workspace:backup', async (workspaceId: unknown) => {
    const win = ctx.getMainWindow();
    const res = await dialog.showSaveDialog(win ?? undefined as never, {
      defaultPath: path.join(app.getPath('documents'), `nexora-backup-${new Date().toISOString().slice(0, 10)}.db`),
      filters: [{ name: 'SQLite Database Backup', extensions: ['db'] }],
    });
    if (res.canceled || !res.filePath) return null;
    const out = ctx.db.backupTo(res.filePath);
    ctx.db.logActivity(String(workspaceId), 'system', 'info', 'Created verified database backup', out.path);
    return out;
  });

  // --- Connections & Secrets ---
  handle('nexora:connections:detect', async (workspaceId: unknown) => {
    const wsId = String(workspaceId);
    const saved = getSavedConnectorConfigs(ctx.db, wsId);
    return detectAllConnectors(wsId, ctx.secrets, saved);
  });

  handle('nexora:connections:save', (workspaceId: unknown, connector: unknown, cfg: unknown) => {
    const wsId = String(workspaceId);
    const connId = String(connector) as ConnectorId;
    const c = (cfg || {}) as {
      endpoint?: string;
      token?: string;
      accountAlias?: string;
      selectedEnvironment?: string;
      selectedProject?: string;
      selectedModel?: string;
      accessMode?: 'read_only' | 'supervised';
    };
    if (c.endpoint?.trim() && !['openai_compatible', 'local_ollama', 't3'].includes(connId)) {
      throw new Error('Use the default endpoint for this provider.');
    }
    if (connId === 'openai_compatible' && c.endpoint) validateCustomProviderUrl(c.endpoint);
    if (connId === 'local_ollama' && c.endpoint) validateLocalEndpoint(c.endpoint);
    if (connId === 't3') {
      const oldEndpoint = getSavedConnectorConfigs(ctx.db, wsId).t3?.endpoint || '';
      if (oldEndpoint !== (c.endpoint?.trim() || '') && ctx.db.conn.prepare(
        'SELECT 1 FROM protected_secrets WHERE workspace_id=? AND key=?'
      ).get(wsId, wsId + '::t3_mcp_token')) throw new Error('Disconnect T3 before changing its endpoint.');
      if (oldEndpoint !== (c.endpoint?.trim() || '') && ctx.secrets.hasSecret(wsId, 't3_mcp_token')) {
        throw new Error('Disconnect T3 before changing its endpoint.');
      }
      if (c.token?.trim() && !c.endpoint?.trim()) throw new Error('Specify the T3 endpoint first.');
    }
    if (connId === 't3' && c.endpoint) {
      validateT3Endpoint(c.endpoint);
    }
    if (typeof c.token === 'string' && c.token.trim()) {
      const secretMap: Partial<Record<ConnectorId, string>> = {
        t3: 't3_mcp_token',
        gemini_api: 'GEMINI_API_KEY',
        openai_api: 'OPENAI_API_KEY',
        anthropic_api: 'ANTHROPIC_API_KEY',
      };
      const keyName = secretMap[connId];
      if (keyName) ctx.secrets.setSecret(wsId, keyName, c.token);
    }
    ctx.db.conn
      .prepare(
        `INSERT OR REPLACE INTO connections(
          id, workspace_id, connector, endpoint, account_alias, selected_environment, selected_project, selected_model, access_mode, status_json, updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?, '{}', ?)`,
      )
      .run(
        `conn_${wsId}_${connId}`,
        wsId,
        connId,
        c.endpoint?.trim() || '',
        c.accountAlias?.trim() || '',
        c.selectedEnvironment?.trim() || '',
        c.selectedProject?.trim() || '',
        c.selectedModel?.trim() || '',
        c.accessMode === 'supervised' ? 'supervised' : 'read_only',
        new Date().toISOString(),
      );
    ctx.db.logActivity(wsId, 'connector', 'info', `Updated ${connId} connection settings`, `accessMode=${c.accessMode || 'read_only'}`);
    return { saved: true, osEncrypted: ctx.secrets.isOsEncryptionAvailable() };
  });

  handle('nexora:connections:test', async (workspaceId: unknown, connector: unknown) => {
    const wsId = String(workspaceId);
    const connId = String(connector) as ConnectorId;
    const saved = getSavedConnectorConfigs(ctx.db, wsId)[connId] || {};
    const cfg = { workspaceId: wsId, endpoint: saved.endpoint || '' };

    if (connId === 't3') return ctx.t3.detect(cfg);
    if (connId === 'claude_code') return ctx.claudeCode.detect();
    if (connId === 'codex_cli') return ctx.codexCli.detect();
    if (connId === 'openai_compatible') return ctx.openaiCompatible.detect(cfg);
    if (connId === 'antigravity') {
      const res = await ctx.antigravity.detect(cfg);
      const quotas = await ctx.antigravity.fetchQuotas(wsId);
      for (const q of quotas) ctx.usage.upsertQuotaSnapshot(q);
      return res;
    }
    if (connId === 'colab') {
      await ctx.colab.refreshTools();
      const all = await detectAllConnectors(wsId, ctx.secrets, getSavedConnectorConfigs(ctx.db, wsId));
      return all.colab;
    }
    if (connId === 'gemini_api' || connId === 'openai_api' || connId === 'anthropic_api' || connId === 'local_ollama') {
      return ctx.providers[connId].detect(cfg);
    }
    const all = await detectAllConnectors(wsId, ctx.secrets, getSavedConnectorConfigs(ctx.db, wsId));
    return all[connId];
  });

  handle('nexora:connections:disconnect', (workspaceId: unknown, connector: unknown) => {
    const wsId = String(workspaceId);
    const connId = String(connector) as ConnectorId;
    const secretMap: Partial<Record<ConnectorId, string>> = {
      t3: 't3_mcp_token',
      gemini_api: 'GEMINI_API_KEY',
      openai_api: 'OPENAI_API_KEY',
      anthropic_api: 'ANTHROPIC_API_KEY',
    };
    if (secretMap[connId]) ctx.secrets.deleteSecret(wsId, secretMap[connId]!);
    ctx.db.conn.prepare('DELETE FROM connections WHERE workspace_id = ? AND connector = ?').run(wsId, connId);
    if (connId === 'colab') ctx.colab.disconnect();
    ctx.db.logActivity(wsId, 'connector', 'info', `Disconnected ${connId}`, 'Local connection removed. Provider access was not revoked.');
    return { disconnected: true };
  });

  // --- Chat & Runs ---
  handle('nexora:chat:list', (workspaceId: unknown, search: unknown) =>
    ctx.orchestrator.listConversations(String(workspaceId), String(search || '')),
  );
  handle('nexora:chat:create', (workspaceId: unknown, input: unknown) =>
    ctx.orchestrator.createConversation(String(workspaceId), (input || {}) as Record<string, unknown>),
  );
  handle('nexora:chat:pin', (workspaceId: unknown, convId: unknown) => {
    ctx.orchestrator.togglePinConversation(String(workspaceId), String(convId));
    return { ok: true };
  });
  handle('nexora:chat:delete', (workspaceId: unknown, convId: unknown) => ({
    deleted: ctx.orchestrator.deleteConversation(String(workspaceId), String(convId)),
  }));
  handle('nexora:chat:messages', (workspaceId: unknown, convId: unknown) =>
    ctx.orchestrator.listMessages(String(workspaceId), String(convId)),
  );
  handle('nexora:chat:send', (payload: unknown) =>
    ctx.orchestrator.sendChatInstruction(payload as Parameters<OrchestratorService['sendChatInstruction']>[0]),
  );
  handle('nexora:chat:pickAttachment', async () => {
    const win = ctx.getMainWindow();
    const res = await dialog.showOpenDialog(win ?? (undefined as never), {
      title: 'Attach Local Text or Code File (Max 64 KB)',
      properties: ['openFile'],
      filters: [
        { name: 'Text, Docs & Code', extensions: ['txt', 'md', 'json', 'csv', 'ts', 'tsx', 'js', 'jsx', 'py', 'html', 'css', 'yml', 'yaml', 'xml', 'sql'] },
      ],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const filePath = res.filePaths[0];
    const stat = fs.statSync(filePath);
    if (stat.size > 65536) {
      throw new Error(`File "${path.basename(filePath)}" is ${(stat.size / 1024).toFixed(1)} KB (limit is 64 KB to protect token budgets).`);
    }
    const excerpt = fs.readFileSync(filePath, 'utf8');
    return { name: path.basename(filePath), path: filePath, excerpt };
  });
  handle('nexora:chat:exportMd', async (workspaceId: unknown, convId: unknown) => {
    const md = ctx.orchestrator.exportConversationMarkdown(String(workspaceId), String(convId));
    const win = ctx.getMainWindow();
    const save = await dialog.showSaveDialog(win ?? (undefined as never), {
      defaultPath: path.join(app.getPath('documents'), `nexora-chat-${new Date().toISOString().slice(0, 10)}.md`),
      filters: [{ name: 'Markdown Document', extensions: ['md'] }],
    });
    if (save.canceled || !save.filePath) return { savedPath: null };
    fs.writeFileSync(save.filePath, md, 'utf8');
    return { savedPath: save.filePath };
  });
  handle('nexora:demo:runDubai', (workspaceId: unknown, convId: unknown) =>
    ctx.orchestrator.runOwnerDubaiDemo(String(workspaceId), { conversationId: convId ? String(convId) : null }),
  );
  handle('nexora:runs:list', (workspaceId: unknown) => ctx.orchestrator.listRuns(String(workspaceId)));
  handle('nexora:runs:cancel', (workspaceId: unknown, runId: unknown) =>
    ctx.orchestrator.cancelRun(String(workspaceId), String(runId)),
  );
  handle('nexora:runs:resume', (workspaceId: unknown, runId: unknown, note: unknown, userModelId: unknown) =>
    ctx.orchestrator.resumeWorkflowRun(
      String(workspaceId),
      String(runId),
      note ? String(note) : 'Approved by owner',
      userModelId ? String(userModelId) : null,
    ),
  );
  handle('nexora:runs:exportMd', async (workspaceId: unknown, runId: unknown) => {
    const md = ctx.orchestrator.exportRunMarkdown(String(workspaceId), String(runId));
    const win = ctx.getMainWindow();
    const save = await dialog.showSaveDialog(win ?? (undefined as never), {
      defaultPath: path.join(app.getPath('documents'), `nexora-workflow-run-${String(runId)}.md`),
      filters: [{ name: 'Markdown Report', extensions: ['md'] }],
    });
    if (save.canceled || !save.filePath) return { savedPath: null };
    fs.writeFileSync(save.filePath, md, 'utf8');
    return { savedPath: save.filePath };
  });

  // --- Workflows ---
  handle('nexora:workflows:list', (workspaceId: unknown) => ctx.orchestrator.listWorkflows(String(workspaceId)));
  handle('nexora:workflows:save', (workspaceId: unknown, wf: unknown) =>
    ctx.orchestrator.saveWorkflow(String(workspaceId), wf as Parameters<OrchestratorService['saveWorkflow']>[1]),
  );
  handle('nexora:workflows:run', (workspaceId: unknown, workflowId: unknown, opts: unknown) =>
    ctx.orchestrator.executeWorkflow(
      String(workspaceId),
      String(workflowId),
      (opts || { inputPrompt: '' }) as Parameters<OrchestratorService['executeWorkflow']>[2],
    ),
  );

  // --- Employees ---
  handle('nexora:employees:list', (workspaceId: unknown) => ctx.business.listEmployees(String(workspaceId)));
  handle('nexora:employees:create', (workspaceId: unknown, input: unknown) =>
    ctx.business.createEmployee(String(workspaceId), input as Parameters<BusinessService['createEmployee']>[1]),
  );
  handle('nexora:employees:createFromText', (workspaceId: unknown, prompt: unknown) =>
    ctx.business.createEmployeeFromPlainLanguage(String(workspaceId), String(prompt || '')),
  );
  handle('nexora:employees:update', (workspaceId: unknown, id: unknown, patch: unknown, note: unknown) =>
    ctx.business.updateEmployee(String(workspaceId), String(id), patch as Record<string, unknown>, String(note || 'Updated')),
  );
  handle('nexora:employees:duplicate', (workspaceId: unknown, id: unknown) =>
    ctx.business.duplicateEmployee(String(workspaceId), String(id)),
  );
  handle('nexora:employees:revoke', (workspaceId: unknown, id: unknown) =>
    ctx.business.revokeEmployee(String(workspaceId), String(id)),
  );
  handle('nexora:employees:versions', (employeeId: unknown) => ctx.business.listEmployeeVersions(String(employeeId)));
  handle('nexora:employees:rollback', (workspaceId: unknown, employeeId: unknown, ver: unknown) =>
    ctx.business.rollbackEmployee(String(workspaceId), String(employeeId), Number(ver)),
  );

  // --- Sales, Approvals, Projects, Finance, Knowledge ---
  handle('nexora:sales:list', (workspaceId: unknown) => ctx.business.listOpportunities(String(workspaceId)));
  handle('nexora:sales:exportCrm', (workspaceId: unknown) => ctx.business.exportOpportunitySummary(String(workspaceId)));
  handle('nexora:proposals:list', (workspaceId: unknown) => ctx.business.listProposals(String(workspaceId)));
  handle('nexora:proposals:edit', (workspaceId: unknown, id: unknown, patch: unknown) =>
    ctx.business.editProposal(String(workspaceId), String(id), patch as Record<string, unknown>),
  );
  handle('nexora:proposals:decide', (workspaceId: unknown, id: unknown, expectedVer: unknown, decision: unknown, note: unknown) => {
    const ws = ctx.db.getWorkspace(String(workspaceId));
    return ctx.business.decideProposal(
      String(workspaceId),
      String(id),
      Number(expectedVer),
      decision as 'approved' | 'rejected' | 'snoozed',
      ws?.role ?? 'owner',
      'Owner',
      String(note || ''),
    );
  });
  handle('nexora:proposals:copyApproved', (workspaceId: unknown, id: unknown) => {
    const prop = ctx.business.listProposals(String(workspaceId)).find((p) => p.id === String(id));
    if (!prop || !ctx.business.canExportApprovedProposal(prop)) {
      throw new Error('Only owner-approved current-version proposals may be copied or exported.');
    }
    clipboard.writeText(prop.body);
    return { copied: true, version: prop.version };
  });
  handle('nexora:approvals:audit', (workspaceId: unknown) => ctx.business.listApprovalAudit(String(workspaceId)));

  handle('nexora:projects:list', (workspaceId: unknown) => ctx.business.listProjects(String(workspaceId)));
  handle('nexora:projects:confirmWin', (workspaceId: unknown, oppId: unknown) => {
    const ws = ctx.db.getWorkspace(String(workspaceId));
    return ctx.business.confirmWinAndCreateProject(String(workspaceId), String(oppId), ws?.role ?? 'owner');
  });

  handle('nexora:finance:summary', (workspaceId: unknown) => ctx.business.getFinanceSummaryByCurrency(String(workspaceId)));
  handle('nexora:finance:add', (workspaceId: unknown, entry: unknown) => {
    const ws = ctx.db.getWorkspace(String(workspaceId));
    return ctx.business.addFinanceEntry(
      String(workspaceId),
      entry as Parameters<BusinessService['addFinanceEntry']>[1],
      ws?.role ?? 'owner',
    );
  });

  handle('nexora:knowledge:list', (workspaceId: unknown, q: unknown) =>
    ctx.business.searchKnowledge(String(workspaceId), String(q || ''), ['owner_fact', 'imported_source', 'ai_suggestion', 'restricted_client']),
  );
  handle('nexora:knowledge:add', (workspaceId: unknown, doc: unknown) =>
    ctx.business.addKnowledgeDoc(String(workspaceId), doc as Parameters<BusinessService['addKnowledgeDoc']>[1]),
  );
  handle('nexora:knowledge:revoke', (workspaceId: unknown, id: unknown) => {
    ctx.business.revokeKnowledgeDoc(String(workspaceId), String(id));
    return { ok: true };
  });
  handle('nexora:knowledge:delete', (workspaceId: unknown, id: unknown) => {
    ctx.business.deleteKnowledgeDoc(String(workspaceId), String(id));
    return { ok: true };
  });

  // --- Usage & Quotas ---
  handle('nexora:usage:summary', (filters: unknown) =>
    ctx.usage.getSummary(filters as Parameters<UsageService['getSummary']>[0]),
  );
  handle('nexora:usage:exportCsv', (filters: unknown) =>
    ctx.usage.exportCsv(filters as Parameters<UsageService['exportCsv']>[0]),
  );
  handle('nexora:usage:loadFixture', (workspaceId: unknown) => {
    const wsId = String(workspaceId);
    for (const rule of Object.values(ACCOUNTING_ACCEPTANCE_FIXTURE.prices)) {
      ctx.usage.upsertPriceRule(rule);
    }
    const batch = ACCOUNTING_ACCEPTANCE_FIXTURE.events.map((e) => ({ ...e, workspaceId: wsId }));
    return ctx.usage.recordBatch(batch);
  });
  handle('nexora:usage:importT3Json', (workspaceId: unknown, rawJson: unknown, alias: unknown) => {
    const events = parseT3UsageReportJson(String(workspaceId), String(rawJson), String(alias || 'T3 Host'));
    return ctx.usage.recordBatch(events);
  });

  // --- Dynamic User-Managed AI Models (Add / Sign In / Toggle / Remove Freely like T3) ---
  handle('nexora:models:list', (workspaceId: unknown) => {
    const wsId = String(workspaceId);
    return ctx.db.listUserModels(wsId).map((m) => ({
      ...m,
      hasSecret: m.secretKeyName ? ctx.secrets.hasSecret(wsId, m.secretKeyName) : false,
    }));
  });

  handle('nexora:models:save', (workspaceId: unknown, input: unknown) => {
    const wsId = String(workspaceId);
    const data = (input || {}) as {
      id?: string;
      label: string;
      connector: ConnectorId;
      modelId: string;
      baseUrl?: string;
      authMode?: 'cli_login' | 'api_key' | 'local' | 'mcp';
      apiKey?: string;
      enabled?: boolean;
      isDefault?: boolean;
      notes?: string;
    };
    if (data.baseUrl?.trim() && !['openai_compatible', 'local_ollama', 't3'].includes(data.connector)) {
      throw new Error('This provider does not accept custom endpoints.');
    }
    if (data.apiKey?.trim() && !['openai_compatible', 'gemini_api', 'openai_api', 'anthropic_api', 't3'].includes(data.connector)) {
      throw new Error('This provider does not accept an API key here.');
    }
    if (data.connector === 'local_ollama' && data.baseUrl) validateLocalEndpoint(data.baseUrl);
    if (data.connector === 'openai_compatible' && !data.baseUrl?.trim()) throw new Error('Enter the provider URL.');
    if (data.connector === 'openai_compatible' && data.baseUrl) {
      validateCustomProviderUrl(data.baseUrl);
    }
    if (data.connector === 't3' && data.baseUrl) {
      validateT3Endpoint(data.baseUrl);
    }

    const existing = data.id ? ctx.db.getUserModel(wsId, data.id) : null;
    if (data.connector === 't3' && data.apiKey?.trim() && !data.baseUrl) throw new Error('Provide the T3 endpoint.');
    if (data.id && !existing) throw new Error('Model profile no longer exists.');
    const saved = ctx.db.upsertUserModel(wsId, {
      id: existing?.id,
      label: data.label,
      connector: data.connector,
      modelId: data.modelId,
      baseUrl: data.baseUrl,
      authMode: data.authMode,
      secretKeyName: existing?.secretKeyName || '',
      enabled: data.enabled ?? true,
      isDefault: data.isDefault ?? false,
      notes: data.notes,
    });

    let finalProfile = saved;
    if (typeof data.apiKey === 'string' && data.apiKey.trim()) {
      const keyName = saved.secretKeyName || `um_key_${saved.id}`;
      ctx.secrets.setSecret(wsId, keyName, data.apiKey.trim());
      finalProfile = ctx.db.upsertUserModel(wsId, {
        ...saved,
        secretKeyName: keyName,
      });
    }

    if (finalProfile.isDefault) {
      ctx.db.updateWorkspace(wsId, {
        defaultConnector: finalProfile.connector,
        defaultModel: finalProfile.modelId,
      });
    }

    ctx.db.logActivity(wsId, 'connector', 'info', `Saved AI model: ${finalProfile.label}`, `${finalProfile.connector} / ${finalProfile.modelId}`);
    return {
      ...finalProfile,
      hasSecret: finalProfile.secretKeyName ? ctx.secrets.hasSecret(wsId, finalProfile.secretKeyName) : false,
    };
  });

  handle('nexora:models:toggle', (workspaceId: unknown, id: unknown, enabled: unknown) => {
    const wsId = String(workspaceId);
    const existing = ctx.db.getUserModel(wsId, String(id));
    if (!existing) throw new Error('Model profile not found.');
    const updated = ctx.db.upsertUserModel(wsId, { ...existing, enabled: Boolean(enabled) });
    return {
      ...updated,
      hasSecret: updated.secretKeyName ? ctx.secrets.hasSecret(wsId, updated.secretKeyName) : false,
    };
  });

  handle('nexora:models:remove', (workspaceId: unknown, id: unknown) => {
    const wsId = String(workspaceId);
    const removed = ctx.secrets.removeModelProfile(wsId, String(id));
    if (removed) ctx.db.logActivity(wsId, 'connector', 'info', 'Removed local model profile', 'Provider sessions and remote keys are unchanged.');
    return { removed, providerRevoked: false, signedOut: false };
  });

  handle('nexora:models:test', async (workspaceId: unknown, id: unknown) => {
    const wsId = String(workspaceId);
    const model = ctx.db.getUserModel(wsId, String(id));
    if (!model) throw new Error('Model profile not found.');
    const cfg = {
      workspaceId: wsId,
      endpoint: model.baseUrl,
      baseUrl: model.baseUrl,
      profileId: model.id,
      secretKeyName: model.secretKeyName,
    };
    if (model.connector === 'claude_code') return ctx.claudeCode.detect();
    if (model.connector === 'codex_cli') return ctx.codexCli.detect();
    if (model.connector === 't3') return ctx.t3.detect(cfg);
    if (model.connector === 'openai_compatible') return ctx.openaiCompatible.detect(cfg);
    if (model.connector === 'antigravity') return ctx.antigravity.detect(cfg);
    if (
      model.connector === 'gemini_api' ||
      model.connector === 'openai_api' ||
      model.connector === 'anthropic_api' ||
      model.connector === 'local_ollama'
    ) {
      return ctx.providers[model.connector].detect(cfg);
    }
    const all = await detectAllConnectors(wsId, ctx.secrets, getSavedConnectorConfigs(ctx.db, wsId));
    return all[model.connector];
  });

  handle('nexora:models:signIn', (connector: unknown) => {
    const c = String(connector);
    if (c === 'claude_code') return launchInteractiveCliLogin('claude', ['auth', 'login']);
    if (c === 'codex_cli') return launchInteractiveCliLogin('codex', ['login']);
    return { launched: false, commandLine: '', message: 'Account sign-in is disabled in this build.' };
  });

  handle('nexora:models:signOut', async (connector: unknown) => {
    return { ok: false, message: 'Native account automation is on HOLD. Use the official CLI to sign out.' };
  });

  // --- Google Colab data exchange. Live transport remains disabled. ---
  handle('nexora:colab:detectEnv', (workspaceId: unknown) => ctx.colab.detectEnvironment(String(workspaceId)));
  handle('nexora:colab:connectMcp', (workspaceId: unknown) =>
    ctx.colab.detectEnvironment(String(workspaceId)),
  );
  handle('nexora:colab:disconnectMcp', (workspaceId: unknown) => {
    ctx.colab.disconnect();
    return ctx.colab.detectEnvironment(String(workspaceId));
  });
  handle('nexora:colab:copyMcpConfig', () => {
    clipboard.writeText(COLAB_MCP_CONFIG_SNIPPET);
    return { copied: true, snippet: COLAB_MCP_CONFIG_SNIPPET };
  });
  handle('nexora:colab:callTool', () => {
    throw new Error('Live Colab tools are on HOLD. Use local job JSON exchange.');
  });
  handle('nexora:colab:listJobs', (workspaceId: unknown) => ctx.colab.listJobs(String(workspaceId)));
  handle('nexora:colab:exportJob', async (workspaceId: unknown, input: unknown) => {
    const data = input as { title: string; objective: string; runtimePreference?: 'cpu' | 't4' | 'l4'; approvedFields?: Record<string, unknown> };
    const pkg = ctx.colab.createManualJobPackage({
      workspaceId: String(workspaceId),
      title: data.title,
      objective: data.objective,
      runtimePreference: data.runtimePreference ?? 'cpu',
      approvedFields: data.approvedFields ?? {},
    });
    const win = ctx.getMainWindow();
    const save = await dialog.showSaveDialog(win ?? undefined as never, {
      defaultPath: path.join(app.getPath('downloads'), `Nexora-Colab-Job-${pkg.job.jobId}.json`),
      filters: [{ name: 'Colab job data', extensions: ['json'] }],
    });
    if (!save.canceled && save.filePath) {
      if (!save.filePath.toLowerCase().endsWith('.json')) throw new Error('Choose a JSON file.');
      fs.writeFileSync(save.filePath, pkg.jobJson, { flag: 'wx', mode: 0o600 });
      ctx.colab.recordExport(pkg.job);
      return { ...pkg.job, savedPath: save.filePath };
    }
    return { ...pkg.job, savedPath: null };
  });
  handle('nexora:colab:importResultJson', (workspaceId: unknown, rawJson: unknown) =>
    ctx.colab.importJobResult(String(workspaceId), String(rawJson)),
  );

  // --- Activity, Schedule, Security Posture, Auto-Updater & Safe External URL ---
  handle('nexora:activity:list', (workspaceId: unknown) => ctx.db.listActivity(String(workspaceId)));
  handle('nexora:schedule:status', (workspaceId: unknown) => ctx.business.getScheduleStatus(String(workspaceId)));

  handle('nexora:updater:getState', () => ctx.updater.getState());
  handle('nexora:updater:check', () => ctx.updater.checkForUpdates(false));
  handle('nexora:updater:download', () => ctx.updater.downloadUpdate());
  handle('nexora:updater:install', () => ctx.updater.installDownloadedUpdate());

  handle('nexora:security:status', () => {
    const license = communityStatus();
    return {
      platform: process.platform,
      arch: process.arch,
      version: ctx.productVersion || app.getVersion(),
      packaged: app.isPackaged,
      sandboxEnabled: true,
      contextIsolation: true,
      nodeIntegrationDisabled: true,
      strictCspEnabled: true,
      permissionLockdown: true,
      deviceAccessBlocked: true,
      singleInstanceLock: true,
      osEncryptionAvailable: ctx.secrets.isOsEncryptionAvailable(),
      osEncryptionEngine: !ctx.secrets.isOsEncryptionAvailable() ? 'Session memory only' :
        process.platform === 'win32'
          ? 'Windows DPAPI (safeStorage)'
          : process.platform === 'linux'
            ? 'Linux Secret Service / Keyring (safeStorage)'
            : 'OS Keychain (safeStorage)',
      trustedUpdateOrigin: TRUSTED_UPDATE_MANIFEST_URL,
      licenseTier: license.tier,
      licenseMode: license.mode,
    };
  });

  handle('nexora:openExternal', async (url: unknown) => {
    const s = String(url || '').trim();
    if (!URL.canParse(s)) {
      throw new Error('Invalid external URL rejected.');
    }
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      throw new Error('Only clean, non-credentialed HTTPS links may be opened externally.');
    }
    await shell.openExternal(parsed.toString());
    return { opened: true };
  });
}

function getSavedConnectorConfigs(
  db: DesktopDatabase,
  workspaceId: string,
): Partial<Record<ConnectorId, { endpoint?: string; selectedModel?: string; accessMode?: string }>> {
  const rows = db.conn.prepare('SELECT connector, endpoint, selected_model, access_mode FROM connections WHERE workspace_id = ?').all(workspaceId);
  const out: Partial<Record<ConnectorId, { endpoint?: string; selectedModel?: string; accessMode?: string }>> = {};
  for (const r of rows) {
    out[String(r.connector) as ConnectorId] = {
      endpoint: String(r.endpoint || ''),
      selectedModel: String(r.selected_model || ''),
      accessMode: String(r.access_mode || 'read_only'),
    };
  }
  return out;
}
