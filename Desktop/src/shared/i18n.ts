import type { LanguageCode } from './types';

export interface UiStrings {
  dir: 'ltr' | 'rtl';
  appTitle: string;
  nav: Record<string, string>;
  demoBanner: string;
  noAutoSendBadge: string;
  emergencyPause: string;
  resumeWork: string;
  runDemoBtn: string;
  sendBtn: string;
}

const EN: UiStrings = {
  dir: 'ltr',
  appTitle: 'Nexora AI',
  nav: {
    chat: 'Chat',
    workflow: 'Workflows',
    approvals: 'Approvals',
    employees: 'Employees',
    usage: 'Usage',
    connections: 'Connections',
    sales: 'Opportunities',
    projects: 'Projects',
    finance: 'Finance',
    knowledge: 'Knowledge',
    activity: 'Activity',
    settings: 'Settings',
  },
  demoBanner: 'Offline Fixture Mode — Demo records stay separate from live data.',
  noAutoSendBadge: 'Safe Mode · No Auto-Send',
  emergencyPause: 'Pause',
  resumeWork: 'Resume',
  runDemoBtn: 'Run Offline Demo',
  sendBtn: 'Send',
};

const UR: UiStrings = {
  dir: 'rtl',
  appTitle: 'نیکزورا اے آئی ڈیسک ٹاپ',
  nav: {
    chat: 'ہوم اور چیٹ',
    workflow: 'ورک فلو',
    approvals: 'منظوریاں',
    employees: 'اے آئی ملازمین',
    usage: 'ٹوکن اور کوٹہ',
    connections: 'کنکشنز',
    sales: 'مواقع',
    projects: 'پروجیکٹس',
    finance: 'مالیات',
    knowledge: 'کمپنی میموری',
    activity: 'سرگرمیاں',
    settings: 'ترتیبات',
  },
  demoBanner: 'آف لائن فکسچر موڈ — ڈیمو ریکارڈز لائیو سیلز اور استعمال سے الگ ہیں۔',
  noAutoSendBadge: 'مالک کی منظوری لازمی · خودکار پیغام بند',
  emergencyPause: 'فوری وقفہ',
  resumeWork: 'دوبارہ شروع کریں',
  runDemoBtn: 'دبئی ریسٹورنٹ ڈیمو چلائیں (آف لائن)',
  sendBtn: 'ہدایت بھیجیں',
};

const UR_LATN: UiStrings = {
  dir: 'ltr',
  appTitle: 'Nexora AI Desktop',
  nav: {
    chat: 'Home aur Chat',
    workflow: 'Workflows',
    approvals: 'Manzooriyan',
    employees: 'AI Mulazmeen',
    usage: 'Tokens aur Quota',
    connections: 'Connections',
    sales: 'Mawaqay',
    projects: 'Projects',
    finance: 'Maliyat',
    knowledge: 'Company Memory',
    activity: 'Sargarmiyan',
    settings: 'Settings',
  },
  demoBanner: 'Offline Fixture Mode — Demo records live sales aur usage se bilkul alag hain.',
  noAutoSendBadge: 'Owner Approval Lazmi · Auto-Send Band',
  emergencyPause: 'Fauri Pause',
  resumeWork: 'Dobara Shuru',
  runDemoBtn: 'Owner Dubai Demo Chalayen (Offline)',
  sendBtn: 'Hidayat Bhejen',
};

export function getStrings(lang: LanguageCode): UiStrings {
  if (lang === 'ur') return UR;
  if (lang === 'ur-Latn') return UR_LATN;
  return EN;
}
