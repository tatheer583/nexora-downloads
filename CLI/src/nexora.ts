#!/usr/bin/env node
/**
 * Nexora AI CLI (v1.0.0-preview.1)
 * Wired directly to Nexora's real SQLite database, Employee Studio, Orchestrator,
 * Connector Detector, and Authoritative Usage Accounting Ledger.
 * Zero fabricated token counts, zero auto-sending, zero Codex invocations.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ACCOUNTING_ACCEPTANCE_FIXTURE,
  BusinessService,
  DesktopDatabase,
  OrchestratorService,
  SecretStore,
  DirectProviderAdapter,
  UsageService,
  detectAllConnectors,
  evaluateUpdateManifest,
  formatUsdExact,
  communityStatus,
  type UpdateManifest,
} from '../../Desktop/src/main/core-exports';
import { handleActivityCommand } from './commands/activity';
import { handleApprovalsList } from './commands/approvals';
import { handleColabExport, handleColabStatus } from './commands/colab';
import { handleCompanyCommand } from './commands/company';
import { handleModelsAdd, handleModelsList, handleModelsRemove, handleModelsToggle } from './commands/models';
import { handleWorkflowRun, handleWorkflowsList } from './commands/workflows';

declare const __NEXORA_CLI_VERSION__: string | undefined;
export const CLI_VERSION =
  typeof __NEXORA_CLI_VERSION__ === 'string' ? __NEXORA_CLI_VERSION__ : '1.0.0-preview.1';

export function resolveDbPath(overridePath?: string): string {
  if (overridePath) return path.resolve(overridePath);
  if (process.env.NEXORA_DB_PATH) return path.resolve(process.env.NEXORA_DB_PATH);
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Nexora AI Desktop', 'nexora-desktop.db');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Nexora AI Desktop', 'nexora-desktop.db');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(xdg, 'Nexora AI Desktop', 'nexora-desktop.db');
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx >= 0 && idx + 1 < args.length && !args[idx + 1].startsWith('--')) {
    return args[idx + 1];
  }
  const eq = args.find((a) => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}

function hasFlag(args: string[], ...names: string[]): boolean {
  return names.some((n) => args.includes(n));
}

export function printHelp(): string {
  return [
    `Nexora AI CLI v${CLI_VERSION} — AI Workforce & Multi-Agent Operations`,
    '',
    'USAGE',
    '  nexora <command> [options]',
    '',
    'COMMANDS',
    '  nexora --version                 Print the installed Nexora CLI version',
    '  nexora init [--company NAME]     Initialize a local Nexora workspace & 13 employee templates',
    '  nexora doctor [--json]           Check Node runtime, SQLite integrity, and local connectors',
    '  nexora agents [--json]           List AI employees, roles, tool counts, and active status',
    '  nexora agents activate <NAME>    Activate a seeded or custom employee by name',
    '  nexora models list [--json]      List user-added AI providers and models',
    '  nexora models add --connector X --model Y [--label L] [--base-url U]',
    '  nexora models enable|disable <ID> Toggle an added AI model on or off',
    '  nexora models remove <ID>        Remove local profile and its dedicated key only',
    '  nexora colab status [--json]     Check uvx/python/git and Google Colab MCP readiness',
    '  nexora colab export [--out FILE] Export job JSON for a separate runner',
    '  nexora workflows [--json]        List configured multi-agent workflows',
    '  nexora workflows run [ID] --input "TASK"  Execute a saved multi-step workflow end-to-end',
    '  nexora approvals [--json]        List drafts waiting for manual owner approval',
    '  nexora company [--name N] [--description D] [--auto-fill]  View or update company profile',
    '  nexora activity [--limit N]      Show recent local workspace audit log entries',
    '  nexora run --demo                Run the labeled offline Dubai restaurant fixture workflow',
    '  nexora run "<instruction>"       Execute a single-route instruction in the active workspace',
    '  nexora status [--json]           Show workspace status, leads, drafts, runs, and schedule',
    '  nexora usage [--fixture] [--json] Show token usage (Nexora runs vs Provider totals vs Colab)',
    '  nexora license [--json]          Inspect local community capabilities',
    '  nexora update --check --manifest FILE.json [--json]  Inspect local metadata only',
    '  nexora help                      Display this help reference',
    '',
    'GLOBAL OPTIONS',
    '  --db <path>                      Use an explicit SQLite database path (default: OS app-data)',
    '  --json                           Emit machine-readable JSON output',
    '',
    'SAFETY GUARANTEES',
    '  Zero auto-sending · Zero silent paid API fallback · Codex disabled · Manual owner approvals',
  ].join('\n');
}

export async function runCli(argv: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const asJson = hasFlag(argv, '--json');
  const dbFlag = getFlag(argv, '--db');

  if (argv.length === 0 || hasFlag(argv, '--help', '-h') || argv[0] === 'help') {
    return { code: 0, stdout: printHelp() + '\n', stderr: '' };
  }

  if (hasFlag(argv, '--version', '-v') || argv[0] === 'version') {
    return { code: 0, stdout: `nexora ${CLI_VERSION}\n`, stderr: '' };
  }

  if (argv.some(arg => /^--api-key(?:=|$)/i.test(arg))) {
    return { code: 1, stdout: '', stderr: 'Do not pass keys in arguments. Configure credentials in Desktop.\n' };
  }
  const cmd = argv[0];
  const rest = argv.slice(1);
  // Local metadata inspection must not open a profile, contact a feed or install files.
  if (cmd === 'update') {
    const source = getFlag(rest, '--manifest');
    if (!hasFlag(rest, '--check') || rest.some(arg => /^--apply(?:=|$)/.test(arg)) ||
        !source || !source.endsWith('.json') || /^[\\/]{2}/.test(source) ||
        /^[a-z][a-z\d+.-]+:/i.test(source)) {
      return { code: 1, stdout: '', stderr: 'Updates are on hold. Use update --check --manifest FILE.json for local inspection only.\n' };
    }
    try {
      const absolute = path.resolve(source);
      const info = fs.lstatSync(absolute);
      if (!info.isFile() || info.size > 1024 * 1024) throw new Error('Invalid manifest file.');
      const manifest = JSON.parse(fs.readFileSync(absolute, 'utf8')) as UpdateManifest;
      const platform = process.platform === 'win32' ? 'cli-windows-zip' : 'cli-unix-tarball';
      const check = evaluateUpdateManifest(CLI_VERSION, manifest, platform);
      const displayed = asJson ? JSON.stringify(check, null, 2) : [
        'Local manifest for ' + platform,
        'Current version ' + check.currentVersion,
        'Manifest version ' + check.latestVersion,
        check.reason,
        'No publisher verification, network requests or installation.',
      ].join('\n');
      return { code: check.trusted ? 0 : 1, stdout: displayed + '\n', stderr: '' };
    } catch {
      return { code: 1, stdout: '', stderr: 'Could not read a local JSON manifest of at most 1 MiB.\n' };
    }
  }
  const dbPath = resolveDbPath(dbFlag);
  const db = new DesktopDatabase(dbPath, true);
  const secrets = new SecretStore(db, null);
  const usage = new UsageService(db);
  const business = new BusinessService(db);
  const orchestrator = new OrchestratorService(db, business, usage, secrets);
  orchestrator.registerAdapter(new DirectProviderAdapter('local_ollama', secrets));

  try {
    if (cmd === 'init') {
      const company = getFlag(rest, '--company') || 'My Company';
      const timezone = getFlag(rest, '--timezone') || 'Asia/Karachi';
      const ws = db.ensureDefaultWorkspace();
      const updated = db.updateWorkspace(ws.id, {
        companyName: company,
        timezone,
        onboardingCompleted: true,
        onboardingStep: 4,
      });
      const emps = business.ensureSeededEmployees(updated.id);
      const wfs = orchestrator.ensureSeededWorkflows(updated.id);
      const payload = {
        initialized: true,
        version: CLI_VERSION,
        dbPath,
        workspaceId: updated.id,
        companyName: updated.companyName,
        timezone: updated.timezone,
        employeesSeeded: emps.length,
        workflowsSeeded: wfs.length,
        autoSend: false,
      };
      const out = asJson
        ? JSON.stringify(payload, null, 2)
        : [
            `Initialized Nexora workspace "${updated.companyName}" (${updated.timezone})`,
            `Database:  ${dbPath}`,
            `Employees: ${emps.length} seeded (all inactive by default until reviewed)`,
            `Workflows: ${wfs.length} seeded (scheduled triggers disabled by default)`,
            'Safety:    Manual owner approval required · Zero auto-send',
          ].join('\n');
      return { code: 0, stdout: out + '\n', stderr: '' };
    }

    const ws = db.ensureDefaultWorkspace();
    business.ensureSeededEmployees(ws.id);
    orchestrator.ensureSeededWorkflows(ws.id);

    if (cmd === 'doctor') {
      const integrity = db.integrityCheck();
      const schemaVersion = db.getSchemaVersion();
      const connectors = await detectAllConnectors(ws.id, secrets);
      const payload = {
        cliVersion: CLI_VERSION,
        nodeVersion: process.version,
        platform: `${process.platform}/${process.arch}`,
        dbPath,
        sqliteIntegrityOk: integrity,
        schemaVersion,
        connectors: Object.fromEntries(
          Object.entries(connectors).map(([k, v]) => [
            k,
            {
              installed: v.installed,
              signedIn: v.signedIn,
              ready: v.ready,
              status: v.status,
              version: v.version ?? null,
            },
          ]),
        ),
      };
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
      }
      const lines = [
        `Nexora Doctor (CLI v${CLI_VERSION} · Node ${process.version} · ${process.platform}/${process.arch})`,
        `SQLite: ${dbPath} | integrity=${integrity ? 'ok' : 'FAIL'} | schema=v${schemaVersion}`,
        '',
        'Connectors (passive local status — zero network probes or credential reads):',
      ];
      for (const [id, info] of Object.entries(connectors)) {
        lines.push(
          `  - ${id.padEnd(16)} installed=${String(info.installed).padEnd(5)} signedIn=${info.signedIn.padEnd(8)} ready=${String(info.ready).padEnd(5)} status=${info.status}${info.version ? ` (${info.version})` : ''}`,
        );
      }
      return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
    }

    if (cmd === 'agents') {
      if (rest[0] === 'activate' && rest[1]) {
        const query = rest
          .slice(1)
          .filter((x, i, arr) => !x.startsWith('--') && (i === 0 || arr[i - 1] !== '--db'))
          .join(' ')
          .toLowerCase();
        const match = business.listEmployees(ws.id).find((e) => e.name.toLowerCase().includes(query));
        if (!match) {
          return { code: 1, stdout: '', stderr: `No employee matching "${query}". Run "nexora agents" to list all.\n` };
        }
        const updated = business.updateEmployee(ws.id, match.id, { active: true }, 'Activated via nexora CLI');
        const out = asJson
          ? JSON.stringify(updated, null, 2)
          : `Activated employee "${updated.name}" (v${updated.version}, tools: ${updated.allowedTools.join(', ') || 'none'}).`;
        return { code: 0, stdout: out + '\n', stderr: '' };
      }
      const emps = business.listEmployees(ws.id);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(emps, null, 2) + '\n', stderr: '' };
      }
      const lines = [`AI Employees in "${ws.companyName}" (${emps.length} total):`];
      for (const e of emps) {
        const st = e.revoked ? 'revoked' : e.active ? 'active' : 'inactive';
        lines.push(
          `  - ${e.name.padEnd(24)} role=${e.systemRole.padEnd(9)} status=${st.padEnd(8)} tools=${String(e.allowedTools.length).padEnd(2)} v${e.version}`,
        );
      }
      return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
    }

    if (cmd === 'run') {
      if (hasFlag(rest, '--demo')) {
        const res = orchestrator.runOwnerDubaiDemo(ws.id);
        if (asJson) {
          return { code: 0, stdout: JSON.stringify(res, null, 2) + '\n', stderr: '' };
        }
        const lines = [
          `Run ${res.run.id} (${res.run.status}) — [OFFLINE FIXTURE DEMO]`,
          `  Posted eligible projects: ${res.postedCount}`,
          `  Speculative prospects:    ${res.prospectCount} (kept separate)`,
          `  Closed notices rejected:  ${res.rejectedClosedCount}`,
          `  Duplicates skipped:       ${res.deduplicatedCount}`,
          `  Pending proposal drafts:  ${res.pendingDraftsCount} (waiting for owner approval)`,
          `  External messages sent:   ${res.externalMessagesSent}`,
        ];
        return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
      }

      const instruction = rest
        .filter((a, i) => !a.startsWith('--') && (i === 0 || rest[i - 1] !== '--db'))
        .join(' ')
        .trim();
      if (!instruction) {
        return {
          code: 1,
          stdout: '',
          stderr: 'Provide an instruction (nexora run "Find active booking leads") or pass --demo.\n',
        };
      }
      const conv = orchestrator.createConversation(ws.id, { title: instruction.slice(0, 48) });
      const res = await orchestrator.sendChatInstruction({
        workspaceId: ws.id,
        conversationId: conv.id,
        content: instruction,
        connector: 'offline_fixture',
        model: 'offline-template',
      });
      const out = asJson
        ? JSON.stringify({ runId: res.run.id, status: res.run.status, reply: res.assistantMessage.content }, null, 2)
        : `Run ${res.run.id} (${res.run.status} · ${res.run.executionHost})\n\n${res.assistantMessage.content}`;
      return { code: 0, stdout: out + '\n', stderr: '' };
    }

    if (cmd === 'status') {
      const emps = business.listEmployees(ws.id);
      const opps = business.listOpportunities(ws.id);
      const props = business.listProposals(ws.id);
      const runs = orchestrator.listRuns(ws.id, 5);
      const sched = business.getScheduleStatus(ws.id);
      const fin = business.getFinanceSummaryByCurrency(ws.id);
      const payload = {
        workspace: { id: ws.id, companyName: ws.companyName, timezone: ws.timezone, globalPaused: ws.globalPaused },
        employees: { total: emps.length, active: emps.filter((e) => e.active).length },
        opportunities: {
          postedOpen: opps.filter((o) => o.kind === 'posted' && o.status === 'open').length,
          prospects: opps.filter((o) => o.kind === 'prospect').length,
          closedRejected: opps.filter((o) => o.status === 'closed_rejected').length,
        },
        proposals: {
          pendingApproval: props.filter((p) => p.status === 'pending_approval').length,
          approvedManualOnly: props.filter((p) => p.status === 'approved_manual_only').length,
        },
        recentRuns: runs.length,
        schedule: sched,
        financeByCurrency: fin.byCurrency,
      };
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(payload, null, 2) + '\n', stderr: '' };
      }
      const lines = [
        `Nexora Workspace Status — ${ws.companyName} (${ws.timezone})`,
        `  Emergency Pause:  ${ws.globalPaused ? 'PAUSED' : 'Active'}`,
        `  AI Employees:     ${payload.employees.active} active / ${payload.employees.total} total`,
        `  Opportunities:    ${payload.opportunities.postedOpen} posted open · ${payload.opportunities.prospects} separate prospects · ${payload.opportunities.closedRejected} closed rejected`,
        `  Proposals:        ${payload.proposals.pendingApproval} pending approval · ${payload.proposals.approvedManualOnly} approved (manual only)`,
        `  Recent Runs:      ${payload.recentRuns}`,
        `  Scheduler:        ${sched.activeScheduler} (Next: ${sched.nextRunLabel})`,
      ];
      return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
    }

    if (cmd === 'usage') {
      if (hasFlag(rest, '--fixture')) {
        for (const rule of Object.values(ACCOUNTING_ACCEPTANCE_FIXTURE.prices)) {
          usage.upsertPriceRule(rule);
        }
        usage.recordBatch(ACCOUNTING_ACCEPTANCE_FIXTURE.events.map((e) => ({ ...e, workspaceId: ws.id })), ws.timezone);
      }
      const summary = usage.getSummary({ workspaceId: ws.id, range: 'all', timezone: ws.timezone });
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(summary, null, 2) + '\n', stderr: '' };
      }
      const lines = [
        `Nexora Usage Summary (${ws.companyName})`,
        `  Top Model Answer: ${summary.nexoraRuns.topModelAnswer}`,
        `  Nexora Runs:      ${summary.nexoraRuns.knownTokens.toLocaleString('en-US')} known tokens (${summary.nexoraRuns.unmeteredRequests}/${summary.nexoraRuns.totalRequests} unmetered)`,
      ];
      for (const m of summary.nexoraRuns.byModel) {
        const tok = m.knownTokens !== null ? m.knownTokens.toLocaleString('en-US') : 'Unknown';
        const cost = m.actualChargeUsd != null ? `${formatUsdExact(m.actualChargeUsd)} actual` : formatUsdExact(m.estimatedCostUsd);
        lines.push(`    - ${m.model.padEnd(20)} tokens=${tok.padEnd(10)} cost=${cost}`);
      }
      lines.push(
        `  Provider Totals:  ${summary.providerTotals.bySourceAndModel.map((p) => `${p.source}/${p.model}=${p.knownTokens.toLocaleString('en-US')} (${p.utcDate} UTC)`).join(', ') || 'None imported'}`,
      );
      lines.push(`  Colab Runtime:    ${summary.colabRuntime.totalMinutes} minutes (tracked separately from tokens)`);
      return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
    }

    if (cmd === 'models') {
      const sub = rest[0] || 'list';
      if (sub === 'list' || sub.startsWith('--')) {
        return handleModelsList(db, secrets, ws.id, asJson);
      }
      if (sub === 'add') {
        return handleModelsAdd(
          db,
          secrets,
          ws.id,
          {
            label: getFlag(rest, '--label'),
            connector: getFlag(rest, '--connector'),
            modelId: getFlag(rest, '--model'),
            baseUrl: getFlag(rest, '--base-url'),
            isDefault: hasFlag(rest, '--default'),
          },
          asJson,
        );
      }
      if (sub === 'enable' || sub === 'disable') {
        const target = rest[1] || '';
        if (!target) return { code: 1, stdout: '', stderr: `Usage: nexora models ${sub} <id-or-label>\n` };
        return handleModelsToggle(db, ws.id, target, sub === 'enable', asJson);
      }
      if (sub === 'remove' || sub === 'delete') {
        const target = rest[1] || '';
        if (!target) return { code: 1, stdout: '', stderr: 'Usage: nexora models remove <id-or-label>\n' };
        return handleModelsRemove(db, secrets, ws.id, target, asJson);
      }
      return { code: 1, stdout: '', stderr: `Unknown models subcommand "${sub}". Try: list, add, enable, disable, remove.\n` };
    }

    if (cmd === 'colab') {
      const sub = rest[0] || 'status';
      if (sub === 'status' || sub.startsWith('--')) {
        return await handleColabStatus(db, usage, ws.id, asJson);
      }
      if (sub === 'export') {
        return handleColabExport(
          db,
          usage,
          ws.id,
          {
            title: getFlag(rest, '--title'),
            objective: getFlag(rest, '--objective'),
            runtime: getFlag(rest, '--runtime'),
            outPath: getFlag(rest, '--out'),
          },
          asJson,
        );
      }
      return { code: 1, stdout: '', stderr: `Unknown colab subcommand "${sub}". Try: status, export.\n` };
    }

    if (cmd === 'workflows') {
      const sub = rest[0];
      if (sub === 'run') {
        const wfRef = rest[1] && !rest[1].startsWith('--') ? rest[1] : '';
        return await handleWorkflowRun(
          orchestrator,
          ws.id,
          wfRef,
          { inputPrompt: getFlag(rest, '--input'), userModelId: getFlag(rest, '--model-id') },
          asJson,
        );
      }
      return handleWorkflowsList(orchestrator, ws.id, asJson);
    }

    if (cmd === 'approvals') {
      return handleApprovalsList(business, ws.id, asJson);
    }

    if (cmd === 'company') {
      return handleCompanyCommand(
        db,
        ws.id,
        {
          name: getFlag(rest, '--name'),
          description: getFlag(rest, '--description'),
          industry: getFlag(rest, '--industry'),
          website: getFlag(rest, '--website'),
          autoFill: hasFlag(rest, '--auto-fill'),
        },
        asJson,
      );
    }

    if (cmd === 'activity') {
      return handleActivityCommand(db, ws.id, getFlag(rest, '--limit'), asJson);
    }

    if (cmd === 'license') {
      const result = communityStatus();
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(result, null, 2) + '\n', stderr: '' };
      }
      const lines = [
        `Nexora local edition (${result.tier})`,
        `  Mode:                 ${result.mode}`,
        `  Status:               ${result.reason}`,
        `  Seats / Employees:    ${result.seats} seat · up to ${result.maxActiveEmployees} active employees`,
      ];
      return { code: 0, stdout: lines.join('\n') + '\n', stderr: '' };
    }

    return {
      code: 1,
      stdout: '',
      stderr: `Unknown command "${cmd}". Run "nexora help" to view available commands.\n`,
    };
  } finally {
    db.close();
  }
}

// Execute when invoked directly as a CLI binary (use process.exitCode to avoid Windows Node 24 libuv UV_HANDLE_CLOSING assertion)
const isDirect =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  /nexora(\.mjs|\.ts|\.cjs)?$/i.test(path.basename(process.argv[1]));

if (isDirect) {
  runCli(process.argv.slice(2))
    .then((res) => {
      if (res.stdout) process.stdout.write(res.stdout);
      if (res.stderr) process.stderr.write(res.stderr);
      process.exitCode = res.code;
    })
    .catch((err) => {
      process.stderr.write(`Error: ${String((err as Error)?.message || err)}\n`);
      process.exitCode = 1;
    });
}
