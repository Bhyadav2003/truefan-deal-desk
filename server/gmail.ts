/* Optional Gmail integration (phase 2, behind GMAIL_ENABLED). Uses Google OAuth with the
   gmail.readonly and gmail.compose scopes. This module can search threads, read a thread and
   create drafts. It has no code path that sends email. Tokens stay in SQLite on the server. */
import crypto from 'node:crypto';
import { env } from './env';
import { settings } from './db';

const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.compose'];
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

interface Tokens { access_token: string; refresh_token?: string; expires_at: number }

export const gmailConfigured = () => env.gmailEnabled && !!env.googleClientId && !!env.googleClientSecret;
export const gmailConnected = () => gmailConfigured() && !!settings.get<Tokens>('gmail_tokens')?.refresh_token;

export function authUrl() {
  const state = crypto.randomBytes(16).toString('hex');
  settings.set('gmail_oauth_state', { state, at: Date.now() });
  const q = new URLSearchParams({
    client_id: env.googleClientId, redirect_uri: env.googleRedirect, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
}

export async function tokenRequest(body: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.googleClientId, client_secret: env.googleClientSecret, ...body }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `Google token request failed (${r.status})`);
  return j as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function handleCallback(code: string, state: string) {
  const saved = settings.get<{ state: string; at: number }>('gmail_oauth_state');
  settings.del('gmail_oauth_state');
  if (!saved || saved.state !== state || Date.now() - saved.at > 10 * 60_000) throw new Error('Sign-in expired or did not match. Try again.');
  const t = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: env.googleRedirect });
  const prev = settings.get<Tokens>('gmail_tokens');
  settings.set('gmail_tokens', { access_token: t.access_token, refresh_token: t.refresh_token || prev?.refresh_token, expires_at: Date.now() + (t.expires_in - 60) * 1000 });
}

export function disconnect() { settings.del('gmail_tokens'); }

async function accessToken() {
  const t = settings.get<Tokens>('gmail_tokens');
  if (!t?.refresh_token) throw Object.assign(new Error('Gmail is not connected.'), { status: 409 });
  if (t.expires_at > Date.now()) return t.access_token;
  const n = await tokenRequest({ refresh_token: t.refresh_token, grant_type: 'refresh_token' });
  settings.set('gmail_tokens', { ...t, access_token: n.access_token, expires_at: Date.now() + (n.expires_in - 60) * 1000 });
  return n.access_token;
}

async function gapi(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || `Gmail API error ${r.status}`), { status: r.status === 401 ? 409 : 502 });
  return j;
}

export const header = (m: any, name: string) => (m?.payload?.headers || []).find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
const b64 = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
export function plain(part: any): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return b64(part.body.data);
  for (const p of part.parts || []) { const t = plain(p); if (t) return t; }
  if (part.mimeType === 'text/html' && part.body?.data) return b64(part.body.data).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return '';
}

export async function searchThreads(q: string) {
  const list = await gapi('/threads?' + new URLSearchParams({ q, maxResults: '20' }));
  const ids: string[] = (list.threads || []).map((t: any) => t.id);
  return Promise.all(ids.map(async id => {
    const t = await gapi(`/threads/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);
    const m = t.messages?.[0];
    return { id, subject: header(m, 'Subject') || '(no subject)', sender: header(m, 'From'), date: header(m, 'Date'), snippet: m?.snippet || '' };
  }));
}

export async function getThread(id: string) {
  const t = await gapi(`/threads/${encodeURIComponent(id)}?format=full`);
  return {
    id,
    viewUrl: `https://mail.google.com/mail/u/0/#all/${id}`,
    messages: (t.messages || []).slice(0, 3).map((m: any) => ({
      sender: header(m, 'From'), to: header(m, 'To'), cc: header(m, 'Cc'), date: header(m, 'Date'), subject: header(m, 'Subject'),
      plaintextBody: plain(m.payload).slice(0, 6000) || m.snippet || '',
    })),
  };
}

/** Create a draft. Nothing is sent: the person reviews and sends it from Gmail. */
export async function createDraft(o: { to: string[]; cc: string[]; subject: string; body: string; threadId?: string }) {
  const clean = (s: string) => s.replace(/[\r\n]+/g, ' ');
  const subj = /[^\x20-\x7e]/.test(o.subject) ? `=?UTF-8?B?${Buffer.from(o.subject).toString('base64')}?=` : clean(o.subject);
  const mime = [
    `To: ${o.to.map(clean).join(', ')}`, ...(o.cc.length ? [`Cc: ${o.cc.map(clean).join(', ')}`] : []), `Subject: ${subj}`,
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(o.body).toString('base64'),
  ].join('\r\n');
  const raw = Buffer.from(mime).toString('base64url');
  const r = await gapi('/drafts', { method: 'POST', body: JSON.stringify({ message: { raw, ...(o.threadId ? { threadId: o.threadId } : {}) } }) });
  return { id: r.id as string, viewUrl: 'https://mail.google.com/mail/u/0/#drafts' };
}
