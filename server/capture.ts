/* Conversation capture from team members' Google accounts (behind TEAM_CAPTURE_ENABLED).

   Each team member connects their own Google account once. The server then syncs, on a timer:
   - Gmail threads that include a contact or domain from a deal (internal-only and personal mail is skipped);
   - Google Calendar meetings with those contacts, plus the Meet transcript and recording link when Meet made them.
   Google deletes Meet transcript entries 30 days after a meeting, so syncing keeps a copy here.

   Scopes are read-only: gmail.readonly, calendar.events.readonly, meetings.space.readonly.
   Nothing here sends, changes or deletes anything in Google. Tokens are encrypted at rest. */
import crypto from 'node:crypto';
import { activityPatch, dealIndex, domainOf, emailsIn, matchDeal, nameOf, snippetOf } from '../shared/conversations';
import { applyPatch } from '../shared/logic';
import type { CaptureAccount, Conversation, ConvLine, ConvMessage, ConvParty, Member } from '../shared/types';
import { conversations, db, deals, settings, team } from './db';
import { env } from './env';
import { header, plain, tokenRequest } from './gmail';

const SCOPES = [
  'openid', 'email',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/meetings.space.readonly',
];
const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const MEET = 'https://meet.googleapis.com/v2';

export const captureConfigured = () => env.captureEnabled && !!env.googleClientId && !!env.googleClientSecret;

/* ---------- tokens, encrypted with AES-256-GCM ---------- */
interface Tokens { access_token: string; refresh_token: string; expires_at: number }
interface Row { member_id: string; email: string | null; tokens: string; connected_at: string; last_sync_at: string | null; last_error: string | null }

const KEY = () => crypto.scryptSync(env.tokenKey || env.googleClientSecret || 'ether-deal-desk-local', 'edd-google-tokens', 32);
function seal(t: Tokens) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(t), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}
function unseal(s: string): Tokens {
  const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', KEY(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}

const row = (id: string) => db.prepare('SELECT * FROM google_accounts WHERE member_id = ?').get(id) as Row | undefined;
const rows = () => db.prepare('SELECT * FROM google_accounts').all() as Row[];
const setRow = (id: string, f: Partial<Omit<Row, 'member_id'>>) => {
  const keys = Object.keys(f);
  if (keys.length) db.prepare(`UPDATE google_accounts SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE member_id = ?`).run(...keys.map(k => (f as Record<string, unknown>)[k]), id);
};

export function accounts(): CaptureAccount[] {
  const counts = conversations.countBy(), byId = new Map(rows().map(r => [r.member_id, r]));
  return team.all().filter(m => m.status !== 'Suspended').map(m => {
    const r = byId.get(m.id);
    return { memberId: m.id, email: r?.email || undefined, connected: !!r, connectedAt: r?.connected_at, lastSyncAt: r?.last_sync_at || undefined, lastError: r?.last_error || undefined, syncing: running.has(m.id), count: counts[m.id] || 0 };
  });
}
export const connectedCount = () => (db.prepare('SELECT COUNT(*) n FROM google_accounts').get() as { n: number }).n;

/* ---------- OAuth: each member connects their own account ---------- */
type Pending = Record<string, { memberId: string; at: number }>;
const pending = (): Pending => {
  const p = settings.get<Pending>('capture_oauth') || {};
  for (const [k, v] of Object.entries(p)) if (Date.now() - v.at > 10 * 60_000) delete p[k];
  return p;
};
export const ownsState = (state: string) => !!state && !!pending()[state];

export function authUrlFor(m: Member) {
  const state = 'cap_' + crypto.randomBytes(16).toString('hex');
  settings.set('capture_oauth', { ...pending(), [state]: { memberId: m.id, at: Date.now() } });
  const q = new URLSearchParams({
    client_id: env.googleClientId, redirect_uri: env.googleRedirect, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state, login_hint: m.email,
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
}

export async function handleCallback(code: string, state: string) {
  const p = pending(), hit = p[state];
  delete p[state]; settings.set('capture_oauth', p);
  if (!hit) throw new Error('Sign-in expired or did not match. Try again.');
  const t = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: env.googleRedirect });
  if (!t.refresh_token) throw new Error('Google did not return offline access. Remove the app at myaccount.google.com/permissions and connect again.');
  const tokens: Tokens = { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + (t.expires_in - 60) * 1000 };
  const prof = await (await fetch(GMAIL + '/profile', { headers: { Authorization: `Bearer ${t.access_token}` } })).json().catch(() => ({})) as { emailAddress?: string };
  db.prepare('INSERT INTO google_accounts (member_id, email, tokens, connected_at) VALUES (?, ?, ?, ?) ON CONFLICT(member_id) DO UPDATE SET email = excluded.email, tokens = excluded.tokens, connected_at = excluded.connected_at, last_error = NULL')
    .run(hit.memberId, prof.emailAddress || null, seal(tokens), new Date().toISOString());
  void syncAccount(hit.memberId);
  return hit.memberId;
}

/** Disconnect stops future syncs and forgets the tokens. Already recorded conversations stay unless removed. */
export async function disconnect(memberId: string) {
  const r = row(memberId);
  if (!r) return;
  try { await fetch('https://oauth2.googleapis.com/revoke?' + new URLSearchParams({ token: unseal(r.tokens).refresh_token }), { method: 'POST' }); } catch { /* best effort */ }
  db.prepare('DELETE FROM google_accounts WHERE member_id = ?').run(memberId);
}

async function accessToken(memberId: string) {
  const r = row(memberId);
  if (!r) throw new Error('Google account not connected.');
  const t = unseal(r.tokens);
  if (t.expires_at > Date.now()) return t.access_token;
  try {
    const n = await tokenRequest({ refresh_token: t.refresh_token, grant_type: 'refresh_token' });
    setRow(memberId, { tokens: seal({ ...t, access_token: n.access_token, expires_at: Date.now() + (n.expires_in - 60) * 1000 }) });
    return n.access_token;
  } catch (err) {
    throw new Error(/invalid_grant|revoked|expired/i.test(String((err as Error).message)) ? 'Google access was revoked or expired. Reconnect this account.' : (err as Error).message);
  }
}

class GoogleError extends Error { constructor(public status: number, message: string) { super(message); } }
async function gget(memberId: string, url: string) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${await accessToken(memberId)}` } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new GoogleError(r.status, j?.error?.message || `Google API error ${r.status}`);
  return j;
}

/* ---------- sync ---------- */
const running = new Set<string>();
const hash = (s: string) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
const iso = (v: string | number | undefined) => { const d = new Date(typeof v === 'string' && /^\d+$/.test(v) ? +v : (v as string)); return isNaN(+d) ? new Date().toISOString() : d.toISOString(); };

function internalDomains() {
  return new Set([...team.all().map(m => domainOf(m.email)), ...rows().map(r => domainOf(r.email || ''))].filter(Boolean));
}

/** Drop quoted history ("On … wrote:" and "> " lines) so each message shows only what was new. */
function stripQuoted(s: string) {
  const cut = s.search(/\n\s*(On .{5,200}wrote:|-{2,}\s*Original Message\s*-{2,}|From: .+\nSent: )/i);
  return (cut > 0 ? s.slice(0, cut) : s).split('\n').filter(l => !/^\s*>/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Save a captured conversation: merge with the same thread or meeting seen in another team mailbox, keep any summary and manual link. */
function upsert(c: Conversation) {
  const old = conversations.get(c.id);
  let next = c;
  if (old) {
    const also = new Set([...(old.alsoIn || []), ...(old.accountId !== c.accountId ? [c.accountId] : [])]);
    also.delete(old.accountId);
    const richer = (c.messages?.length || 0) + (c.transcript?.length || 0) >= (old.messages?.length || 0) + (old.transcript?.length || 0);
    next = { ...(richer ? c : old), accountId: old.accountId, alsoIn: [...also], dealId: old.dealId ?? c.dealId, summary: old.summary, recording: c.recording || old.recording };
  }
  next.snippet = snippetOf(next);
  conversations.put(next);
  if (next.dealId) {
    const d = deals.get(next.dealId), p = d && activityPatch(d, next);
    if (d && p) deals.put(applyPatch(d, p));
  }
  return !old;
}

async function syncGmail(memberId: string, since: number, internal: Set<string>) {
  const idx = dealIndex(deals.all());
  const ids: string[] = [];
  let pageToken = '';
  for (let page = 0; page < 5; page++) {
    const q = new URLSearchParams({ q: `after:${Math.floor(since / 1000)} -in:chats -in:spam -in:trash`, maxResults: '100', ...(pageToken ? { pageToken } : {}) });
    const j = await gget(memberId, `${GMAIL}/threads?${q}`);
    ids.push(...(j.threads || []).map((t: { id: string }) => t.id));
    if (!(pageToken = j.nextPageToken)) break;
  }
  let added = 0;
  for (const tid of ids) {
    const meta = await gget(memberId, `${GMAIL}/threads/${tid}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Message-ID`);
    const ms: any[] = meta.messages || [];
    const addrs = ms.flatMap(m => ['From', 'To', 'Cc'].flatMap(h => emailsIn(header(m, h))));
    const dealId = matchDeal(addrs, idx, internal);
    if (!dealId) continue; // not about a deal: never stored
    const full = await gget(memberId, `${GMAIL}/threads/${tid}?format=full`);
    const fm: any[] = (full.messages || []).slice(-50);
    if (!fm.length) continue;
    const messages: ConvMessage[] = fm.map(m => {
      const from = header(m, 'From');
      return { at: iso(m.internalDate), from, to: header(m, 'To'), cc: header(m, 'Cc'), body: stripQuoted(plain(m.payload) || m.snippet || '').slice(0, 8000), dir: internal.has(domainOf(emailsIn(from)[0])) ? 'out' : 'in' };
    });
    const people = new Map<string, ConvParty>();
    for (const m of fm) for (const h of ['From', 'To', 'Cc']) for (const part of header(m, h).split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)) {
      const e = emailsIn(part)[0];
      if (e && !people.has(e)) people.set(e, { name: nameOf(part).replace(e, '').trim() || undefined, email: e, internal: internal.has(domainOf(e)) });
    }
    // The first message's Message-ID is the same in every mailbox, so one thread is stored once for the team.
    const key = header(fm[0], 'Message-ID') || header(ms[0], 'Message-ID') || `${memberId}:${tid}`;
    if (upsert({
      id: 'gm_' + hash(key), kind: 'email', accountId: memberId, dealId, title: header(fm[0], 'Subject') || '(no subject)', participants: [...people.values()],
      startedAt: messages[0].at, lastAt: messages[messages.length - 1].at, source: 'gmail', url: `https://mail.google.com/mail/u/0/#all/${tid}`, messages,
    })) added++;
  }
  return added;
}

async function meetArtifacts(memberId: string, code: string, start: number, end: number, internalNames: Set<string>) {
  const f = `space.meeting_code = "${code.replace(/[^\w-]/g, '')}"`;
  const recs = await gget(memberId, `${MEET}/conferenceRecords?${new URLSearchParams({ filter: f, pageSize: '25' })}`);
  const rec = (recs.conferenceRecords || []).find((r: any) => +new Date(r.startTime) >= start - 36e5 && +new Date(r.startTime) <= end + 36e5);
  if (!rec) return { note: 'No Meet record for this meeting: it may not have used Meet, or this account was not in it.' };
  const names = new Map<string, string>();
  let pt = '';
  for (let i = 0; i < 5; i++) {
    const p = await gget(memberId, `${MEET}/${rec.name}/participants?${new URLSearchParams({ pageSize: '100', ...(pt ? { pageToken: pt } : {}) })}`);
    for (const x of p.participants || []) names.set(x.name, x.signedinUser?.displayName || x.anonymousUser?.displayName || x.phoneUser?.displayName || 'Participant');
    if (!(pt = p.nextPageToken)) break;
  }
  const transcript: ConvLine[] = [];
  const ts = await gget(memberId, `${MEET}/${rec.name}/transcripts`);
  const tr = (ts.transcripts || []).find((t: any) => t.state === 'FILE_GENERATED') || (ts.transcripts || [])[0];
  if (tr) {
    pt = '';
    for (let i = 0; i < 40; i++) {
      const e = await gget(memberId, `${MEET}/${tr.name}/entries?${new URLSearchParams({ pageSize: '100', ...(pt ? { pageToken: pt } : {}) })}`);
      for (const x of e.transcriptEntries || []) {
        const speaker = names.get(x.participant) || 'Participant';
        transcript.push({ at: x.startTime, speaker, text: String(x.text || ''), internal: internalNames.has(speaker.toLowerCase()) });
      }
      if (!(pt = e.nextPageToken)) break;
    }
  }
  const rs = await gget(memberId, `${MEET}/${rec.name}/recordings`);
  const r0 = (rs.recordings || []).find((r: any) => r.driveDestination?.exportUri);
  return {
    transcript,
    recording: r0 ? { url: r0.driveDestination.exportUri as string, label: 'Meet recording in Google Drive' } : undefined,
    note: transcript.length ? undefined : tr ? 'Transcript is still being generated. It will be picked up on the next sync.' : 'Transcription was not turned on for this meeting.',
  };
}

async function syncMeetings(memberId: string, since: number, internal: Set<string>) {
  const idx = dealIndex(deals.all());
  const internalNames = new Set(team.all().map(m => m.name.toLowerCase()));
  const q = new URLSearchParams({ timeMin: new Date(since).toISOString(), timeMax: new Date().toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
  const j = await gget(memberId, `${CAL}?${q}`);
  let added = 0;
  for (const ev of j.items || []) {
    if (ev.status === 'cancelled' || !ev.start?.dateTime || !ev.end?.dateTime) continue;
    const start = +new Date(ev.start.dateTime), end = +new Date(ev.end.dateTime);
    if (end > Date.now()) continue; // only meetings that have happened
    const attendees: any[] = ev.attendees || [];
    const dealId = matchDeal([...attendees.map(a => String(a.email || '')), String(ev.organizer?.email || '')], idx, internal);
    if (!dealId) continue;
    const id = 'mt_' + hash(`${ev.iCalUID || ev.id}|${ev.start.dateTime}`);
    const old = conversations.get(id);
    let art: Awaited<ReturnType<typeof meetArtifacts>> | undefined;
    const code = ev.conferenceData?.conferenceSolution?.key?.type === 'hangoutsMeet' ? String(ev.conferenceData.conferenceId || '') : '';
    if (code && !old?.transcript?.length) {
      try { art = await meetArtifacts(memberId, code, start, end, internalNames); }
      catch (err) { art = { note: err instanceof GoogleError && err.status === 403 ? 'This account cannot read the Meet transcript. The organiser\'s account can.' : 'Could not read the Meet transcript: ' + (err as Error).message }; }
    }
    if (upsert({
      id, kind: 'meeting', accountId: memberId, dealId, title: ev.summary || 'Meeting', source: 'meet', url: ev.htmlLink,
      participants: attendees.map(a => ({ name: a.displayName, email: String(a.email || '').toLowerCase(), internal: internal.has(domainOf(a.email)) })),
      startedAt: new Date(start).toISOString(), lastAt: new Date(end).toISOString(), durationMin: Math.round((end - start) / 6e4),
      transcript: art?.transcript?.length ? art.transcript : old?.transcript, recording: art?.recording,
      transcriptNote: art?.transcript?.length ? undefined : art?.note || old?.transcriptNote || (code ? undefined : 'Not a Google Meet meeting, so there is no transcript.'),
    })) added++;
  }
  return added;
}

export async function syncAccount(memberId: string): Promise<{ emails: number; meetings: number; error?: string }> {
  const r = row(memberId);
  if (!r) return { emails: 0, meetings: 0, error: 'Not connected' };
  if (running.has(memberId)) return { emails: 0, meetings: 0, error: 'Already syncing' };
  running.add(memberId);
  const startedAt = new Date().toISOString();
  // Overlap the last sync by two days so late replies and late transcripts are picked up.
  const since = r.last_sync_at ? +new Date(r.last_sync_at) - 2 * 864e5 : Date.now() - env.captureDays * 864e5;
  const internal = internalDomains();
  const res = { emails: 0, meetings: 0 } as { emails: number; meetings: number; error?: string };
  const errs: string[] = [];
  try { res.emails = await syncGmail(memberId, since, internal); } catch (err) { errs.push('Gmail: ' + (err as Error).message); }
  try { res.meetings = await syncMeetings(memberId, since, internal); } catch (err) { errs.push('Calendar/Meet: ' + (err as Error).message); }
  running.delete(memberId);
  if (row(memberId)) setRow(memberId, { last_sync_at: errs.length === 2 ? r.last_sync_at : startedAt, last_error: errs.join(' · ') || null });
  if (errs.length) res.error = errs.join(' · ');
  return res;
}

export async function syncAll() {
  for (const r of rows()) {
    const res = await syncAccount(r.member_id);
    if (res.error && res.error !== 'Already syncing') console.warn(`Capture sync for ${r.member_id}: ${res.error}`);
  }
}

let timer: ReturnType<typeof setInterval> | undefined;
export function startCapture() {
  if (!captureConfigured() || timer) return;
  timer = setInterval(() => { void syncAll(); }, env.captureIntervalMin * 60_000);
  setTimeout(() => { void syncAll(); }, 5_000);
}
