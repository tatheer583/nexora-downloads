/**
 * Authoritative usage accounting, decimal cost math, provider token overlap rules,
 * UTC vs Asia/Karachi date bucketing, and idempotent event reconciliation.
 */
import type { MeterReadingInput, PriceRule, UsageBasis } from './types';

// BigInt micro-dollar (1e-6 USD) arithmetic avoids IEEE-754 float drift.
const MICRO_SCALE = 1_000_000n;

export function roundUsd(microUsd: bigint): number {
  // Exact representation down to 1e-6 USD (6 decimal places, matching USD 0.002575).
  return Number(microUsd) / 1_000_000;
}

export function formatUsdExact(usd: number | null): string {
  if (usd === null || !Number.isFinite(usd)) return 'Unknown';
  if (usd === 0) return 'USD 0.00';
  if (usd < 0.01) return `USD ${usd.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
  return `USD ${usd.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
}

/**
 * Compute authoritative cost in micro-USD using decimal integer math.
 * Returns null whenever any priced component lacks a price rule or token counts are unavailable.
 */
export function estimateMicroUsd(
  reading: {
    inputTokens?: number | null;
    cachedInputTokens?: number | null;
    cacheWriteTokens?: number | null;
    outputTokens?: number | null;
  },
  price: PriceRule | null | undefined,
): bigint | null {
  if (!price) return null;
  const input = reading.inputTokens;
  const output = reading.outputTokens;
  if (input == null || output == null) return null;

  const cached = Math.max(0, Math.min(input, reading.cachedInputTokens ?? 0));
  const uncachedInput = Math.max(0, input - cached);
  const cacheWrite = Math.max(0, reading.cacheWriteTokens ?? 0);

  // Convert price per 1M tokens to nano-dollars per token, then divide by 1,000 -> micro-USD.
  // 1 token at $1.00 / 1M = 1 micro-USD.
  // Multiply price by 1000 (so $0.25 -> 250 milli-micro-USD per token), sum, then divide by 1000.
  const pUncached = BigInt(Math.round(price.uncachedInputPerMillion * 1000));
  const pCached = BigInt(Math.round(price.cachedInputPerMillion * 1000));
  const pWrite = BigInt(Math.round((price.cacheWritePerMillion ?? price.uncachedInputPerMillion) * 1000));
  const pOutput = BigInt(Math.round(price.outputPerMillion * 1000));

  const milliMicro =
    BigInt(uncachedInput) * pUncached +
    BigInt(cached) * pCached +
    BigInt(cacheWrite) * pWrite +
    BigInt(output) * pOutput;

  // Exact integer division with half-up rounding to 1e-6 USD
  return (milliMicro + 500n) / 1000n;
}

/**
 * Provider-specific overlap normalization so cached input or reasoning tokens are never double-counted.
 */
export function normalizeProviderUsage(
  provider: 'openai_responses' | 'anthropic_messages' | 'gemini_generate_content' | 'gemini_interactions',
  raw: Record<string, number | null | undefined>,
): {
  inputTokens: number | null;
  cachedInputTokens: number | null;
  cacheWriteTokens: number | null;
  outputTokens: number | null;
  reasoningTokens: number | null;
  totalTokens: number | null;
  note: string;
} {
  if (provider === 'openai_responses') {
    // OpenAI Responses: input_tokens ALREADY includes cached_tokens; output_tokens ALREADY includes reasoning_tokens.
    const input = raw.input_tokens ?? null;
    const cached = raw.cached_tokens ?? 0;
    const output = raw.output_tokens ?? null;
    const reasoning = raw.reasoning_tokens ?? 0;
    const total =
      raw.total_tokens ?? (input !== null && output !== null ? input + output : null);
    return {
      inputTokens: input,
      cachedInputTokens: cached,
      cacheWriteTokens: 0,
      outputTokens: output,
      reasoningTokens: reasoning,
      totalTokens: total,
      note: 'OpenAI Responses: cached_tokens is a subset of input_tokens; reasoning_tokens is a subset of output_tokens.',
    };
  }
  if (provider === 'anthropic_messages') {
    // Anthropic Messages: cache_creation_input_tokens & cache_read_input_tokens are reported SEPARATELY from input_tokens.
    const baseInput = raw.input_tokens ?? null;
    const cacheRead = raw.cache_read_input_tokens ?? 0;
    const cacheCreate = raw.cache_creation_input_tokens ?? 0;
    const output = raw.output_tokens ?? null;
    const totalInput = baseInput !== null ? baseInput + cacheRead + cacheCreate : null;
    const total = totalInput !== null && output !== null ? totalInput + output : null;
    return {
      inputTokens: totalInput,
      cachedInputTokens: cacheRead,
      cacheWriteTokens: cacheCreate,
      outputTokens: output,
      reasoningTokens: 0,
      totalTokens: total,
      note: 'Anthropic Messages: total input includes uncached input_tokens + cache_read_input_tokens + cache_creation_input_tokens.',
    };
  }
  if (provider === 'gemini_interactions') {
    const input = raw.total_input_tokens ?? raw.input_tokens ?? null;
    const cached = raw.total_cached_tokens ?? raw.cached_tokens ?? 0;
    const output = raw.total_output_tokens ?? raw.output_tokens ?? null;
    const thought = raw.total_thought_tokens ?? raw.thought_tokens ?? 0;
    const total =
      raw.total_tokens ?? (input !== null && output !== null ? input + output + thought : null);
    return {
      inputTokens: input,
      cachedInputTokens: cached,
      cacheWriteTokens: 0,
      outputTokens: output,
      reasoningTokens: thought,
      totalTokens: total,
      note: 'Gemini Interactions API returned usage fields preserved.',
    };
  }
  // gemini_generate_content: promptTokenCount, candidatesTokenCount, thoughtsTokenCount, cachedContentTokenCount, totalTokenCount
  const input = raw.promptTokenCount ?? null;
  const cached = raw.cachedContentTokenCount ?? 0;
  const output = raw.candidatesTokenCount ?? null;
  const thought = raw.thoughtsTokenCount ?? 0;
  const total =
    raw.totalTokenCount ??
    (input !== null && output !== null ? input + output + thought : null);
  return {
    inputTokens: input,
    cachedInputTokens: cached,
    cacheWriteTokens: 0,
    outputTokens: output,
    reasoningTokens: thought,
    totalTokens: total,
    note: 'Gemini GenerateContent usageMetadata preserved.',
  };
}

/**
 * Date conversion helpers: keep UTC day boundaries strictly separate from Asia/Karachi (UTC+05:00) local dates.
 */
export function toUtcDate(isoTimestamp: string): string {
  return new Date(isoTimestamp).toISOString().slice(0, 10);
}

export function toLocalDate(isoTimestamp: string, timeZone = 'Asia/Karachi'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(isoTimestamp));
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export interface ModelAggregate {
  model: string;
  knownTokens: number | null;
  requestCount: number;
  unmeteredCount: number;
  estimatedCostUsd: number | null;
  actualChargeUsd: number | null;
  costStatus: 'actual' | 'estimated' | 'unknown';
  basisSummary: UsageBasis[];
}

export interface UsageSummaryReport {
  nexoraRuns: {
    knownTokens: number;
    totalRequests: number;
    meteredRequests: number;
    unmeteredRequests: number;
    unpricedRequests: number;
    byModel: ModelAggregate[];
    topModelAnswer: string;
  };
  providerTotals: {
    bySourceAndModel: Array<{
      source: string;
      model: string;
      utcDate: string;
      knownTokens: number;
      note: string;
    }>;
  };
  colabRuntime: {
    totalMinutes: number;
    entries: Array<{ id: string; minutes: number; accelerator: string | null; timestamp: string }>;
  };
}

const KIND_PRIORITY: Record<string, number> = {
  incremental: 1,
  cumulative: 2,
  unavailable: 3,
  final: 4,
  billed_retry: 4,
};

/**
 * Pure, deterministic reconciliation engine for usage events.
 * Handles duplicates (same event id), out-of-order/late final events superseding cumulative/incremental snapshots,
 * separate billed retries, unavailable requests, separate Provider Totals, and separate Colab runtime minutes.
 */
export function reconcileUsageEvents(
  rawEvents: MeterReadingInput[],
  prices: Record<string, PriceRule>,
): UsageSummaryReport {
  // 1. Deduplicate strictly by (source, id)
  const dedupedMap = new Map<string, MeterReadingInput>();
  for (const ev of rawEvents) {
    const key = `${ev.source}::${ev.id}`;
    if (!dedupedMap.has(key)) {
      dedupedMap.set(key, ev);
    }
  }
  const events = Array.from(dedupedMap.values());

  // 2. Separate into three non-overlapping layers (NEVER added together):
  //    (a) Nexora runs, (b) Provider totals (account_day), (c) Colab runtime (minutes, never tokens)
  const nexoraEvents = events.filter((e) => e.scope === 'nexora_run');
  const providerEvents = events.filter((e) => e.scope === 'provider_total');
  const colabEvents = events.filter((e) => e.scope === 'colab_runtime');

  // 3. Reconcile Nexora events per requestId (or fallback to event id):
  //    - If a `final` or `billed_retry` arrives (even out of order / late), it supersedes `cumulative` / `incremental`.
  //    - Multiple `incremental` without a `final` sum safely; `cumulative` takes max.
  const byRequest = new Map<string, MeterReadingInput[]>();
  for (const ev of nexoraEvents) {
    const reqKey = ev.requestId ? `${ev.source}::${ev.requestId}` : `${ev.source}::${ev.id}`;
    const list = byRequest.get(reqKey) ?? [];
    list.push(ev);
    byRequest.set(reqKey, list);
  }

  interface ReconciledRequest {
    model: string;
    tokens: number | null;
    microUsd: bigint | null;
    actualChargeUsd: number | null;
    basis: UsageBasis;
    unmetered: boolean;
    unpriced: boolean;
  }

  const reconciled: ReconciledRequest[] = [];

  for (const group of byRequest.values()) {
    // Pick highest-precedence authoritative record for this request
    const finals = group.filter((e) => e.kind === 'final' || e.kind === 'billed_retry');
    let chosen: MeterReadingInput | null = null;
    let totalTokens: number | null = null;

    if (finals.length > 0) {
      // Sort deterministically by timestamp asc and take latest authoritative final
      finals.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      chosen = finals[finals.length - 1];
      totalTokens =
        chosen.totalTokens ??
        (chosen.inputTokens != null && chosen.outputTokens != null
          ? chosen.inputTokens + chosen.outputTokens
          : null);
    } else {
      const cumulatives = group.filter((e) => e.kind === 'cumulative');
      const incrementals = group.filter((e) => e.kind === 'incremental');
      const unavails = group.filter((e) => e.kind === 'unavailable');

      if (cumulatives.length > 0) {
        cumulatives.sort((a, b) => (a.totalTokens ?? 0) - (b.totalTokens ?? 0));
        chosen = cumulatives[cumulatives.length - 1];
        totalTokens = chosen.totalTokens ?? null;
      } else if (incrementals.length > 0) {
        chosen = incrementals[incrementals.length - 1];
        totalTokens = incrementals.reduce((acc, x) => acc + (x.totalTokens ?? 0), 0);
      } else {
        chosen = unavails[0] ?? group[0];
        totalTokens = null;
      }
    }

    const modelName = chosen.actualModel || chosen.requestedModel || 'Unknown model';
    const unmetered = totalTokens === null || chosen.kind === 'unavailable';
    const price = prices[modelName];
    const microUsd = unmetered ? null : estimateMicroUsd(chosen, price);
    const actualCharge = chosen.actualChargeUsd ?? null;
    const unpriced = !unmetered && microUsd === null && actualCharge === null;

    reconciled.push({
      model: modelName,
      tokens: totalTokens,
      microUsd,
      actualChargeUsd: actualCharge,
      basis: unmetered ? 'unavailable' : chosen.usageBasis,
      unmetered,
      unpriced,
    });
  }

  // 4. Aggregate by model
  const modelMap = new Map<
    string,
    {
      knownTokens: number;
      hasKnown: boolean;
      requestCount: number;
      unmeteredCount: number;
      microUsd: bigint;
      hasEstimate: boolean;
      allPriced: boolean;
      actualCharge: number;
      hasActual: boolean;
      bases: Set<UsageBasis>;
    }
  >();

  let totalKnownTokens = 0;
  let unmeteredRequests = 0;
  let unpricedRequests = 0;

  for (const r of reconciled) {
    if (r.unmetered) unmeteredRequests += 1;
    else totalKnownTokens += r.tokens ?? 0;
    if (r.unpriced) unpricedRequests += 1;

    const bucket = modelMap.get(r.model) ?? {
      knownTokens: 0,
      hasKnown: false,
      requestCount: 0,
      unmeteredCount: 0,
      microUsd: 0n,
      hasEstimate: false,
      allPriced: true,
      actualCharge: 0,
      hasActual: false,
      bases: new Set<UsageBasis>(),
    };

    bucket.requestCount += 1;
    bucket.bases.add(r.basis);
    if (r.unmetered) {
      bucket.unmeteredCount += 1;
      bucket.allPriced = false;
    } else {
      bucket.knownTokens += r.tokens ?? 0;
      bucket.hasKnown = true;
      if (r.microUsd !== null) {
        bucket.microUsd += r.microUsd;
        bucket.hasEstimate = true;
      } else {
        bucket.allPriced = false;
      }
      if (r.actualChargeUsd !== null) {
        bucket.actualCharge += r.actualChargeUsd;
        bucket.hasActual = true;
      }
    }
    modelMap.set(r.model, bucket);
  }

  const byModel: ModelAggregate[] = Array.from(modelMap.entries())
    .map(([model, b]) => ({
      model,
      knownTokens: b.hasKnown ? b.knownTokens : null,
      requestCount: b.requestCount,
      unmeteredCount: b.unmeteredCount,
      estimatedCostUsd: b.hasEstimate ? roundUsd(b.microUsd) : null,
      actualChargeUsd: b.hasActual ? b.actualCharge : null,
      costStatus: (b.hasActual ? 'actual' : b.hasEstimate ? 'estimated' : 'unknown') as
        | 'actual'
        | 'estimated'
        | 'unknown',
      basisSummary: Array.from(b.bases),
    }))
    .sort((a, b) => (b.knownTokens ?? -1) - (a.knownTokens ?? -1) || a.model.localeCompare(b.model));

  const leader = byModel.find((m) => m.knownTokens !== null);
  const topModelAnswer = leader
    ? `${leader.model} leads with ${leader.knownTokens!.toLocaleString('en-US')} known tokens across ${leader.requestCount} request(s). Total Nexora known tokens: ${totalKnownTokens.toLocaleString('en-US')} (${unmeteredRequests} unmetered out of ${reconciled.length}).`
    : 'No metered Nexora token usage has been recorded yet.';

  // 5. Provider totals (account-wide aggregates, strictly separate from Nexora runs)
  const providerTotals = providerEvents.map((e) => ({
    source: e.source,
    model: e.actualModel || e.requestedModel || 'Unknown model',
    utcDate: e.utcDate || toUtcDate(e.timestamp),
    knownTokens: e.totalTokens ?? 0,
    note: 'Provider account-wide UTC aggregate (never added to Nexora runs).',
  }));

  // 6. Colab hardware runtime (minutes, never counted as tokens)
  const colabEntries = colabEvents.map((e) => ({
    id: e.id,
    minutes: e.runtimeMinutes ?? 0,
    accelerator: e.accelerator ?? null,
    timestamp: e.timestamp,
  }));
  const totalMinutes = colabEntries.reduce((s, e) => s + e.minutes, 0);

  return {
    nexoraRuns: {
      knownTokens: totalKnownTokens,
      totalRequests: reconciled.length,
      meteredRequests: reconciled.length - unmeteredRequests,
      unmeteredRequests,
      unpricedRequests,
      byModel,
      topModelAnswer,
    },
    providerTotals: {
      bySourceAndModel: providerTotals,
    },
    colabRuntime: {
      totalMinutes,
      entries: colabEntries,
    },
  };
}

export { KIND_PRIORITY, MICRO_SCALE };
