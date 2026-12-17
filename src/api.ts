/* Thin client for the Express API. Every request names the "Viewing as" user in X-Demo-User. */
import type { AccountState, CaptureAccount, Conversation, ConvKind, ConvLite, Deal, Extracted, FormLead, Member, Settings, Status, Task } from '../shared/types';

let who = (() => { try { return localStorage.getItem('edd-as') || 'm1'; } catch { return 'm1'; } })();
export const getWho = () => who;
export const setWho = (id: string) => { who = id; try { localStorage.setItem('edd-as', id); } catch { /* private mode */ } };

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: { 'X-Demo-User': who, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return undefined as T;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, j.error || `Request failed (${r.status})`);
  return j as T;
}

export interface ExtractResult { deal: Deal; mode: 'claude' | 'heuristic'; warning?: string; tier: number }
export interface GmailThreadSummary { id: string; subject: string; sender: string; date: string; snippet: string }
export interface GmailThread { id: string; viewUrl: string; messages: Record<string, string>[] }

export const api = {
  status: () => req<Status>('GET', '/api/status'),
  deals: () => req<Deal[]>('GET', '/api/deals'),
  createDeal: (d: Deal) => req<Deal>('POST', '/api/deals', d),
  patchDeal: (id: string, p: Partial<Deal>) => req<Deal>('PATCH', `/api/deals/${encodeURIComponent(id)}`, p),
  deleteDeal: (id: string) => req<void>('DELETE', `/api/deals/${encodeURIComponent(id)}`),
  loadSample: () => req<{ added: number; deals: Deal[] }>('POST', '/api/deals/load-sample', {}),
  removeSample: () => req<{ removed: number; deals: Deal[] }>('POST', '/api/deals/remove-sample', {}),
  accounts: () => req<AccountState[]>('GET', '/api/accounts'),
  patchAccount: (id: string, p: Partial<AccountState>) => req<AccountState>('PATCH', `/api/accounts/${encodeURIComponent(id)}`, p),
  accountDeal: (id: string, opp: string) => req<Deal>('POST', `/api/accounts/${encodeURIComponent(id)}/opportunities/${encodeURIComponent(opp)}/deal`, {}),
  tasks: () => req<Task[]>('GET', '/api/tasks'),
  createTask: (t: Task) => req<Task>('POST', '/api/tasks', t),
  patchTask: (id: string, p: Partial<Task>) => req<Task>('PATCH', `/api/tasks/${encodeURIComponent(id)}`, p),
  team: () => req<Member[]>('GET', '/api/team'),
  invite: (m: { name: string; email: string; title: string; role: string }) => req<Member>('POST', '/api/team', m),
  patchMember: (id: string, p: Partial<Pick<Member, 'role' | 'status' | 'access'>>) => req<Member>('PATCH', `/api/team/${encodeURIComponent(id)}`, p),
  settings: () => req<Settings>('GET', '/api/settings'),
  putSettings: (p: Partial<Settings>) => req<Settings>('PUT', '/api/settings', p),
  extractEmail: (e: { from: string; cc: string; subject: string; body: string }) => req<ExtractResult>('POST', '/api/ai/extract', { kind: 'email', ...e }),
  extractForm: (form: FormLead) => req<ExtractResult>('POST', '/api/ai/extract', { kind: 'form', form }),
  extractGmail: (t: GmailThread) => req<ExtractResult>('POST', '/api/ai/extract', { kind: 'gmail', threadId: t.id, threadUrl: t.viewUrl, messages: t.messages }),
  verify: (dealId: string) => req<{ deal: Deal; message: string }>('POST', '/api/verify', { dealId }),
  gmailThreads: (q: string) => req<{ threads: GmailThreadSummary[] }>('GET', '/api/gmail/threads?q=' + encodeURIComponent(q)),
  gmailThread: (id: string) => req<GmailThread>('GET', `/api/gmail/threads/${encodeURIComponent(id)}`),
  gmailDraft: (dealId: string, body: string) => req<{ id: string; viewUrl: string }>('POST', '/api/gmail/drafts', { dealId, body }),
  gmailDisconnect: () => req<{ ok: true }>('POST', '/api/gmail/disconnect', {}),

  conversations: (f: { dealId?: string; accountId?: string; kind?: ConvKind; q?: string } = {}) =>
    req<ConvLite[]>('GET', '/api/conversations?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])),
  conversation: (id: string) => req<Conversation>('GET', `/api/conversations/${encodeURIComponent(id)}`),
  logConversation: (b: { kind: 'call' | 'meeting'; dealId: string; title: string; at: string; durationMin?: number; participants?: string; recordingUrl?: string; transcript?: string; notes?: string }) =>
    req<{ conversation: Conversation; deal: Deal }>('POST', '/api/conversations', b),
  patchConversation: (id: string, p: { dealId?: string | null; title?: string; notes?: string; recordingUrl?: string }) => req<Conversation>('PATCH', `/api/conversations/${encodeURIComponent(id)}`, p),
  deleteConversation: (id: string) => req<void>('DELETE', `/api/conversations/${encodeURIComponent(id)}`),
  summarize: (id: string) => req<Conversation>('POST', `/api/conversations/${encodeURIComponent(id)}/summarize`, {}),
  captureAccounts: () => req<CaptureAccount[]>('GET', '/api/capture/accounts'),
  captureConnect: () => req<{ url: string }>('POST', '/api/capture/connect', {}),
  captureDisconnect: (memberId: string) => req<CaptureAccount[]>('POST', `/api/capture/accounts/${encodeURIComponent(memberId)}/disconnect`, {}),
  captureSync: (memberId?: string) => req<{ accounts: CaptureAccount[]; result?: { emails: number; meetings: number; error?: string } }>('POST', '/api/capture/sync', memberId ? { memberId } : {}),

  /** Stream a reply or proposal draft; onText gets the text so far. Resolves with the saved deal. */
  async streamDraft(kind: 'reply' | 'proposal', dealId: string, onText: (t: string) => void): Promise<{ text: string; deal: Deal }> {
    const r = await fetch(`/api/ai/draft-${kind}`, { method: 'POST', headers: { 'X-Demo-User': who, 'Content-Type': 'application/json' }, body: JSON.stringify({ dealId }) });
    if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); throw new ApiError(r.status, j.error || `Request failed (${r.status})`); }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '', result: { text: string; deal: Deal } | null = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = /^event: (.*)$/m.exec(chunk)?.[1] || 'message';
        const data = JSON.parse(/^data: (.*)$/m.exec(chunk)?.[1] || '{}');
        if (ev === 'text') onText(data.text);
        else if (ev === 'done') { onText(data.text); result = data; }
        else if (ev === 'error') throw new ApiError(502, data.message);
      }
    }
    if (!result) throw new ApiError(502, 'The draft stopped before it finished.');
    return result;
  },
};
export type { Extracted };
