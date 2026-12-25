import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ACCOUNTING_ACCEPTANCE_FIXTURE,
  DesktopDatabase,
  UsageService,
  normalizeProviderUsage,
  reconcileUsageEvents,
  toLocalDate,
  toUtcDate,
} from '../dist/main/core-exports.mjs';

test('Exact 8-event accounting acceptance fixture + replay after restart + late/reordered/duplicate events', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-acct-'));
  const dbPath = path.join(tmpDir, 'acct.db');
  try {
    const db1 = new DesktopDatabase(dbPath);
    const ws = db1.ensureDefaultWorkspace();
    const usage1 = new UsageService(db1);

    for (const rule of Object.values(ACCOUNTING_ACCEPTANCE_FIXTURE.prices)) {
      usage1.upsertPriceRule(rule);
    }
    const events = ACCOUNTING_ACCEPTANCE_FIXTURE.events.map((e) => ({ ...e, workspaceId: ws.id }));
    usage1.recordBatch(events);

    const assertExpected = (summary) => {
      assert.equal(summary.nexoraRuns.knownTokens, 4250);
      assert.equal(summary.nexoraRuns.totalRequests, 4);
      assert.equal(summary.nexoraRuns.unmeteredRequests, 1);

      const byModel = new Map(summary.nexoraRuns.byModel.map((m) => [m.model, m]));
      assert.equal(summary.nexoraRuns.byModel[0].model, 'B');
      assert.equal(byModel.get('B').knownTokens, 2500);
      assert.equal(byModel.get('B').estimatedCostUsd, null);
      assert.equal(byModel.get('B').costStatus, 'unknown');

      assert.equal(byModel.get('A').knownTokens, 1750);
      // Uncached input (900+200=1100 @ $1/M = $0.0011) + cached (300 @ $0.25/M = $0.000075) + output (350 @ $4/M = $0.0014) = $0.002575
      assert.equal(byModel.get('A').estimatedCostUsd, 0.002575);

      assert.equal(byModel.get('C').knownTokens, null);
      assert.equal(byModel.get('C').costStatus, 'unknown');

      // Provider totals strictly separate (never added to Nexora 4,250)
      assert.equal(summary.providerTotals.bySourceAndModel.length, 1);
      assert.equal(summary.providerTotals.bySourceAndModel[0].source, 'T3');
      assert.equal(summary.providerTotals.bySourceAndModel[0].knownTokens, 9000);

      // Colab runtime minutes strictly separate from tokens
      assert.equal(summary.colabRuntime.totalMinutes, 12);
    };

    assertExpected(usage1.getSummary({ workspaceId: ws.id, range: 'all' }));
    db1.close();

    // Restart + replay entire fixture + reversed/late/reordered events -> changes NOTHING
    const db2 = new DesktopDatabase(dbPath);
    const usage2 = new UsageService(db2);
    const replayRes = usage2.recordBatch([...events].reverse());
    assert.equal(replayRes.inserted, 0);
    assert.equal(replayRes.duplicates, events.length);
    assertExpected(usage2.getSummary({ workspaceId: ws.id, range: 'all' }));
    db2.close();

    // Pure out-of-order / late cumulative after final test
    const reordered = reconcileUsageEvents([...events].reverse(), ACCOUNTING_ACCEPTANCE_FIXTURE.prices);
    assertExpected(reordered);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Provider token overlap normalization (OpenAI Responses, Anthropic Messages, Gemini)', () => {
  const oa = normalizeProviderUsage('openai_responses', {
    input_tokens: 1200,
    cached_tokens: 300,
    output_tokens: 300,
    reasoning_tokens: 60,
    total_tokens: 1500,
  });
  assert.equal(oa.totalTokens, 1500); // Never double-counts cached or reasoning!
  assert.equal(oa.inputTokens, 1200);
  assert.equal(oa.cachedInputTokens, 300);

  const ant = normalizeProviderUsage('anthropic_messages', {
    input_tokens: 500,
    cache_read_input_tokens: 400,
    cache_creation_input_tokens: 100,
    output_tokens: 200,
  });
  assert.equal(ant.inputTokens, 1000); // Includes separately reported cache creation & read tokens
  assert.equal(ant.totalTokens, 1200);

  const gem = normalizeProviderUsage('gemini_generate_content', {
    promptTokenCount: 800,
    candidatesTokenCount: 150,
    thoughtsTokenCount: 50,
    totalTokenCount: 1000,
  });
  assert.equal(gem.totalTokens, 1000);
  assert.equal(gem.reasoningTokens, 50);
});

test('Midnight boundary separation between UTC and Asia/Karachi (UTC+05:00)', () => {
  const ts = '2026-12-24T20:30:00Z';
  assert.equal(toUtcDate(ts), '2026-12-24');
  assert.equal(toLocalDate(ts, 'Asia/Karachi'), '2026-12-25');
});

test('Transactional concurrent budget reservations & strict cost mode blocking unknown cost', () => {
  const db = new DesktopDatabase(':memory:');
  const ws = db.ensureDefaultWorkspace();
  db.updateWorkspace(ws.id, { monthlyBudgetUsd: 25, dailyTokenBudget: 100000, strictCostMode: true });
  const usage = new UsageService(db);

  // Strict cost mode blocks unknown cost
  const blockedUnknown = usage.reserveBudget({
    workspaceId: ws.id,
    estimatedTokens: 5000,
    estimatedUsd: null,
  });
  assert.equal(blockedUnknown.allowed, false);

  // Two competing $18 reservations against a $25 monthly cap: first passes, second blocked cleanly
  const r1 = usage.reserveBudget({ workspaceId: ws.id, estimatedTokens: 10000, estimatedUsd: 18 });
  const r2 = usage.reserveBudget({ workspaceId: ws.id, estimatedTokens: 10000, estimatedUsd: 18 });
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, false);

  // Reconcile r1 down to $4 -> now a $15 reservation succeeds
  usage.reconcileBudget(r1.reservationId, 4000, 4);
  const r3 = usage.reserveBudget({ workspaceId: ws.id, estimatedTokens: 10000, estimatedUsd: 15 });
  assert.equal(r3.allowed, true);
  db.close();
});
