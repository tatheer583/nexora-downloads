/**
 * Sandboxed preload bridge. Exposes strictly narrow typed IPC channels on `window.nexora`.
 * Never exposes ipcRenderer, Node APIs, shell, or raw filesystem access.
 */
import { contextBridge, ipcRenderer } from 'electron';

const nexoraApi = {
  bootstrap: () => ipcRenderer.invoke('nexora:bootstrap'),
  workspace: {
    create: (input: unknown) => ipcRenderer.invoke('nexora:workspace:create', input),
    update: (workspaceId: string, patch: unknown) => ipcRenderer.invoke('nexora:workspace:update', workspaceId, patch),
    pickDir: () => ipcRenderer.invoke('nexora:workspace:pickDir'),
    deleteData: (workspaceId: string) => ipcRenderer.invoke('nexora:workspace:deleteData', workspaceId),
    backup: (workspaceId: string) => ipcRenderer.invoke('nexora:workspace:backup', workspaceId),
  },
  connections: {
    detect: (workspaceId: string) => ipcRenderer.invoke('nexora:connections:detect', workspaceId),
    save: (workspaceId: string, connector: string, cfg: unknown) =>
      ipcRenderer.invoke('nexora:connections:save', workspaceId, connector, cfg),
    test: (workspaceId: string, connector: string) => ipcRenderer.invoke('nexora:connections:test', workspaceId, connector),
    disconnect: (workspaceId: string, connector: string) =>
      ipcRenderer.invoke('nexora:connections:disconnect', workspaceId, connector),
  },
  models: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:models:list', workspaceId),
    save: (workspaceId: string, input: unknown) => ipcRenderer.invoke('nexora:models:save', workspaceId, input),
    toggle: (workspaceId: string, id: string, enabled: boolean) =>
      ipcRenderer.invoke('nexora:models:toggle', workspaceId, id, enabled),
    remove: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:models:remove', workspaceId, id),
    test: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:models:test', workspaceId, id),
    signIn: (connector: string) => ipcRenderer.invoke('nexora:models:signIn', connector),
    signOut: (connector: string) => ipcRenderer.invoke('nexora:models:signOut', connector),
  },
  chat: {
    list: (workspaceId: string, search?: string) => ipcRenderer.invoke('nexora:chat:list', workspaceId, search ?? ''),
    create: (workspaceId: string, input: unknown) => ipcRenderer.invoke('nexora:chat:create', workspaceId, input),
    pin: (workspaceId: string, convId: string) => ipcRenderer.invoke('nexora:chat:pin', workspaceId, convId),
    delete: (workspaceId: string, convId: string) => ipcRenderer.invoke('nexora:chat:delete', workspaceId, convId),
    messages: (workspaceId: string, convId: string) => ipcRenderer.invoke('nexora:chat:messages', workspaceId, convId),
    send: (payload: unknown) => ipcRenderer.invoke('nexora:chat:send', payload),
    pickAttachment: () => ipcRenderer.invoke('nexora:chat:pickAttachment'),
    exportMd: (workspaceId: string, convId: string) => ipcRenderer.invoke('nexora:chat:exportMd', workspaceId, convId),
  },
  demo: {
    runDubai: (workspaceId: string, convId?: string | null) =>
      ipcRenderer.invoke('nexora:demo:runDubai', workspaceId, convId ?? null),
  },
  runs: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:runs:list', workspaceId),
    cancel: (workspaceId: string, runId: string) => ipcRenderer.invoke('nexora:runs:cancel', workspaceId, runId),
    resume: (workspaceId: string, runId: string, approvalNote?: string, userModelId?: string | null) =>
      ipcRenderer.invoke('nexora:runs:resume', workspaceId, runId, approvalNote ?? 'Approved by owner', userModelId ?? null),
    exportMd: (workspaceId: string, runId: string) => ipcRenderer.invoke('nexora:runs:exportMd', workspaceId, runId),
  },
  workflows: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:workflows:list', workspaceId),
    save: (workspaceId: string, wf: unknown) => ipcRenderer.invoke('nexora:workflows:save', workspaceId, wf),
    run: (workspaceId: string, workflowId: string, opts: unknown) =>
      ipcRenderer.invoke('nexora:workflows:run', workspaceId, workflowId, opts),
  },
  employees: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:employees:list', workspaceId),
    create: (workspaceId: string, input: unknown) => ipcRenderer.invoke('nexora:employees:create', workspaceId, input),
    createFromText: (workspaceId: string, prompt: string) =>
      ipcRenderer.invoke('nexora:employees:createFromText', workspaceId, prompt),
    update: (workspaceId: string, id: string, patch: unknown, note?: string) =>
      ipcRenderer.invoke('nexora:employees:update', workspaceId, id, patch, note ?? 'Updated'),
    duplicate: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:employees:duplicate', workspaceId, id),
    revoke: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:employees:revoke', workspaceId, id),
    versions: (employeeId: string) => ipcRenderer.invoke('nexora:employees:versions', employeeId),
    rollback: (workspaceId: string, employeeId: string, ver: number) =>
      ipcRenderer.invoke('nexora:employees:rollback', workspaceId, employeeId, ver),
  },
  sales: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:sales:list', workspaceId),
    exportCrm: (workspaceId: string) => ipcRenderer.invoke('nexora:sales:exportCrm', workspaceId),
  },
  proposals: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:proposals:list', workspaceId),
    edit: (workspaceId: string, id: string, patch: unknown) =>
      ipcRenderer.invoke('nexora:proposals:edit', workspaceId, id, patch),
    decide: (workspaceId: string, id: string, expectedVer: number, decision: string, note?: string) =>
      ipcRenderer.invoke('nexora:proposals:decide', workspaceId, id, expectedVer, decision, note ?? ''),
    copyApproved: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:proposals:copyApproved', workspaceId, id),
  },
  approvals: {
    audit: (workspaceId: string) => ipcRenderer.invoke('nexora:approvals:audit', workspaceId),
  },
  projects: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:projects:list', workspaceId),
    confirmWin: (workspaceId: string, oppId: string) =>
      ipcRenderer.invoke('nexora:projects:confirmWin', workspaceId, oppId),
  },
  finance: {
    summary: (workspaceId: string) => ipcRenderer.invoke('nexora:finance:summary', workspaceId),
    add: (workspaceId: string, entry: unknown) => ipcRenderer.invoke('nexora:finance:add', workspaceId, entry),
  },
  knowledge: {
    list: (workspaceId: string, q?: string) => ipcRenderer.invoke('nexora:knowledge:list', workspaceId, q ?? ''),
    add: (workspaceId: string, doc: unknown) => ipcRenderer.invoke('nexora:knowledge:add', workspaceId, doc),
    revoke: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:knowledge:revoke', workspaceId, id),
    delete: (workspaceId: string, id: string) => ipcRenderer.invoke('nexora:knowledge:delete', workspaceId, id),
  },
  usage: {
    summary: (filters: unknown) => ipcRenderer.invoke('nexora:usage:summary', filters),
    exportCsv: (filters: unknown) => ipcRenderer.invoke('nexora:usage:exportCsv', filters),
    loadFixture: (workspaceId: string) => ipcRenderer.invoke('nexora:usage:loadFixture', workspaceId),
    importT3Json: (workspaceId: string, rawJson: string, alias?: string) =>
      ipcRenderer.invoke('nexora:usage:importT3Json', workspaceId, rawJson, alias ?? 'T3 Host'),
  },
  colab: {
    detectEnv: (workspaceId: string) => ipcRenderer.invoke('nexora:colab:detectEnv', workspaceId),
    connectMcp: (workspaceId: string, customCmd?: string) =>
      ipcRenderer.invoke('nexora:colab:connectMcp', workspaceId, customCmd ?? ''),
    disconnectMcp: (workspaceId: string) => ipcRenderer.invoke('nexora:colab:disconnectMcp', workspaceId),
    copyMcpConfig: () => ipcRenderer.invoke('nexora:colab:copyMcpConfig'),
    callTool: (workspaceId: string, toolName: string, args: Record<string, unknown>) =>
      ipcRenderer.invoke('nexora:colab:callTool', workspaceId, toolName, args),
    listJobs: (workspaceId: string) => ipcRenderer.invoke('nexora:colab:listJobs', workspaceId),
    exportJob: (workspaceId: string, input: unknown) => ipcRenderer.invoke('nexora:colab:exportJob', workspaceId, input),
    importResultJson: (workspaceId: string, rawJson: string) =>
      ipcRenderer.invoke('nexora:colab:importResultJson', workspaceId, rawJson),
  },
  activity: {
    list: (workspaceId: string) => ipcRenderer.invoke('nexora:activity:list', workspaceId),
  },
  schedule: {
    status: (workspaceId: string) => ipcRenderer.invoke('nexora:schedule:status', workspaceId),
  },
  updater: {
    getState: () => ipcRenderer.invoke('nexora:updater:getState'),
    check: () => ipcRenderer.invoke('nexora:updater:check'),
    download: () => ipcRenderer.invoke('nexora:updater:download'),
    install: () => ipcRenderer.invoke('nexora:updater:install'),
    onState: (listener: (state: unknown) => void) => {
      const handler = (_ev: unknown, state: unknown) => listener(state);
      ipcRenderer.on('nexora:updater:state', handler);
      return () => {
        ipcRenderer.removeListener('nexora:updater:state', handler);
      };
    },
  },
  security: {
    status: () => ipcRenderer.invoke('nexora:security:status'),
  },
  openExternal: (url: string) => ipcRenderer.invoke('nexora:openExternal', url),
};

contextBridge.exposeInMainWorld('nexora', nexoraApi);
export type NexoraPreloadApi = typeof nexoraApi;
