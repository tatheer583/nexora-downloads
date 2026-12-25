import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BusinessService,
  DesktopDatabase,
  LATEST_SCHEMA_VERSION,
  OrchestratorService,
  SecretStore,
  UsageService,
  extractCompanyDetailsFromDescription,
  upsertCompanyProfileKnowledge,
} from '../dist/main/core-exports.mjs';

test('Reversible migrations, company description auto-fill, failed migration rollback, backup/restore, and restart persistence', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-db-'));
  const dbPath = path.join(tmpDir, 'user data with spaces & اردو', 'nexora-desktop.db');
  const backupPath = path.join(tmpDir, 'backup.db');
  try {
    const db = new DesktopDatabase(dbPath);
    assert.equal(db.getSchemaVersion(), LATEST_SCHEMA_VERSION);
    assert.equal(db.integrityCheck(), true);

    // Reversible rollback v3 -> v1 -> v3
    assert.equal(db.rollbackTo(1), 1);
    assert.equal(db.migrateTo(LATEST_SCHEMA_VERSION), LATEST_SCHEMA_VERSION);

    // Verify description-driven company detail extraction (offline)
    const extracted = extractCompanyDetailsFromDescription(
      '# Acme Software Studio\nInternational software studio building websites, SaaS, CRM, mobile applications, and AI automation for UAE and UK clients. https://acme.example',
      'My Company',
    );
    assert.equal(extracted.companyName, 'Acme Software Studio');
    assert.equal(extracted.companyWebsite, 'https://acme.example');
    assert.ok(extracted.serviceAreas.includes('Website Development'));
    assert.ok(extracted.serviceAreas.includes('SaaS Products'));
    assert.ok(extracted.preferredMarkets.includes('UAE'));

    // Save onboarding + company profile + preferences + chat + employee
    const ws = db.ensureDefaultWorkspace();
    db.updateWorkspace(ws.id, {
      companyName: 'Acme Studio',
      companyDescription: 'International software studio building SaaS and AI automation.',
      companyIndustry: extracted.companyIndustry,
      companyWebsite: extracted.companyWebsite,
      onboardingCompleted: true,
      onboardingStep: 4,
      language: 'ur',
      timezone: 'Asia/Karachi',
    });

    // Guard against prefilled business data without embedding real client identifiers.
    assert.equal(ws.companyDescription, '');
    assert.equal(ws.companyWebsite, '');
    assert.equal(ws.companyContact, '');
    assert.equal(db.conn.prepare('SELECT COUNT(*) AS n FROM protected_secrets').get().n, 0);

    const business = new BusinessService(db);
    business.ensureSeededEmployees(ws.id);
    const usage = new UsageService(db);
    const secrets = new SecretStore(db, null);
    const orch = new OrchestratorService(db, business, usage, secrets);
    const conv = orch.createConversation(ws.id, { title: 'Saved Chat' });
    orch.runOwnerDubaiDemo(ws.id, { conversationId: conv.id });

    // Failed migration must roll back cleanly without corrupting schema or data
    assert.throws(() => {
      db.migrateTo(LATEST_SCHEMA_VERSION + 1, [
        {
          version: LATEST_SCHEMA_VERSION + 1,
          name: 'broken_migration',
          upSql: 'CREATE TABLE tmp_ok(x INT); THIS IS INVALID SQL SYNTAX;',
          downSql: 'DROP TABLE IF EXISTS tmp_ok;',
        },
      ]);
    });
    assert.equal(db.getSchemaVersion(), LATEST_SCHEMA_VERSION);
    assert.equal(db.getWorkspace(ws.id).companyName, 'Acme Studio');
    assert.equal(db.getWorkspace(ws.id).companyDescription, 'International software studio building SaaS and AI automation.');

    // Verified backup
    const bak = db.backupTo(backupPath);
    assert.equal(bak.integrityOk, true);
    assert.ok(bak.sizeBytes > 0);
    db.close();

    // Restart persistence (second launch restores onboarding, company details, employees, chat, runs without repeating onboarding)
    const dbRestart = new DesktopDatabase(dbPath);
    const wsAfter = dbRestart.listWorkspaces()[0];
    assert.equal(wsAfter.onboardingCompleted, true);
    assert.equal(wsAfter.companyName, 'Acme Studio');
    assert.equal(wsAfter.companyDescription, 'International software studio building SaaS and AI automation.');
    assert.equal(wsAfter.language, 'ur');
    const orch2 = new OrchestratorService(dbRestart, new BusinessService(dbRestart), new UsageService(dbRestart), new SecretStore(dbRestart, null));
    assert.equal(orch2.listConversations(wsAfter.id).length, 1);
    assert.equal(orch2.listRuns(wsAfter.id).length, 1);
    assert.equal(new BusinessService(dbRestart).listProposals(wsAfter.id).length, 1);
    dbRestart.close();

    // Restore from backup to a fresh path & verify integrity
    const restoredPath = path.join(tmpDir, 'restored.db');
    const res = DesktopDatabase.restoreFromBackup(backupPath, restoredPath);
    assert.equal(res.restored, true);
    assert.equal(res.schemaVersion, LATEST_SCHEMA_VERSION);

    // Corrupt backup rejected
    const badBackup = path.join(tmpDir, 'corrupt.db');
    fs.writeFileSync(badBackup, 'not-a-sqlite-file');
    assert.throws(() => DesktopDatabase.restoreFromBackup(badBackup, path.join(tmpDir, 'never.db')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('User-managed AI models CRUD (add, toggle, delete + secret wipe) & Colab preferences persist cleanly', () => {
  const db = new DesktopDatabase(':memory:');
  const ws = db.ensureDefaultWorkspace();
  const secrets = new SecretStore(db, null);

  const claude = db.upsertUserModel(ws.id, {
    label: 'Claude Code (Pro)',
    connector: 'claude_code',
    modelId: 'claude-sonnet-4-5',
    authMode: 'cli_login',
    isDefault: true,
  });
  const codex = db.upsertUserModel(ws.id, {
    label: 'OpenAI Codex',
    connector: 'codex_cli',
    modelId: 'gpt-5-codex',
    authMode: 'cli_login',
  });
  const custom = db.upsertUserModel(ws.id, {
    label: 'OpenRouter DeepSeek',
    connector: 'openai_compatible',
    modelId: 'deepseek/deepseek-r1',
    baseUrl: 'https://openrouter.ai/api/v1',
    authMode: 'api_key',
    secretKeyName: 'um_key_openrouter',
  });
  secrets.setSecret(ws.id, 'um_key_openrouter', 'sk-or-test-secret');
  assert.equal(db.listUserModels(ws.id).length, 3);
  assert.equal(claude.isDefault, true);
  assert.equal(codex.enabled, true);

  // Toggle disabled
  const toggled = db.upsertUserModel(ws.id, { ...codex, enabled: false });
  assert.equal(toggled.enabled, false);

  // Remove custom model + wipe its secret
  const deleted = db.deleteUserModel(ws.id, custom.id);
  assert.equal(deleted?.secretKeyName, 'um_key_openrouter');
  secrets.deleteSecret(ws.id, deleted.secretKeyName);
  assert.equal(secrets.hasSecret(ws.id, 'um_key_openrouter'), false);
  assert.equal(db.listUserModels(ws.id).length, 2);

  // Colab preferences persist
  const updatedWs = db.updateWorkspace(ws.id, {
    colabAccountEmail: 'user@example.com',
    colabDefaultRuntime: 't4',
    colabMcpCommand: 'uvx git+https://github.com/googlecolab/colab-mcp',
  });
  assert.equal(updatedWs.colabAccountEmail, 'user@example.com');
  assert.equal(updatedWs.colabDefaultRuntime, 't4');

  // Empty modelId rejected cleanly
  assert.throws(() =>
    db.upsertUserModel(ws.id, { label: 'Bad Model', connector: 'openai_api', modelId: '   ' }),
  );

  // Conversation deletion cascades messages transactionally
  const orch = new OrchestratorService(db, new BusinessService(db), new UsageService(db), secrets);
  const c = orch.createConversation(ws.id, { title: 'Temp Thread' });
  assert.equal(orch.deleteConversation(ws.id, c.id), true);
  assert.equal(orch.listConversations(ws.id).length, 0);
  db.close();
});

test('Company profile knowledge upsert matches v1-v4 schema (F-IPC-01) and workspace delete wipes employee_versions (F-DB-01)', () => {
  const db = new DesktopDatabase(':memory:');
  try {
    const wsA = db.createWorkspace({
      name: 'Alpha Workspace',
      companyName: 'Alpha Synthetic Labs',
      companyDescription: 'Custom software and offline workflow tooling.',
      companyIndustry: 'Software Engineering',
    });
    const wsB = db.createWorkspace({
      name: 'Beta Workspace',
      companyName: 'Beta Synthetic Studio',
    });

    // F-IPC-01: upsertCompanyProfileKnowledge must insert and update cleanly with trusted=1 and no missing updated_at column
    assert.equal(upsertCompanyProfileKnowledge(db, wsA), true);
    const updatedWsA = db.updateWorkspace(wsA.id, { companyName: 'Alpha Synthetic Labs v2' });
    assert.equal(upsertCompanyProfileKnowledge(db, updatedWsA), true);
    const doc = db.conn.prepare('SELECT id, scope, title, trusted, revoked FROM knowledge_docs WHERE id = ?').get(`k_company_${wsA.id}`);
    assert.equal(doc?.scope, 'owner_fact');
    assert.equal(doc?.title, 'Alpha Synthetic Labs v2 — Company Profile');
    assert.equal(Number(doc?.trusted), 1);
    assert.equal(Number(doc?.revoked), 0);

    // F-DB-01: deleteWorkspaceData must purge employee_versions for wsA without affecting wsB
    const business = new BusinessService(db);
    const empsA = business.ensureSeededEmployees(wsA.id);
    const empsB = business.ensureSeededEmployees(wsB.id);
    business.updateEmployee(wsA.id, empsA[0].id, { active: true }, 'Version 2 for wipe test');
    const aIds = empsA.map((e) => e.id);
    const bIds = empsB.map((e) => e.id);
    const countVersions = (ids) =>
      Number(
        db.conn
          .prepare(`SELECT COUNT(*) AS c FROM employee_versions WHERE employee_id IN (${ids.map(() => '?').join(',')})`)
          .get(...ids)?.c ?? 0,
      );
    assert.ok(countVersions(aIds) >= empsA.length + 1);
    assert.equal(countVersions(bIds), empsB.length);

    db.deleteWorkspaceData(wsA.id);
    assert.equal(countVersions(aIds), 0, 'All employee_versions for deleted workspace must be wiped');
    assert.equal(countVersions(bIds), empsB.length, 'Sibling workspace employee_versions must remain intact');
  } finally {
    db.close();
  }
});
