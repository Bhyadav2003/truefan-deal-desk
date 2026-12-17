/* Conversations: matching captured email threads, meetings and calls to deals, keeping each deal's
   activity in step, parsing pasted call transcripts and the Claude summary prompt.
   Used by the server (capture and routes) and the browser (lists and the deal panel). */
import { CLOSED } from './logic';
import type { ConvLine, ConvLite, Conversation, Deal } from './types';

/** Personal mail providers: a contact at one of these only matches by exact email, never by domain. */
const FREE = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'rediffmail.com', 'aol.com', 'zoho.com']);

export const emailsIn = (s?: string) => (String(s || '').match(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g) || []).map(e => e.toLowerCase());
export const domainOf = (e?: string) => String(e || '').split('@')[1]?.toLowerCase().replace(/\.$/, '') || '';
export const nameOf = (s?: string) => String(s || '').replace(/<[^>]*>/g, '').replace(/["']/g, '').trim();

export interface DealIndex { byEmail: Map<string, string>; byDomain: Map<string, string> }

/** Look-up of deal contacts and company domains. Open deals win over closed ones, then the newest. */
export function dealIndex(deals: Deal[]): DealIndex {
  const byEmail = new Map<string, string>(), byDomain = new Map<string, string>();
  const ranked = [...deals].sort((a, b) => (+CLOSED.includes(a.stage) - +CLOSED.includes(b.stage)) || (+new Date(b.receivedAt) - +new Date(a.receivedAt)));
  for (const d of ranked) {
    const people = [d.from, ...(d.stakeholders || [])];
    for (const p of people) { const e = p?.email?.toLowerCase(); if (e && !byEmail.has(e)) byEmail.set(e, d.id); }
    const doms = [d.domain, ...people.map(p => domainOf(p?.email))].map(x => String(x || '').toLowerCase()).filter(x => x && !FREE.has(x));
    for (const dom of doms) if (!byDomain.has(dom)) byDomain.set(dom, d.id);
  }
  return { byEmail, byDomain };
}

/** The deal a set of participant addresses belongs to, ignoring the team's own domains. */
export function matchDeal(emails: string[], idx: DealIndex, internal: Set<string>): string | null {
  const ext = emails.map(e => e.toLowerCase()).filter(e => !internal.has(domainOf(e)));
  for (const e of ext) { const id = idx.byEmail.get(e); if (id) return id; }
  for (const e of ext) { const id = idx.byDomain.get(domainOf(e)); if (id) return id; }
  return null;
}

/** The changes a recorded conversation implies for its deal: last touch, first reply, engagement. */
export function activityPatch(d: Deal, c: Conversation, nowMs = Date.now()): Partial<Deal> | null {
  const p: Partial<Deal> = {};
  const last = c.lastAt && +new Date(c.lastAt) <= nowMs ? c.lastAt : undefined;
  if (last && (!d.lastTouchAt || +new Date(last) > +new Date(d.lastTouchAt))) p.lastTouchAt = last;
  const eng = { ...(d.engagement || {}) };
  if (c.kind === 'email') {
    const msgs = (c.messages || []).filter(m => +new Date(m.at) >= +new Date(d.receivedAt) - 60_000);
    const firstOut = msgs.find(m => m.dir === 'out');
    if (firstOut && !d.firstReplyAt) p.firstReplyAt = firstOut.at;
    if (firstOut && msgs.some(m => m.dir === 'in' && +new Date(m.at) > +new Date(firstOut.at))) eng.replied = true;
  } else if (last) eng.meeting = true;
  if (eng.replied !== d.engagement?.replied || eng.meeting !== d.engagement?.meeting) p.engagement = eng;
  return Object.keys(p).length ? p : null;
}

/** Turn a pasted transcript into speaker lines. Understands "Name: text", "[00:12] Name: text" and "00:12 Name - text". */
export function parseTranscript(text: string, startedAt?: string): ConvLine[] {
  const out: ConvLine[] = [];
  const t0 = startedAt ? +new Date(startedAt) : NaN;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]?\s+(.{1,60}?)\s*[:\-–]\s+(.+)$/.exec(line) || /^()()()([^:]{1,60}):\s+(.+)$/.exec(line);
    if (m) {
      const secs = m[3] ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : NaN;
      out.push({ speaker: m[4].trim(), text: m[5].trim(), ...(!isNaN(t0) && !isNaN(secs) ? { at: new Date(t0 + secs * 1000).toISOString() } : {}) });
    } else if (out.length) out[out.length - 1].text += ' ' + line;
    else out.push({ speaker: 'Unknown', text: line });
  }
  return out;
}

export function snippetOf(c: Conversation) {
  const s = c.kind === 'email' ? c.messages?.[c.messages.length - 1]?.body : c.transcript?.slice(0, 3).map(l => `${l.speaker}: ${l.text}`).join(' ') || c.notes;
  return String(s || c.transcriptNote || '').replace(/\s+/g, ' ').trim().slice(0, 180);
}
export function lite(c: Conversation): ConvLite {
  const { messages, transcript, ...rest } = c;
  return { ...rest, snippet: c.snippet || snippetOf(c), count: c.kind === 'email' ? (messages || []).length : (transcript || []).length };
}

export const KIND_LABEL: Record<string, string> = { email: 'Email thread', meeting: 'Meeting', call: 'Call' };

/** Prompt for a Claude summary of one conversation, in the context of its deal. Returns JSON. */
export function summaryPrompt(c: Conversation, d?: Deal) {
  const body = c.kind === 'email'
    ? (c.messages || []).map(m => `--- ${m.at} · ${m.dir === 'out' ? 'from our team' : 'from customer'} · ${m.from}\n${m.body}`).join('\n\n')
    : [(c.transcript || []).map(l => `${l.speaker}${l.internal ? ' (our team)' : ''}: ${l.text}`).join('\n'), c.notes ? 'Notes: ' + c.notes : ''].filter(Boolean).join('\n\n');
  const ctx = d ? JSON.stringify({ company: d.company, stage: d.stage, useCases: d.useCases, nextStep: d.nextStep, owner: d.ae, solutionsEngineer: d.fde }) : 'Not linked to a deal';
  return `You review sales conversations for an enterprise AI platform's deal desk. Summarise this ${c.kind === 'email' ? 'email thread' : c.kind} for the account team.

Deal: ${ctx}
Title: ${c.title}
Participants: ${c.participants.map(p => `${p.name || ''} <${p.email || ''}>${p.internal ? ' (our team)' : ''}`).join(', ')}

${body.slice(0, 60000)}

Reply with JSON only, no prose: {"summary": "3-5 plain sentences: what was discussed, what the customer wants, what was agreed", "nextSteps": ["who does what, by when if stated"], "risks": ["objections, blockers, competitor mentions, security or budget concerns"], "sentiment": "positive|neutral|negative|mixed"}. Use only what is in the conversation. Do not invent dates, prices or commitments. Empty arrays are fine.`;
}
