/* Business logic adapted for TrueFan AI (enterprise AI video). Originally ported from the reference prototype:
   scoring, sizing, stage probabilities, routing, deployments and access all live here and are
   used by both the browser and the server. */
import type { Deal, Extracted, Level, Member, Person, Settings, VerifyParsed } from './types';

export const STAGES = ['New inbound', 'Qualified', 'Discovery booked', 'Creative workshop', 'Pilot campaign', 'Proposal', 'Security & procurement', 'Won', 'Lost', 'Nurture'];
export const BOARD = STAGES.slice(0, 8);
export const CLOSED = ['Won', 'Lost', 'Nurture'];
export const OPENST = BOARD.slice(0, 7);
export const PROB_DEF: Record<string, number> = { 'New inbound': 5, 'Qualified': 10, 'Discovery booked': 20, 'Creative workshop': 35, 'Pilot campaign': 50, 'Proposal': 65, 'Security & procurement': 80, 'Won': 100, 'Lost': 0, 'Nurture': 0 };
export const ROLES = ['Champion', 'Economic buyer', 'IT / security', 'Procurement', 'User', 'Unknown'];
export const SEN: Record<string, string> = { cxo: 'CXO or founder', vp: 'VP', director: 'Director or head', manager: 'Manager', ic: 'Individual contributor' };
export const DEPS = ['Not stated', 'Self-serve Studio', 'API integration', 'Managed campaign'];
const OPS = /bank|bfsi|financ|insur|nbfc|broking|health|hospital|pharma|travel|hospitality|retail|fashion|d2c|consumer|fmcg|food|e-?commerce|auto|telecom|education|edtech|media|real estate/i;
export const DEF: Settings = { dealMin: 1000000, dealMax: 1500000, campaignsPerYear: 4, aes: 'Riya, Arjun, Meera', fdes: 'Karan, Sana, Aditya, Ishita, Vivek', prob: PROB_DEF };
export const FDE_TEAM = [
  { n: 'Karan', full: 'Karan Mehta', focus: 'BFSI campaigns, CRM and API integrations' },
  { n: 'Sana', full: 'Sana Qureshi', focus: 'Healthcare, pharma and HCP engagement' },
  { n: 'Aditya', full: 'Aditya Rao', focus: 'Real-time AI avatars and WhatsApp bots' },
  { n: 'Ishita', full: 'Ishita Banerjee', focus: 'Retail, D2C and festive celebrity campaigns' },
  { n: 'Vivek', full: 'Vivek Nair', focus: 'Localisation and lip-sync dubbing, 175+ languages' },
];
export const CAP = 22;
export const DSTAGES = ['Brief', 'Script & consent', 'Shoot & avatar', 'Data & integration', 'QA & approvals', 'Live', 'Scale-up'];
/** Playbooks from TrueFan AI's published case studies (truefan.ai/case-study). [title, client, result, link] */
const CS = 'https://www.truefan.ai/case-study/';
export const CASES: Record<string, [string, string, string, string]> = {
  leadgen: ['Agent lead-gen celebrity videos', 'ICICI Prudential', '10,000+ unique AI videos: a celebrity introduced each agent to their prospects by name, lifting response rates and follow-ups.', CS + 'case-study-icici-prudential'],
  funnel: ['WhatsApp funnel recovery and cross-sell', 'Goibibo', 'Personalised video nudges to hotel drop-offs and flight-only bookers on WhatsApp: read rates up 17%.', CS + 'case-study-goibibo-boosted-funnel-conversions-and-cross-sell-with-true-fan-ai-personalized-videos'],
  festive: ['Festive celebrity campaign in regional languages', 'Hero MotoCorp', '24,00,381 personalised celebrity videos in each customer\'s preferred language for the festive season, with record sales.', CS + 'case-study-hero-motocorp-sales'],
  moments: ["Mother's Day real-time API campaign", 'Zomato', '3,50,000+ unique celebrity videos generated through TrueFan\'s API; record single-day order spike and repeat campaigns.', CS + 'case-study-zomato-mothers-day'],
  hcp: ["Doctors' Day HCP greetings", 'Cipla', '6,400+ personalised celebrity greetings for doctors, giving medical reps a warm conversation starter in a regulated industry.', CS + 'case-study-cipla-doctors-day-case-study'],
  trust: ['Trust-led financial outreach', 'Home Credit', 'Name-personalised celebrity videos turned routine finance reminders into trusted conversations: higher response rates.', CS + 'case-study-home-credit'],
  lnd: ['Multilingual lecture localisation (L&D)', 'upGrad', '108 localised lecture videos across 4 Indian languages in 3 days instead of weeks, with linguist-led QA.', CS + 'case-study-upgrad'],
  localise: ['Celebrity ad localisation', 'Bata', 'Celebrity campaign films localised into 6 Indian languages with AI dubbing and linguist QA, keeping each star\'s tone.', CS + 'case-study-bata'],
  dealer: ['Dealer and channel-partner loyalty', 'Asahi India Glass', '500 personalised celebrity birthday videos, delivered by the sales team, to strengthen dealer relationships.', CS + 'case-study-asahi-campaign'],
  workforce: ['Frontline workforce recognition', 'Urban Company', '9,559 personalised year-end videos from the COO to service professionals over WhatsApp and the partner app.', CS + 'case-study-urban-company'],
  interactive: ['Interactive WhatsApp bot videos', 'Samsonite', 'Users type a friend\'s name and destination and instantly get a personalised gifting video to share.', CS + 'case-study-samsonite'],
  employee: ['Employee event engagement', 'Amazon', 'Employees starred in personalised celebrity videos at an internal flagship event, driving sharing and turnout.', CS + 'case-study-amazon'],
};
const REG = /bfsi|bank|insur|broking|financ|nbfc|mutual fund|health|hospital|pharma/i;
export const PROOF = `TrueFan AI facts you may cite (from truefan.ai and its published case studies):
- Enterprise AI video platform: shoot once (about 5 minutes) and generate millions of unique personalised videos, delivered in under 90 seconds.
- Translate and lip-sync video into 175+ languages; real-time AI avatars with under 500 ms end-to-end latency; 500k+ videos a minute at peak.
- Products: personalised AI videos, celebrity / product / UGC ads, 10000x video content, real-time AI avatars, and a self-serve AI Studio (text to video, photo to video, product ads, UGC ads, AI models).
- Delivery: WhatsApp, SMS, email, apps and CRMs through APIs; real-time API generation for live campaigns.
- Security: SOC 2 Type II and ISO 27001 certified; DPDP and C2PA compliance in progress.
- Trusted by 120+ global brands across BFSI, healthcare, travel, digital, fashion and consumer.
- ICICI Prudential: 10,000+ celebrity videos introducing each agent by name to drive lead generation.
- Goibibo: personalised WhatsApp video nudges for hotel drop-offs and cross-sell; read rates up 17%.
- Hero MotoCorp: 24,00,381 personalised celebrity videos in regional languages for the festive season.
- Zomato Mother's Day: 3,50,000+ unique celebrity videos via TrueFan's API; record single-day orders.
- Cipla Doctors' Day: 6,400+ personalised celebrity greetings for doctors.
- Bajaj Finserv: 10M+ videos in 2026 for celebrity-led festive, cross-sell and merchant activation.
- Shriram Life and Finance: 50K+ personalised videos for policyholder lifecycle engagement.
- upGrad: 108 lecture videos localised into 4 languages in 3 days. Bata: celebrity ads localised into 6 Indian languages.
- Urban Company: 9,559 personalised year-end videos from the COO to service professionals.`;

export const EXTRACT = `You turn an inbound enterprise sales email to TrueFan AI (an enterprise AI video company) into a deal record for its sales team. Return ONLY JSON with these keys:
{"company":string,"domain":string,"industry":string,"hq":string,"employees":number|null,"from":{"name":string,"title":string,"email":string},"stakeholders":[{"name":string,"title":string,"email":string,"role":"Champion"|"Economic buyer"|"IT / security"|"Procurement"|"User"|"Unknown"}],"useCases":[short noun phrases, e.g. "Festive personalised videos", "Celebrity ad localisation"],"deployment":"Not stated"|"Self-serve Studio"|"API integration"|"Managed campaign","systems":[tool names mentioned],"signals":{"timeline":bool,"replacing":bool,"security":bool},"seniority":"cxo"|"vp"|"director"|"manager"|"ic","subject":string,"summary":string}
Rules: use only what the email states. employees only if the email states a headcount, else null. Include the sender and everyone in CC in stakeholders. "timeline" = a date, quarter or urgency; "replacing" = an existing tool or contract being replaced; "security" = security review, data privacy, consent or compliance review. deployment: "Self-serve Studio" for self-serve tools, "API integration" for API/CRM/WhatsApp integration or real-time generation, "Managed campaign" for celebrity or end-to-end produced campaigns. Domain from the sender's email. Use empty strings when unknown.`;

/* helpers */
export const now = () => Date.now();
export const hrs = (a: string | number | Date | undefined, b: string | number | Date) => (+new Date(b) - +new Date(a as string)) / 36e5;
export const days = (iso?: string): number | null => (iso ? Math.floor((now() - +new Date(iso)) / 864e5) : null);
export const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = () => ymd(new Date());
export const fdate = (iso?: string) => (iso ? new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
export const inr = (v?: number) => { v = Math.round(v || 0); return v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : v >= 1e5 ? '₹' + (v / 1e5).toFixed(1) + ' L' : '₹' + v.toLocaleString('en-IN'); };
export const num = (v: unknown) => (+(v as number) || 0).toLocaleString('en-IN');
export const list = (s: unknown) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
export const band = (e?: number | null) => (!e ? 'Unknown' : e > 5000 ? '5,000+' : e > 1000 ? '1,001–5,000' : e > 200 ? '201–1,000' : e > 50 ? '51–200' : '1–50');
export const isOpen = (d: Deal) => !CLOSED.includes(d.stage);
export const uid = (p?: string) => (p || 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const prob = (st: string, S: Settings) => +((S.prob || PROB_DEF)[st] ?? PROB_DEF[st] ?? 0);
export const first = (n?: string) => String(n || '').split(/\s+/)[0];

export interface Score { parts: [string, number, number][]; total: number; tier: number }
export function score(d: Deal): Score {
  const E = +(d.employees || 0) || 0;
  const size = E >= 5000 ? 25 : E > 1000 ? 18 : E > 200 ? 8 : 0;
  const it = (d.stakeholders || []).some(s => /\bIT\b|security|CIO|CISO|CTO|infosec/i.test((s.title || '') + ' ' + (s.role || ''))) ? 4 : 0;
  const sen = Math.min(20, (({ cxo: 20, vp: 16, director: 12, manager: 6, ic: 2 } as Record<string, number>)[d.seniority || ''] || 0) + it);
  const uc = Math.min(15, 5 * (d.useCases || []).length);
  const sg = d.signals || {}, sig = 5 * (['timeline', 'replacing', 'security'] as const).filter(k => sg[k]).length;
  const fit = (OPS.test(d.industry || '') ? 10 : 0) + ((d.systems || []).length ? 5 : 0);
  const en = d.engagement || {}, eng = (en.replied ? 4 : 0) + (en.meeting ? 4 : 0) + (en.more ? 2 : 0);
  const parts: [string, number, number][] = [['Company size', size, 25], ['Stakeholder seniority', sen, 20], ['Use-case breadth', uc, 15], ['Intent signals', sig, 15], ['Fit', fit, 15], ['Engagement', eng, 10]];
  const total = parts.reduce((a, p) => a + p[1], 0);
  let tier = E && E < 1000 ? 3 : (total >= 75 || E >= 5000) ? 1 : total >= 50 ? 2 : 3;
  if (d.tierOverride) tier = +d.tierOverride;
  return { parts, total, tier };
}
/** Video-volume sizing: personalised videos scale with company size (a proxy for customer base). */
/** Land = one campaign inside the deal band (₹10–15 L by default), placed by company size, delivery model
    and use-case breadth. Unknown size sits mid-band. Expand = campaigns a year at that value. */
export function size(d: Deal, S: Settings) {
  const E = +(d.employees || 0) || 0, n = (d.useCases || []).length;
  let f = E ? Math.min(1, Math.max(0, (Math.log10(E) - 3) / 2)) : 0.5;
  if (d.deployment === 'API integration' || d.deployment === 'Managed campaign') f += 0.15;
  if (n > 2) f += 0.1;
  f = Math.min(1, Math.max(0, f));
  const lo = +S.dealMin || 0, hi = Math.max(lo, +S.dealMax || 0);
  const land = Math.round((lo + f * (hi - lo)) / 10000) * 10000, campaigns = Math.max(1, +S.campaignsPerYear || 1);
  return { land, expand: land * campaigns, campaigns, pos: f };
}
export const amt = (d: Deal, S: Settings) => (+(d.amount || 0) > 0 ? +(d.amount as number) : size(d, S).land);
export const closeOf = (d: Deal) => d.closeDate || ymd(new Date(new Date(d.receivedAt || now()).getTime() + 60 * 864e5));
/** Deals from the fictional demo pipeline (Setup → Load fictional demo pipeline). */
export const isDemo = (d: { id: string; code?: string }) => /^s\d\d$/.test(d.id) && /^TF-/.test(d.code || '');
export const isForm = (d: Pick<Deal, 'channel'>) => /form/i.test(d.channel || '');
export const isExpansion = (d: Pick<Deal, 'channel'>) => d.channel === 'Account expansion';
export const SRCN = (d: Pick<Deal, 'channel'>) => (isExpansion(d) ? 'Account expansion' : isForm(d) ? 'Website form' : 'Email');
export const BAND_EMP: Record<string, number> = { '1–50 employees': 25, '51–200 employees': 120, '201–1,000 employees': 600, '1,001–5,000 employees': 3000, '5,000+ employees': 5000 };
export const FORM_SIZES = Object.keys(BAND_EMP);
export const sla = (t: number) => (t === 1 ? 2 : t === 2 ? 8 : 72);
export function stalled(d: Deal) { if (!isOpen(d) || d.stage === 'New inbound') return false; return (days(d.lastTouchAt || d.receivedAt) as number) >= 7 || !!(d.nextDate && d.nextDate < today()); }
export const waitingList = (deals: Deal[]) => deals.filter(d => !d.firstReplyAt && d.stage !== 'Lost' && !isExpansion(d));

/** The reference's save(): merge a patch into a deal, stamping stage-change dates. */
export function applyPatch(d: Deal, patch: Partial<Deal>): Deal {
  const p: Partial<Deal> = { ...patch };
  const at = new Date().toISOString();
  if (p.stage && p.stage !== d.stage) { p.stageAt = at; if (['Lost', 'Nurture'].includes(p.stage) && !CLOSED.includes(d.stage)) p.lostFrom = d.stage; }
  if (p.stage === 'Won' && d.stage !== 'Won') p.wonAt = at;
  if (p.stage === 'Lost' && d.stage !== 'Lost') p.lostAt = at;
  return { ...d, ...p, updatedAt: at };
}

/* team and access */
export const MODS: [string, string][] = [['dashboard', 'Dashboard'], ['analytics', 'Analytics'], ['inbound', 'Inbound desk'], ['deals', 'Deals'], ['accounts', 'Accounts and health'], ['conversations', 'Conversations'], ['deployments', 'Campaign delivery'], ['companies', 'Companies'], ['contacts', 'Contacts'], ['tasks', 'Tasks'], ['team', 'Team and access'], ['setup', 'Deal sizing and priority']];
export const VIEWS = MODS.map(m => m[0]);
export const RDEF: Record<string, Partial<Record<string, Level>> & { all?: Level }> = {
  'Admin': { all: 'edit' },
  'Sales leader': { dashboard: 'edit', analytics: 'edit', inbound: 'edit', deals: 'edit', accounts: 'edit', conversations: 'edit', deployments: 'view', companies: 'edit', contacts: 'edit', tasks: 'edit', team: 'view', setup: 'edit' },
  'Account executive': { dashboard: 'view', analytics: 'view', inbound: 'edit', deals: 'edit', accounts: 'edit', conversations: 'view', deployments: 'view', companies: 'edit', contacts: 'edit', tasks: 'edit', team: 'none', setup: 'view' },
  'Solutions engineer': { dashboard: 'view', analytics: 'none', inbound: 'none', deals: 'view', accounts: 'view', conversations: 'view', deployments: 'edit', companies: 'view', contacts: 'view', tasks: 'edit', team: 'none', setup: 'none' },
  'Leadership viewer': { dashboard: 'view', analytics: 'view', inbound: 'view', deals: 'view', accounts: 'view', conversations: 'none', deployments: 'view', companies: 'view', contacts: 'view', tasks: 'none', team: 'none', setup: 'view' },
};
export const RDESC: Record<string, string> = { 'Admin': 'Full control, including roles, access and settings', 'Sales leader': 'Runs the pipeline and settings; sees campaign delivery', 'Account executive': 'Works inbound and deals; reads campaign delivery', 'Solutions engineer': 'Owns campaign delivery; reads deals and accounts', 'Leadership viewer': 'Read-only dashboards and pipeline' };
export const DEF_TEAM: Member[] = [
  { id: 'm1', name: 'Bhupender', email: 'bhupender@truefan.example', title: 'Deal desk owner', role: 'Admin', status: 'Active' },
  { id: 'm2', name: 'Neel Kapoor', email: 'neel.kapoor@truefan.example', title: 'Head of Enterprise Sales, India', role: 'Sales leader', status: 'Active' },
  { id: 'm3', name: 'Riya Sharma', email: 'riya.sharma@truefan.example', title: 'Enterprise AE, consumer and travel', role: 'Account executive', status: 'Active' },
  { id: 'm4', name: 'Arjun Malhotra', email: 'arjun.malhotra@truefan.example', title: 'Enterprise AE, BFSI', role: 'Account executive', status: 'Active' },
  { id: 'm5', name: 'Meera Iyer', email: 'meera.iyer@truefan.example', title: 'Enterprise AE, healthcare and new logos', role: 'Account executive', status: 'Active' },
  { id: 'm6', name: 'Karan Mehta', email: 'karan.mehta@truefan.example', title: 'Solutions engineer, BFSI and APIs', role: 'Solutions engineer', status: 'Active' },
  { id: 'm7', name: 'Sana Qureshi', email: 'sana.qureshi@truefan.example', title: 'Solutions engineer, healthcare and pharma', role: 'Solutions engineer', status: 'Active' },
  { id: 'm8', name: 'Aditya Rao', email: 'aditya.rao@truefan.example', title: 'Solutions engineer, real-time avatars', role: 'Solutions engineer', status: 'Active' },
  { id: 'm9', name: 'Ishita Banerjee', email: 'ishita.banerjee@truefan.example', title: 'Solutions engineer, retail and D2C', role: 'Solutions engineer', status: 'Active' },
  { id: 'm10', name: 'Vivek Nair', email: 'vivek.nair@truefan.example', title: 'Solutions engineer, localisation', role: 'Solutions engineer', status: 'Active' },
  { id: 'm11', name: 'Tanvi Rao', email: 'tanvi.rao@truefan.example', title: "Founder's office", role: 'Leadership viewer', status: 'Invited' },
];
export const AES = (team: Member[]) => team.filter(m => m.role === 'Account executive' && m.status !== 'Suspended').map(m => first(m.name));
export const FDES = (team: Member[]) => team.filter(m => m.role === 'Solutions engineer' && m.status !== 'Suspended').map(m => first(m.name));
export function acc(mod: string, m: Member | undefined): Level {
  if (!m || m.status === 'Suspended') return 'none';
  const r = RDEF[m.role] || {};
  return (m.access && m.access[mod]) || r[mod] || r.all || 'none';
}
const RANK: Record<Level, number> = { none: 0, view: 1, edit: 2 };
export const atLeast = (have: Level, need: Level) => RANK[have] >= RANK[need];

/* deployments */
export function comp(d: Deal) {
  const i = (d.industry || '').toLowerCase(), c = [
    'DPDP Act 2023: notice and consent for personal data used to personalise videos (names, cities, offers); purpose limits and deletion after the campaign',
    'Talent and likeness rights: written consent from every celebrity, employee or customer whose face or voice is used, with usage window and channels',
    'AI-generated content: label synthetic video and keep provenance records (C2PA in progress at TrueFan)',
    'Script approval: client brand and legal sign-off on every script variable and fallback line',
  ];
  if (/whatsapp|sms/.test(JSON.stringify(d.systems || []).toLowerCase()) || d.deployment === 'API integration') c.push('WhatsApp Business policy: opted-in recipients and approved message templates for outbound videos');
  if (/bank|nbfc|financ/.test(i)) c.push('RBI fair practices code: no misleading claims on rates, fees or approvals in personalised offers');
  if (/insur/.test(i)) c.push('IRDAI advertisement and disclosure rules: compliance review of every insurance claim in the script');
  if (/broking|securit|mutual/.test(i)) c.push('SEBI advertisement code: approved disclaimers on investment-related videos');
  if (/pharma/.test(i)) c.push('UCPMP 2024 pharma marketing code: HCP communications only, no product promotion in greetings');
  if (/health|hospital/.test(i)) c.push('Patient data: no health details in video scripts; keep patient lists in the client tenant');
  if (/education|edtech/.test(i)) c.push('Faculty consent for voice cloning and translated lectures');
  return c;
}
export function defApprovals(d: Deal) {
  const r = REG.test(d.industry || ''), i = (d.industry || '').toLowerCase(), a: [string, string][] = [['Client brand and legal script approval', 'Client'], ['Talent / likeness consent', 'Both'], ['Data processing agreement', 'Both'], ['Client compliance review of claims', 'Client']];
  if (/pharma/.test(i)) a.push(['UCPMP review of HCP greetings', 'Client']);
  if (d.deployment === 'API integration') a.push(['Client InfoSec review of API access', 'Client'], ['WhatsApp template approval', 'Client']);
  a.push(['TrueFan creative QA', 'TrueFan'], ['Final creative sign-off', 'Client']);
  return a.map(([name, owner]) => ({ name, owner, status: name === 'Client compliance review of claims' && !r ? 'Not needed' : 'Pending' }));
}
export const effAuto = (d: Deal) => { const p = d.dep || ({} as NonNullable<Deal['dep']>); return 4 * Math.max(1, (d.useCases || []).length) + 2 * (p.integrations || []).length + (({ 'API integration': 6, 'Managed campaign': 5, 'Self-serve Studio': 0 } as Record<string, number>)[d.deployment || ''] ?? 2) + (REG.test(d.industry || '') ? 3 : 0); };
export const eff = (d: Deal) => (+(d.dep?.effortDays || 0) > 0 ? +(d.dep!.effortDays as number) : effAuto(d));
export const remain = (d: Deal) => Math.max(0, eff(d) - (+(d.dep?.loggedHours || 0) || 0) / 8);
export const book30 = (d: Deal) => { const g = d.dep?.goLive ? Math.max(1, (+new Date(d.dep.goLive + 'T00:00') - now()) / 864e5) : 60; return remain(d) * Math.min(1, 30 / g); };
export const depLive = (d: Deal) => ['Live', 'Scale-up'].includes(d.dep?.stage || '');
export const depActive = (d: Deal) => !!d.dep && d.stage !== 'Lost' && d.stage !== 'Nurture';
export type Gate = [string, 'st-ok' | 'st-bl' | 'st-wt', number];
export function gate(d: Deal): Gate {
  const p = d.dep || ({} as NonNullable<Deal['dep']>), ap = (p.approvals || []).filter(a => a.status !== 'Not needed'), pend = ap.filter(a => a.status === 'Pending'), si = DSTAGES.indexOf(p.stage);
  if (depLive(d)) return ['Live in production', 'st-ok', pend.length];
  if (p.goLive && p.goLive < today()) return ['Go-live date passed', 'st-bl', pend.length];
  if (pend.length && si >= 3) return [`Blocked: ${pend.length} approval${pend.length > 1 ? 's' : ''} before production`, 'st-bl', pend.length];
  if (pend.length) return [`${pend.length} approval${pend.length > 1 ? 's' : ''} open`, 'st-wt', pend.length];
  return ['Ready for production', 'st-ok', 0];
}
/** "Start deployment plan": least-loaded engineer unless one is set already. */
export function newDeployment(d: Deal, deals: Deal[]) {
  const loads = (n: string) => deals.filter(x => x.fde === n && x.dep && !depLive(x)).reduce((a, x) => a + remain(x), 0);
  const fde = d.fde || FDE_TEAM.map(p => p.n).sort((a, b) => loads(a) - loads(b))[0];
  const dep = { stage: 'Brief', effortDays: null, loggedHours: 0, goLive: ymd(new Date(now() + 30 * 864e5)), integrations: (d.systems || []).map(s => ({ name: s, status: 'Planned' })), approvals: defApprovals(d), risks: '' };
  return { dep, fde };
}

/* inbound: parsing and routing */
export function toDeal(x: Extracted, extra: Partial<Deal> = {}): Deal {
  const f = x.from || {};
  const sh = (x.stakeholders || []).filter(p => p && p.name) as Person[];
  if (f.name && !sh.some(p => p.name === f.name)) sh.unshift({ name: f.name, title: f.title, email: f.email, role: 'Champion' });
  return {
    id: uid(), code: 'TF-' + String(Math.floor(Math.random() * 9000) + 1000), company: x.company || 'Unknown company', domain: x.domain || '', industry: x.industry || '', hq: x.hq || '', employees: +(x.employees || 0) || 0, channel: 'Email', receivedAt: new Date().toISOString(), subject: x.subject || '', from: { name: f.name || '', title: f.title || '', email: f.email || '' },
    stakeholders: sh.map(p => ({ name: p.name, title: p.title || '', email: p.email || '', role: ROLES.includes(p.role || '') ? p.role : 'Unknown', verified: false })), body: '', useCases: x.useCases || [], deployment: DEPS.includes(x.deployment || '') ? x.deployment : 'Not stated', systems: x.systems || [],
    signals: { timeline: !!x.signals?.timeline, replacing: !!x.signals?.replacing, security: !!x.signals?.security }, seniority: SEN[x.seniority || ''] ? x.seniority : 'manager', engagement: { replied: false, meeting: false, more: false }, stage: 'New inbound', ae: '', fde: '', nextStep: 'First reply', nextDate: today(), cadenceDays: 3, firstReplyAt: '', lastTouchAt: '', touches: [], notes: x.summary || '', ...extra,
  };
}
/** Least-loaded AE for Tier 1 and 2, an engineer for Tier 1, and the next step. */
export function route(d: Deal, deals: Deal[], team: Member[]): Deal {
  const t = score(d).tier, aes = AES(team), fdes = FDES(team);
  const load = (n: string) => deals.filter(x => isOpen(x) && x.ae === n).length;
  if (t < 3 && aes.length) d.ae = aes.slice().sort((a, b) => load(a) - load(b))[0];
  if (t === 1 && fdes.length) d.fde = fdes[Math.floor(Math.random() * fdes.length)];
  if (t === 3) { d.nextStep = 'Nurture reply with AI Studio trial and case studies'; d.cadenceDays = 7; }
  if (t === 1) d.nextStep = 'First reply within 2 hours';
  return d;
}
/** Simple parsing used when Claude is not available. */
export function heuristic(from: string, cc: string, sub: string, body: string): Extracted {
  const m = from.match(/^(.*?)<([^>]+)>(?:\s*,\s*(.*))?$/) || [];
  const email = (m[2] || from.match(/\S+@\S+/)?.[0] || '').trim(); const dom = email.split('@')[1] || '';
  const name = (m[1] || '').trim() || email.split('@')[0]; const title = (m[3] || '').trim(); const t = title.toLowerCase();
  const sen = /chief|ceo|cfo|cto|cio|coo|founder|president/.test(t) ? 'cxo' : /vp|vice/.test(t) ? 'vp' : /director|head/.test(t) ? 'director' : 'manager';
  const ccs = list(cc).map(c => { const e = c.match(/\S+@\S+/)?.[0]?.replace(/[<>]/g, '') || ''; return { name: c.replace(/<.*?>/, '').replace(e, '').trim() || e, title: '', email: e, role: 'Unknown' }; });
  const b = body.toLowerCase();
  return {
    company: (dom.split('.')[0] || 'Unknown').replace(/^./, c => c.toUpperCase()), domain: dom, from: { name, title, email }, stakeholders: [{ name, title, email, role: 'Champion' }, ...ccs], useCases: [], subject: sub, seniority: sen,
    deployment: /celebrit|managed|end-to-end|shoot|tvc/.test(b) ? 'Managed campaign' : /api|whatsapp|crm|integrat|real-?time/.test(b) ? 'API integration' : /self-?serve|studio|ugc|templates?/.test(b) ? 'Self-serve Studio' : 'Not stated',
    signals: { timeline: /q[1-4]|this month|weeks|urgent|by (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(b), replacing: /replac|renew|contract/.test(b), security: /security|privacy|consent|dpdp|compliance|legal|infosec/.test(b) },
    systems: ['WhatsApp', 'Salesforce', 'HubSpot', 'MoEngage', 'CleverTap', 'WebEngage', 'Gupshup', 'Netcore', 'SAP', 'Braze'].filter(x => b.includes(x.toLowerCase())), employees: +(body.match(/(\d[\d,]{2,})\s+(employees|people|staff|agents)/i)?.[1] || '').replace(/,/g, '') || null,
  };
}

/* AI prompts (word for word from the reference) */
export function emailExtractPrompt(from: string, cc: string, sub: string, body: string) { return `${EXTRACT}\n\nFrom: ${from}\nCC: ${cc}\nSubject: ${sub}\n\n${body}`; }
export function formExtractPrompt(F: { name: string; title?: string; email: string; company: string; size: string; message?: string }) {
  return `${EXTRACT}\n\nThis came from the website "Talk to our team" form, not an email.\nName: ${F.name}\nJob title: ${F.title || ''}\nWork email: ${F.email}\nCompany: ${F.company}\nCompany size: ${F.size}\nMessage: ${F.message || ''}`;
}
export function gmailExtractPrompt(rawThreadJson: string) { return `${EXTRACT}\n\nGmail thread (first messages, JSON):\n${rawThreadJson}`; }
export function draftPrompt(d: Deal, kind: 'reply' | 'proposal') {
  const s = score(d), isP = kind === 'proposal';
  const brief = JSON.stringify({ company: d.company, industry: d.industry, hq: d.hq, employees: d.employees, tier: s.tier, stage: d.stage, from: d.from, stakeholders: d.stakeholders, useCases: d.useCases, deployment: d.deployment, systems: d.systems, signals: d.signals, emailSubject: d.subject, emailBody: d.body, owner: d.ae, engineer: d.fde });
  const ask = isP
    ? `Write a one-page proposal in plain text (no markdown symbols, use short headings in sentence case on their own lines) from TrueFan AI to ${d.company}. Sections: Their goals (from the email), Proposed video campaigns (one line each: audience, personalisation variables, languages, channel, and the closest matching TrueFan case study from the facts, only where it genuinely matches), Delivery and controls (consent, script approval, data handling, SOC 2 / ISO 27001), Pilot campaign plan (3 weeks, week by week: brief, script and consent, shoot or avatar, data hookup, QA, launch, with owners on both sides), Commercials (say pricing follows TrueFan's price book and will be confirmed; do not quote any figure), Next steps with owners. Under 450 words. Never invent facts, numbers or customers beyond the list.`
    : `Write the first reply email from ${d.ae || 'the account executive'} at TrueFan AI to ${d.from?.name || 'the sender'}. Plain text, under 150 words, warm and specific to their video use cases, cite at most one matching case study from the list, offer a 30-minute demo with a sample personalised video for their brand and two time options this week, ${s.tier === 1 ? 'mention that a solutions engineer will join' : 'keep it light'}${d.deployment !== 'Not stated' ? ', confirm TrueFan supports their delivery preference' : ''}. No pricing. Start with "Hi" and the first name. Sign off with the owner's first name and "TrueFan AI". Return only the email body.`;
  return `${PROOF}\n\nDeal:\n${brief}\n\n${ask}`;
}
export function verifyParsePrompt(people: { name: string; email?: string }[], raw: string) {
  return `From this enrichment result, return ONLY JSON {"employees":number|null,"industry":string,"hq":string,"people":[{"email":string,"name":string,"title":string,"found":boolean}]}. "found" is true only when the result clearly contains that person at this company. Use null or "" when absent.\nPeople asked about: ${JSON.stringify(people)}\nResult:\n${raw}`;
}
/** Fallback when Claude can't read the enrichment result. */
export function verifyFallback(raw: string): VerifyParsed {
  const m = raw.match(/employee[a-z_]*"?\s*:\s*"?(\d[\d,]*)/i);
  return { employees: m ? +m[1].replace(/,/g, '') : null, people: [] };
}
/** Turn a verify result into a deal patch, as the reference does. */
export function verifyPatch(d: Deal, x: VerifyParsed): Partial<Deal> {
  const patch: Partial<Deal> = { verifiedAt: new Date().toISOString() };
  if (x.employees) patch.employees = x.employees;
  if (x.industry && !d.industry) patch.industry = x.industry;
  if (x.hq && !d.hq) patch.hq = x.hq;
  patch.stakeholders = (d.stakeholders || []).map(p => { const h = (x.people || []).find(y => y.found && ((y.email && y.email === p.email) || (y.name && y.name.toLowerCase() === String(p.name).toLowerCase()))); return h ? { ...p, verified: true, title: h.title || p.title } : p; });
  return patch;
}
/** Pull the first JSON object out of a model reply. */
export function parseJson<T>(text: string): T {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('No JSON in the reply');
  return JSON.parse(text.slice(s, e + 1)) as T;
}
