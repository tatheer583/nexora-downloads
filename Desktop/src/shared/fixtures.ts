/**
 * Controlled offline fixtures (clearly labeled as fixtures — never live sales or usage).
 */
import type { MeterReadingInput, OpportunityRecord, PriceRule } from './types';

export const OWNER_DEMO_INSTRUCTION =
  'Review synthetic service requests. Use only the supplied fixture and stage any drafts for review. Do not contact anyone.';

/**
 * Exact 8-event accounting acceptance fixture from Section 6 of the specification.
 * Synthetic model names (A, B, C) and prices for offline verification only.
 */
export const ACCOUNTING_ACCEPTANCE_FIXTURE: {
  window: string;
  prices: Record<string, PriceRule>;
  events: MeterReadingInput[];
} = {
  window: 'one UTC day',
  prices: {
    A: {
      model: 'A',
      provider: 'Synthetic',
      effectiveDate: '2026-01-01',
      sourceUrl: 'fixture://synthetic-price-table',
      currency: 'USD',
      uncachedInputPerMillion: 1,
      cachedInputPerMillion: 0.25,
      outputPerMillion: 4,
    },
  },
  events: [
    {
      id: 'e1',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r1',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'A',
      actualModel: 'A',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'cumulative',
      usageBasis: 'reported',
      totalTokens: 800,
      timestamp: '2026-12-24T09:00:01Z',
    },
    {
      id: 'e2',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r1',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'A',
      actualModel: 'A',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'final',
      usageBasis: 'reported',
      inputTokens: 1200,
      cachedInputTokens: 300,
      outputTokens: 300,
      reasoningTokens: 60,
      totalTokens: 1500,
      timestamp: '2026-12-24T09:00:05Z',
    },
    {
      // Exact duplicate replay of e2
      id: 'e2',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r1',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'A',
      actualModel: 'A',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'final',
      usageBasis: 'reported',
      inputTokens: 1200,
      cachedInputTokens: 300,
      outputTokens: 300,
      reasoningTokens: 60,
      totalTokens: 1500,
      timestamp: '2026-12-24T09:00:05Z',
    },
    {
      id: 'e3',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r2',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'A',
      actualModel: 'A',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'billed_retry',
      usageBasis: 'reported',
      inputTokens: 200,
      cachedInputTokens: 0,
      outputTokens: 50,
      totalTokens: 250,
      timestamp: '2026-12-24T09:01:00Z',
    },
    {
      id: 'e4',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r3',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'B',
      actualModel: 'B',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'final',
      usageBasis: 'reported',
      inputTokens: 2000,
      outputTokens: 500,
      totalTokens: 2500,
      timestamp: '2026-12-24T09:02:00Z',
    },
    {
      id: 'e5',
      workspaceId: 'fixture-ws',
      source: 'Nexora',
      scope: 'nexora_run',
      requestId: 'r4',
      connector: 'offline_fixture',
      provider: 'Synthetic',
      requestedModel: 'C',
      actualModel: 'C',
      executionHost: 'Local Desktop (Offline Fixture)',
      kind: 'unavailable',
      usageBasis: 'unavailable',
      totalTokens: null,
      missingReason: 'Provider did not return token usage for this request',
      timestamp: '2026-12-24T09:03:00Z',
    },
    {
      id: 'e6',
      workspaceId: 'fixture-ws',
      source: 'T3',
      scope: 'provider_total',
      aggregationInterval: 'utc_day',
      utcDate: '2026-12-24',
      connector: 't3',
      provider: 'Antigravity',
      requestedModel: 'A',
      actualModel: 'A',
      executionHost: 'T3 Host',
      kind: 'account_day',
      usageBasis: 'reported',
      totalTokens: 9000,
      timestamp: '2026-12-24T10:00:00Z',
    },
    {
      id: 'e7',
      workspaceId: 'fixture-ws',
      source: 'Colab',
      scope: 'colab_runtime',
      connector: 'colab',
      provider: 'Google Colab',
      executionHost: 'Google Colab VM (CPU)',
      kind: 'runtime',
      usageBasis: 'locally_measured',
      runtimeMinutes: 12,
      accelerator: 'CPU',
      timestamp: '2026-12-24T10:05:00Z',
    },
  ],
};

export interface FixtureOpportunityInput {
  externalId: string;
  kind: 'posted' | 'prospect';
  title: string;
  buyer: string;
  country: string;
  industry: string;
  sourceUrl: string;
  publishedAt: string;
  deadline: string | null;
  remoteFriendlyPakistan: boolean;
  closed: boolean;
  budgetText: string;
  currency: string;
  evidence: string;
  unknowns: string[];
}

/**
 * Controlled Dubai restaurant fixture set required by Section 10:
 * - 1 published eligible request
 * - 1 repeat of that eligible request (must deduplicate)
 * - 1 closed notice (must be rejected)
 * - 1 restaurant with an inferred business need only (must be separated as a speculative prospect)
 * Expected outcome: 1 active posted project, 1 separate prospect, 1 pending draft, 0 external messages.
 */
export const DUBAI_RESTAURANT_FIXTURES: FixtureOpportunityInput[] = [
  {
    externalId: 'dxb-fix-001',
    kind: 'posted',
    title: '[DEMO FIXTURE] Palm Courtyard Dubai — Private Dining Booking & Event Quote Portal',
    buyer: 'Palm Courtyard Kitchen Dubai (Fixture)',
    country: 'UAE',
    industry: 'Hospitality / Restaurant',
    sourceUrl: 'https://fixtures.nexora.invalid/dubai/palm-courtyard-rfp-2026',
    publishedAt: '2026-12-20T08:00:00Z',
    deadline: '2027-01-25T12:00:00Z',
    remoteFriendlyPakistan: true,
    closed: false,
    budgetText: 'USD 2,000 - 2,600 (stated in fixture brief)',
    currency: 'USD',
    evidence:
      'Published request seeking a remote web developer to build a mobile private-dining inquiry and table booking form with automated quote summary for staff approval. Open to international contractors.',
    unknowns: ['Confirm preferred booking widget integration', 'Confirm email sender domain'],
  },
  {
    externalId: 'dxb-fix-001-dup',
    kind: 'posted',
    title: '[DEMO FIXTURE] Palm Courtyard Dubai — Private Dining Booking & Event Quote Portal',
    buyer: 'Palm Courtyard Kitchen Dubai (Fixture)',
    country: 'UAE',
    industry: 'Hospitality / Restaurant',
    sourceUrl: 'https://fixtures.nexora.invalid/dubai/palm-courtyard-rfp-2026',
    publishedAt: '2026-12-21T09:00:00Z',
    deadline: '2027-01-25T12:00:00Z',
    remoteFriendlyPakistan: true,
    closed: false,
    budgetText: 'USD 2,000 - 2,600 (stated in fixture brief)',
    currency: 'USD',
    evidence: 'Duplicate repost of the same Palm Courtyard Dubai RFP URL — must be deduplicated cleanly.',
    unknowns: ['Confirm preferred booking widget integration'],
  },
  {
    externalId: 'dxb-fix-002-closed',
    kind: 'posted',
    title: '[DEMO FIXTURE] Old Creek Bistro Dubai — Expired Reservation App Tender',
    buyer: 'Old Creek Bistro Dubai (Fixture)',
    country: 'UAE',
    industry: 'Hospitality / Restaurant',
    sourceUrl: 'https://fixtures.nexora.invalid/dubai/old-creek-closed-2026',
    publishedAt: '2026-10-01T08:00:00Z',
    deadline: '2026-11-15T12:00:00Z',
    remoteFriendlyPakistan: true,
    closed: true,
    budgetText: 'AED 9,000',
    currency: 'AED',
    evidence: 'Submission window closed on 2026-11-15. Must be rejected as expired/closed.',
    unknowns: [],
  },
  {
    externalId: 'dxb-fix-003-prospect',
    kind: 'prospect',
    title: '[DEMO FIXTURE] Marina Spice Grill Dubai — Static PDF Menu & Manual Phone Bookings',
    buyer: 'Marina Spice Grill Dubai (Fixture)',
    country: 'UAE',
    industry: 'Hospitality / Restaurant',
    sourceUrl: 'https://fixtures.nexora.invalid/dubai/marina-spice-site',
    publishedAt: '2026-12-22T10:00:00Z',
    deadline: null,
    remoteFriendlyPakistan: true,
    closed: false,
    budgetText: 'Unstated (speculative prospect only)',
    currency: 'USD',
    evidence:
      'Public site lists only a PDF menu and phone number for group tables. No published RFP or buying intent confirmed — separate strictly as a speculative prospect.',
    unknowns: ['No confirmed budget or buying intent', 'Requires founder review before any contact'],
  },
];

export type FixtureCheckResult = {
  postedEligible: OpportunityRecord[];
  prospects: OpportunityRecord[];
  rejectedClosed: number;
  deduplicatedCount: number;
};
