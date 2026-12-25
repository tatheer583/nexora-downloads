/**
 * Offline Company Profile & Description Parser
 * Extracts structured company details (industry, services, target markets, website, contact,
 * and workspace name) directly from the owner's plain-English company description at startup.
 * 100% local & offline — zero external API calls, zero paid services.
 */
import type { WorkspaceRecord } from './types';

export interface ExtractedCompanyDetails {
  companyName?: string;
  workspaceName?: string;
  companyIndustry: string;
  companyWebsite: string;
  companyContact: string;
  serviceAreas: string[];
  preferredMarkets: string[];
  matchedSignals: string[];
}

const SERVICE_KEYWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bwebsites?\b|\bweb\s+dev(elopment)?\b|\bweb\s+apps?\b/i, label: 'Website Development' },
  { pattern: /\bredesign(s|ing)?\b|\bui\s*\/?\s*ux\b/i, label: 'Website Redesign & UI/UX' },
  { pattern: /\bmaintenance\b|\bsupport\b/i, label: 'Website Maintenance & Support' },
  { pattern: /\bseo\b|\bsearch\s+engine/i, label: 'SEO & Search Optimization' },
  { pattern: /\be-?commerce\b|\bonline\s+stores?\b|\bshopify\b/i, label: 'E-Commerce Platforms' },
  { pattern: /\breal\s+estate\b|\bproperty\b|\bproptech\b/i, label: 'Real Estate Platforms' },
  { pattern: /\bmobile\s+app(lication)?s?\b|\bflutter\b|\bios\b|\bandroid\b/i, label: 'Mobile Applications' },
  { pattern: /\brestaurant(s)?\b|\bhospitality\b|\bpos\b|\bfood\s+ordering\b/i, label: 'Restaurant & Hospitality Systems' },
  { pattern: /\bcustom\s+software\b|\bsoftware\s+engineering\b/i, label: 'Custom Software Development' },
  { pattern: /\bengineering\s+calculators?\b|\bcalculators?\b/i, label: 'Engineering Calculators' },
  { pattern: /\bsaas\b/i, label: 'SaaS Products' },
  { pattern: /\bcrm\b/i, label: 'CRM Systems' },
  { pattern: /\berp\b/i, label: 'ERP Systems' },
  { pattern: /\binventory\b/i, label: 'Inventory Management' },
  { pattern: /\bmanufacturing\b|\bfactory\b|\bdashboards?\b/i, label: 'Manufacturing & Operations Dashboards' },
  { pattern: /\bappointment\b|\bbooking\b|\bscheduling\b/i, label: 'Booking & Appointment Systems' },
  { pattern: /\bapi\s+integration(s)?\b|\bintegrations?\b/i, label: 'API Integrations' },
  { pattern: /\bprocess\s+automation\b|\bworkflow\s+automation\b|\bautomation\b/i, label: 'Process & Workflow Automation' },
  { pattern: /\bai\s+chatbots?\b|\bchatbots?\b/i, label: 'AI Chatbots' },
  { pattern: /\bai[- ]assisted\b|\bai\s+tools?\b|\bai\s+agents?\b|\bmulti-agent\b/i, label: 'AI-Assisted Business Tools' },
  { pattern: /\bclinic\b|\bpharmacy\b|\bhealthcare\b|\bmedical\b/i, label: 'Healthcare & Clinic Software' },
  { pattern: /\btravel\b|\btourism\b|\bhotel\b/i, label: 'Travel & Tourism Platforms' },
  { pattern: /\bcloud\b|\bdevops\b|\bhosting\b/i, label: 'Cloud & DevOps Infrastructure' },
  { pattern: /\bdata\s+analytics\b|\bbi\b|\breporting\b/i, label: 'Analytics & Reporting' },
];

const MARKET_KEYWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\binternational\b|\bglobal\b|\bworldwide\b/i, label: 'International' },
  { pattern: /\buae\b|\bunited\s+arab\s+emirates\b|\bdubai\b|\babu\s+dhabi\b/i, label: 'UAE' },
  { pattern: /\bsaudi\b|\bksa\b|\briyadh\b/i, label: 'Saudi Arabia' },
  { pattern: /\bqatar\b|\bdoha\b/i, label: 'Qatar' },
  { pattern: /\bpakistan\b|\bkarachi\b|\blahore\b|\bislamabad\b/i, label: 'Pakistan' },
  { pattern: /\buk\b|\bunited\s+kingdom\b|\blondon\b/i, label: 'UK' },
  { pattern: /\busa\b|\bunited\s+states\b|\bamerica\b|\bnew\s+york\b/i, label: 'USA' },
  { pattern: /\bcanada\b|\btoronto\b/i, label: 'Canada' },
  { pattern: /\baustralia\b|\bsydney\b/i, label: 'Australia' },
  { pattern: /\beurope\b|\beu\b|\bgermany\b|\bfrance\b/i, label: 'EU' },
];

const INDUSTRY_RULES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bsoftware\s+studio\b|\bsoftware\s+house\b|\bsoftware\s+company\b|\bsaas\b|\bcustom\s+software\b/i, label: 'Software Studio & Custom Engineering' },
  { pattern: /\bai\s+automation\b|\bai\s+labs?\b|\bai\s+agents?\b|\bchatbots?\b/i, label: 'AI & Workflow Automation' },
  { pattern: /\bclinic\b|\bpharmacy\b|\bhealthcare\b|\bhospital\b/i, label: 'Healthcare & Medical Technology' },
  { pattern: /\brestaurant\b|\bhospitality\b|\bcafe\b|\bhotel\b/i, label: 'Hospitality & Restaurant Technology' },
  { pattern: /\breal\s+estate\b|\bproperty\b|\bproptech\b/i, label: 'Real Estate & PropTech' },
  { pattern: /\be-?commerce\b|\bretail\b|\bstore\b/i, label: 'E-Commerce & Digital Retail' },
  { pattern: /\btravel\b|\btours?\b|\btourism\b/i, label: 'Travel & Tourism' },
  { pattern: /\bmanufacturing\b|\bfactory\b|\blogistics\b|\bsupply\s+chain\b/i, label: 'Manufacturing & Operations' },
  { pattern: /\bfinance\b|\bfintech\b|\baccounting\b/i, label: 'Finance & FinTech' },
  { pattern: /\bmarketing\b|\bseo\b|\bagency\b/i, label: 'Digital Agency & Growth' },
];

export function extractCompanyDetailsFromDescription(
  rawDescription: string,
  currentCompanyName = '',
): ExtractedCompanyDetails {
  const desc = (rawDescription || '').trim();
  const matchedSignals: string[] = [];

  // 1. Infer company name if current name is empty or generic placeholder
  let inferredName: string | undefined;
  const isGenericName = !currentCompanyName.trim() || /^my company$/i.test(currentCompanyName.trim());
  if (isGenericName && desc) {
    const headingMatch = desc.match(/^#\s+([^\r\n]{2,80})/);
    const introMatch = desc.match(/^([A-Z][A-Za-z0-9&.\- ]{1,60}?)\s+(?:is\s+an?|builds?|helps?|provides?|delivers?)\b/);
    const weAreMatch = desc.match(/\b(?:we\s+are|company\s+name\s*[:\-])\s*([A-Z][A-Za-z0-9&.\- ]{1,60})/i);
    const candidate = (headingMatch?.[1] || introMatch?.[1] || weAreMatch?.[1] || '').trim().replace(/[.,;:]+$/, '');
    if (candidate.length >= 2) {
      inferredName = candidate;
      matchedSignals.push(`Company Name: ${candidate}`);
    }
  }

  // 2. Extract website URL
  const urlMatch = desc.match(/https?:\/\/[^\s)>,;]+|www\.[a-z0-9.-]+\.[a-z]{2,}[^\s)>,;]*/i);
  const companyWebsite = urlMatch
    ? (urlMatch[0].startsWith('http') ? urlMatch[0] : `https://${urlMatch[0]}`).replace(/[.,;]+$/, '')
    : '';
  if (companyWebsite) matchedSignals.push(`Website: ${companyWebsite}`);

  // 3. Extract contact (email or Founder/Chairman/CEO/Contact line)
  const emailMatch = desc.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const founderMatch = desc.match(/(?:founder(?:\s+and\s+(?:chairman|ceo))?|ceo|owner|contact)\s*[:\-]?\s*([A-Z][A-Za-z .'-]{2,45})/i);
  const companyContact = emailMatch
    ? emailMatch[0]
    : founderMatch
      ? founderMatch[0].trim().replace(/[.,;]+$/, '')
      : '';
  if (companyContact) matchedSignals.push(`Contact: ${companyContact}`);

  // 4. Detect industry
  let companyIndustry = '';
  for (const rule of INDUSTRY_RULES) {
    if (rule.pattern.test(desc)) {
      companyIndustry = rule.label;
      matchedSignals.push(`Industry: ${companyIndustry}`);
      break;
    }
  }
  if (!companyIndustry && desc) {
    companyIndustry = 'Technology & Business Services';
  }

  // 5. Extract matching service areas
  const serviceSet = new Set<string>();
  for (const item of SERVICE_KEYWORDS) {
    if (item.pattern.test(desc)) {
      serviceSet.add(item.label);
    }
  }
  const serviceAreas = [...serviceSet];
  if (serviceAreas.length > 0) {
    matchedSignals.push(`${serviceAreas.length} Service Area${serviceAreas.length === 1 ? '' : 's'}`);
  }

  // 6. Extract preferred target markets
  const marketSet = new Set<string>();
  for (const item of MARKET_KEYWORDS) {
    if (item.pattern.test(desc)) {
      marketSet.add(item.label);
    }
  }
  // If described as "international" with no explicit country list, offer strong remote default markets
  if (marketSet.has('International') && marketSet.size === 1) {
    for (const m of ['UAE', 'UK', 'USA', 'Canada', 'Australia', 'Saudi Arabia', 'EU']) {
      marketSet.add(m);
    }
  }
  const preferredMarkets = [...marketSet];
  if (preferredMarkets.length > 0) {
    matchedSignals.push(`${preferredMarkets.length} Target Market${preferredMarkets.length === 1 ? '' : 's'}`);
  }

  const effectiveName = inferredName || currentCompanyName.trim();
  const workspaceName = effectiveName && !/^my company$/i.test(effectiveName)
    ? `${effectiveName} Workspace`
    : undefined;

  return {
    companyName: inferredName,
    workspaceName,
    companyIndustry,
    companyWebsite,
    companyContact,
    serviceAreas,
    preferredMarkets,
    matchedSignals,
  };
}

export function buildCompanyKnowledgeContent(ws: Pick<
  WorkspaceRecord,
  'companyName' | 'companyIndustry' | 'companyDescription' | 'companyWebsite' | 'companyContact' | 'serviceAreas' | 'preferredMarkets' | 'timezone'
>): string {
  const lines = [
    `Company Name: ${ws.companyName}`,
    ws.companyIndustry ? `Industry: ${ws.companyIndustry}` : '',
    ws.companyWebsite ? `Website: ${ws.companyWebsite}` : '',
    ws.companyContact ? `Contact / Leadership: ${ws.companyContact}` : '',
    `Timezone: ${ws.timezone}`,
    ws.serviceAreas.length > 0 ? `Services: ${ws.serviceAreas.join(', ')}` : '',
    ws.preferredMarkets.length > 0 ? `Target Markets: ${ws.preferredMarkets.join(', ')}` : '',
    ws.companyDescription ? `\nCompany Description:\n${ws.companyDescription}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}
