import { env } from './env';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  applyPatch, BAND_EMP, draftPrompt, emailExtractPrompt, formExtractPrompt, gmailExtractPrompt, heuristic, parseJson,
  route, score, toDeal, uid, verifyFallback, verifyParsePrompt, verifyPatch,
} from '../shared/logic';
import { ACC_MAP, oppDeal, oppsFor } from '../shared/accounts';
import type { Deal, Extracted, Member, VerifyParsed } from '../shared/types';
import { accountState, assumptions, conversations, deals, ensureSeeded, loadDemo, removeDemo, settings, tasks, team, DB_PATH } from './db';
import { canPatchDeal, currentMember, DEAL_READERS, has, HttpError, requireAccess } from './access';
import { aiReady, AiError, complete, streamText } from './ai';
import { enrich, firecrawlReady } from './firecrawl';
import * as gmail from './gmail';
import * as capture from './capture';
import { activityPatch, lite, parseTranscript, summaryPrompt } from '../shared/conversations';
import type { Conversation, ConvSummary } from '../shared/types';
import * as S from './schemas';

const seeded = ensureSeeded();
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const body = <T extends z.ZodType>(schema: T, req: Request): z.infer<T> => {
  const r = schema.safeParse(req.body ?? {});
  if (!r.success) throw new HttpError(400, 'Invalid request: ' + r.error.issues.slice(0, 4).map(i => `${i.path.join('.') || 'body'} ${i.message}`).join('; '));
  return r.data;
};
const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
const opt80 = () => z.string().max(80).optional();

/* status */
app.get('/api/status', (_req, res) => {
  res.json({ db: true, ai: aiReady(), model: env.model, firecrawl: firecrawlReady(), gmail: { enabled: env.gmailEnabled, configured: gmail.gmailConfigured(), connected: gmail.gmailConnected() },
    capture: { enabled: env.captureEnabled, configured: capture.captureConfigured(), connected: capture.connectedCount(), intervalMin: env.captureIntervalMin } });
});

/* deals */
app.get('/api/deals', requireAccess(DEAL_READERS, 'view'), (_req, res) => { res.json(deals.all()); });
app.get('/api/deals/:id', requireAccess(DEAL_READERS, 'view'), (req, res) => { res.json(deals.get(String(req.params.id)) ?? fail(404, 'Deal not found')); });
app.post('/api/deals', requireAccess('inbound', 'edit'), (req, res) => {
  const d = body(S.DealCreate, req) as Deal;
  if (deals.get(d.id)) fail(409, 'A deal with this id already exists');
  res.status(201).json(deals.put({ ...d, updatedAt: new Date().toISOString() }));
});
/* fictional demo pipeline (off by default) */
app.post('/api/deals/load-sample', requireAccess('setup', 'edit'), (_req, res) => {
  const added = loadDemo();
  res.json({ added, deals: deals.all() });
});
app.post('/api/deals/remove-sample', requireAccess('setup', 'edit'), (_req, res) => {
  const removed = removeDemo();
  res.json({ removed, deals: deals.all() });
});

/* accounts and health: the accounts are static and sourced (shared/accounts.ts); the team's notes live here */
app.get('/api/accounts', requireAccess('accounts', 'view'), (_req, res) => { res.json(accountState.all()); });
app.patch('/api/accounts/:id', requireAccess('accounts', 'edit'), (req, res) => {
  const id = String(req.params.id);
  if (!ACC_MAP.has(id)) fail(404, 'Account not found');
  const p = body(S.AccountPatch, req);
  res.json(accountState.put({ ...(accountState.get(id) || { id }), ...p, id }));
});
app.post('/api/accounts/:id/opportunities/:opp/deal', requireAccess('accounts', 'edit'), (req, res) => {
  const a = ACC_MAP.get(String(req.params.id)) ?? fail(404, 'Account not found');
  const st = accountState.get(a.id);
  const o = oppsFor(a, st).find(x => x.id === String(req.params.opp)) ?? fail(404, 'Opportunity not found');
  const open = deals.all().find(d => d.accountId === a.id && d.oppId === o.id && !['Won', 'Lost', 'Nurture'].includes(d.stage));
  if (open) fail(409, `Already in the pipeline as ${open.code || open.id}`);
  const owner = st?.owner || '';
  const d = oppDeal(a, o, assumptions(), owner, uid(), 'TF-' + String(Math.floor(Math.random() * 9000) + 1000));
  res.status(201).json(deals.put(d));
});
app.patch('/api/deals/:id', (req, res) => {
  const d = deals.get(String(req.params.id)) ?? fail(404, 'Deal not found');
  if (!currentMember(req)) fail(401, 'Unknown user. Send X-Demo-User with a team member id.');
  const patch = body(S.DealPatch, req) as Partial<Deal>;
  if (!canPatchDeal(req, Object.keys(patch))) fail(403, 'Your role can read this deal but not change these fields.');
  res.json(deals.put(applyPatch(d, patch)));
});
app.delete('/api/deals/:id', requireAccess('deals', 'edit'), (req, res) => {
  if (!deals.del(String(req.params.id))) fail(404, 'Deal not found');
  res.status(204).end();
});

/* tasks */
app.get('/api/tasks', requireAccess('tasks', 'view'), (_req, res) => { res.json(tasks.all()); });
app.post('/api/tasks', requireAccess('tasks', 'edit'), (req, res) => {
  const t = body(S.TaskCreate, req);
  if (tasks.get(t.id)) fail(409, 'A task with this id already exists');
  res.status(201).json(tasks.put({ ...t, createdAt: t.createdAt || new Date().toISOString() }));
});
app.patch('/api/tasks/:id', requireAccess('tasks', 'edit'), (req, res) => {
  const t = tasks.get(String(req.params.id)) ?? fail(404, 'Task not found');
  res.json(tasks.put({ ...t, ...body(S.TaskPatch, req) }));
});
app.delete('/api/tasks/:id', requireAccess('tasks', 'edit'), (req, res) => {
  if (!tasks.del(String(req.params.id))) fail(404, 'Task not found');
  res.status(204).end();
});

/* team: the list is readable without a login so the "Viewing as" switcher can be filled. */
app.get('/api/team', (_req, res) => { res.json(team.all()); });
app.post('/api/team', requireAccess('team', 'edit'), (req, res) => {
  const b = body(S.MemberCreate, req);
  if (team.all().some(m => m.email.toLowerCase() === b.email.toLowerCase())) fail(409, 'Someone with this email is already on the team');
  res.status(201).json(team.put({ id: uid('m'), name: b.name, email: b.email, title: b.title || '', role: b.role, status: 'Invited' }));
});
app.patch('/api/team/:id', requireAccess('team', 'edit'), (req, res) => {
  const m = team.get(String(req.params.id)) ?? fail(404, 'Member not found');
  const p = body(S.MemberPatch, req);
  const next: Member = { ...m };
  if (p.role && p.role !== m.role) { next.role = p.role; delete next.access; }
  if (p.status) next.status = p.status;
  if (p.access) { if (next.role === 'Admin') fail(400, 'Admins always have full access'); next.access = { ...(next.access || {}), ...p.access }; }
  const me = currentMember(req)!;
  if (me.id === m.id && (next.status === 'Suspended' || next.role !== 'Admin') && me.role === 'Admin' && team.all().filter(x => x.role === 'Admin' && x.status !== 'Suspended').length < 2) {
    fail(400, 'You are the only active admin. Make someone else an admin first.');
  }
  res.json(team.put(next));
});

/* settings */
app.get('/api/settings', (_req, res) => { res.json(assumptions()); });
app.put('/api/settings', requireAccess('setup', 'edit'), (req, res) => {
  const p = body(S.SettingsPut, req);
  const cur = assumptions();
  const next = { ...cur, ...p, prob: { ...cur.prob, ...(p.prob || {}) } };
  settings.set('assumptions', next);
  res.json(next);
});

/* AI: extraction */
async function extract(prompt: string, fallback: () => Extracted): Promise<{ x: Extracted; mode: 'claude' | 'heuristic'; warning?: string }> {
  if (!aiReady()) return { x: fallback(), mode: 'heuristic' };
  try { return { x: parseJson<Extracted>(await complete(prompt)), mode: 'claude' }; }
  catch (err) { return { x: fallback(), mode: 'heuristic', warning: (err instanceof Error ? err.message : 'Claude could not read it') + ' Using simple parsing instead.' }; }
}
/** Email, form or Gmail text in; a scored, routed deal record out (not saved yet). */
app.post('/api/ai/extract', requireAccess('inbound', 'edit'), async (req, res) => {
  const b = body(S.ExtractReq, req);
  const all = deals.all(), members = team.all();
  let deal: Deal, r: Awaited<ReturnType<typeof extract>>;
  if (b.kind === 'email') {
    if (!b.body.trim() && !b.from.trim()) fail(400, 'Paste at least the sender and the email body.');
    r = await extract(emailExtractPrompt(b.from, b.cc, b.subject, b.body), () => heuristic(b.from, b.cc, b.subject, b.body));
    deal = toDeal(r.x, { body: b.body, subject: b.subject || r.x.subject || '' });
  } else if (b.kind === 'form') {
    const F = b.form;
    if (F.message && aiReady()) r = await extract(formExtractPrompt(F), () => heuristic(`${F.name} <${F.email}>${F.title ? ', ' + F.title : ''}`, '', 'Talk to our team form', F.message || ''));
    else r = { x: heuristic(`${F.name} <${F.email}>${F.title ? ', ' + F.title : ''}`, '', 'Talk to our team form', F.message || ''), mode: 'heuristic' };
    r.x.company = F.company; r.x.from = { name: F.name, title: F.title, email: F.email };
    if (!r.x.employees) r.x.employees = BAND_EMP[F.size];
    deal = toDeal(r.x, { body: F.message || '', subject: 'Talk to our team: ' + F.company, channel: 'Website form', form: { ...F, title: F.title || '', phone: F.phone || '', message: F.message || '' } });
  } else {
    const m = (b.messages[0] || {}) as Record<string, string>;
    const raw = JSON.stringify(b.messages.slice(0, 3));
    r = await extract(gmailExtractPrompt(raw), () => heuristic(String(m.sender || ''), String(m.cc || ''), String(m.subject || ''), String(m.plaintextBody || '')));
    const rec = m.date ? new Date(m.date) : null;
    deal = toDeal(r.x, { body: String(m.plaintextBody || ''), subject: String(m.subject || r.x.subject || ''), threadId: b.threadId, threadUrl: b.threadUrl || '', receivedAt: rec && !isNaN(+rec) ? rec.toISOString() : new Date().toISOString() });
  }
  route(deal, all, members);
  res.json({ deal, mode: r.mode, warning: r.warning, tier: score(deal).tier });
});

/* AI: streamed drafts (server-sent events). The finished draft is saved on the deal. */
function draftRoute(kind: 'reply' | 'proposal') {
  return async (req: Request, res: Response) => {
    const { dealId } = body(S.DealRef, req);
    const d = deals.get(dealId) ?? fail(404, 'Deal not found');
    if (!aiReady()) fail(503, 'Claude is not configured. Set ANTHROPIC_API_KEY.');
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const ac = new AbortController();
    res.on('close', () => { if (!res.writableEnded) ac.abort(); });
    let last = 0;
    try {
      const text = await streamText(draftPrompt(d, kind), full => {
        if (full.length < last) last = 0; // a fallback model restarted the text
        if (full.length - last > 0) { send('text', { text: full }); last = full.length; }
      }, ac.signal);
      const saved = deals.put(applyPatch(deals.get(dealId) || d, { [kind === 'proposal' ? 'draftProposal' : 'draftReply']: text }));
      send('done', { text, deal: saved });
    } catch (err) {
      if (!ac.signal.aborted) send('error', { message: err instanceof Error ? err.message : 'Claude could not finish' });
    }
    res.end();
  };
}
app.post('/api/ai/draft-reply', requireAccess('deals', 'edit'), draftRoute('reply'));
app.post('/api/ai/draft-proposal', requireAccess('deals', 'edit'), draftRoute('proposal'));

/* AI: Firecrawl result -> {employees, industry, hq, people[]} */
async function verifyParse(people: { name: string; email?: string }[], raw: string): Promise<VerifyParsed> {
  if (aiReady()) {
    try {
      const x = parseJson<VerifyParsed>(await complete(verifyParsePrompt(people, raw), 4000));
      return { employees: typeof x.employees === 'number' ? x.employees : null, industry: x.industry || '', hq: x.hq || '', people: Array.isArray(x.people) ? x.people : [] };
    } catch { /* fall through */ }
  }
  return verifyFallback(raw);
}
app.post('/api/ai/verify-parse', requireAccess('deals', 'edit'), async (req, res) => {
  const b = body(S.VerifyParseReq, req);
  res.json(await verifyParse(b.people, b.raw));
});

/* Firecrawl verification of a deal's company and people. Uses Firecrawl credits. */
app.post('/api/verify', requireAccess('deals', 'edit'), async (req, res) => {
  const { dealId } = body(S.DealRef, req);
  const d = deals.get(dealId) ?? fail(404, 'Deal not found');
  const { raw } = await enrich(d);
  const x = await verifyParse((d.stakeholders || []).map(p => ({ name: p.name, email: p.email })), raw);
  const patch = verifyPatch(d, x);
  const saved = deals.put(applyPatch(d, patch));
  const vc = (patch.stakeholders || []).filter(p => p.verified).length;
  res.json({ deal: saved, message: `Firecrawl ${x.employees ? 'found ' + x.employees.toLocaleString('en-IN') + ' employees' : 'found no headcount'}; ${vc} of ${(patch.stakeholders || []).length} people verified.` });
});

/* Gmail (phase 2, behind GMAIL_ENABLED). Drafts only: nothing here sends email. */
const gmailOn = (_req: Request, _res: Response, next: NextFunction) => {
  if (!env.gmailEnabled) fail(404, 'Gmail is turned off. Set GMAIL_ENABLED=true.');
  if (!gmail.gmailConfigured()) fail(503, 'Gmail needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.');
  next();
};
app.get('/api/gmail/auth', gmailOn, (_req, res) => { res.redirect(gmail.authUrl()); });
/* One redirect URI serves both the desk Gmail sign-in and team members' capture sign-in (told apart by state). */
const callbackOn = (req: Request, res: Response, next: NextFunction) => (capture.captureConfigured() && capture.ownsState(String(req.query.state || '')) ? next() : gmailOn(req, res, next));
app.get('/api/gmail/callback', callbackOn, async (req, res) => {
  const back = env.production ? '/' : env.appUrl;
  if (req.query.error && !capture.ownsState(String(req.query.state || ''))) return res.redirect(`${back}#inbound`);
  const state = String(req.query.state || '');
  if (capture.ownsState(state)) {
    if (req.query.error) return res.redirect(`${back}#conversations`);
    try { await capture.handleCallback(String(req.query.code || ''), state); return res.redirect(`${back}#conversations`); }
    catch (err) { return res.status(400).send(`Google sign-in failed: ${err instanceof Error ? err.message : ''}`.replace(/[<>&]/g, '')); }
  }
  try { await gmail.handleCallback(String(req.query.code || ''), state); res.redirect(`${back}#inbound`); }
  catch (err) { res.status(400).send(`Gmail sign-in failed: ${err instanceof Error ? err.message : ''}`.replace(/[<>&]/g, '')); }
});
app.post('/api/gmail/disconnect', gmailOn, requireAccess('inbound', 'edit'), (_req, res) => { gmail.disconnect(); res.json({ ok: true }); });
app.get('/api/gmail/threads', gmailOn, requireAccess('inbound', 'edit'), async (req, res) => {
  const q = z.string().max(500).parse(String(req.query.q ?? ''));
  res.json({ threads: await gmail.searchThreads(q) });
});
app.get('/api/gmail/threads/:id', gmailOn, requireAccess('inbound', 'edit'), async (req, res) => {
  res.json(await gmail.getThread(z.string().max(200).regex(/^[\w-]+$/).parse(req.params.id)));
});
app.post('/api/gmail/drafts', gmailOn, requireAccess('deals', 'edit'), async (req, res) => {
  const { dealId, body: text } = body(S.DraftReq, req);
  const d = deals.get(dealId) ?? fail(404, 'Deal not found');
  if (!text.trim()) fail(400, 'Draft a reply first.');
  const ok = (x?: string) => /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(x || '');
  const to = [d.from?.email].filter(ok) as string[];
  if (!to.length) fail(400, 'This deal has no sender email.');
  const cc = (d.stakeholders || []).map(p => p.email).filter((x): x is string => ok(x) && !to.includes(x!));
  const subject = /^re:/i.test(d.subject || '') ? d.subject! : 'Re: ' + (d.subject || d.company);
  res.json(await gmail.createDraft({ to, cc, subject, body: text, threadId: d.threadId }));
});


/* Conversations: email threads, meetings and calls recorded from team members' Google accounts
   or logged by hand. Reading needs "conversations" view; changing needs edit (or deals edit to log a call). */
app.get('/api/conversations', requireAccess('conversations', 'view'), (req, res) => {
  const r = z.object({ dealId: opt80(), accountId: opt80(), kind: z.enum(['email', 'meeting', 'call']).optional(), q: z.string().max(200).optional() }).safeParse(req.query);
  if (!r.success) fail(400, 'Invalid filter: ' + r.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; '));
  const { q, ...f } = r.data!;
  let list = conversations.all(f);
  // Full-text search across titles, participants, message bodies, transcripts, notes and summaries.
  const words = (q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) {
    const company = new Map(deals.all().map(d => [d.id, d.company]));
    list = list.filter(c => {
      const hay = [c.title, c.notes, c.summary?.summary, ...(c.summary?.nextSteps || []), ...(c.summary?.risks || []), company.get(c.dealId || ''),
        ...c.participants.map(p => `${p.name || ''} ${p.email || ''}`), ...(c.messages || []).map(m => `${m.from} ${m.body}`), ...(c.transcript || []).map(l => `${l.speaker} ${l.text}`)].join(' ').toLowerCase();
      return words.every(w => hay.includes(w));
    });
  }
  res.json(list.map(lite));
});
app.get('/api/conversations/:id', requireAccess('conversations', 'view'), (req, res) => {
  res.json(conversations.get(String(req.params.id)) ?? fail(404, 'Conversation not found'));
});
app.post('/api/conversations', requireAccess(['conversations', 'deals'], 'edit'), (req, res) => {
  const b = body(S.ConvCreate, req);
  const d = deals.get(b.dealId) ?? fail(404, 'Deal not found');
  const me = currentMember(req)!;
  const start = new Date(b.at);
  if (isNaN(+start)) fail(400, 'Invalid date and time');
  const internalDom = new Set(team.all().map(m => m.email.split('@')[1]?.toLowerCase()));
  const names = new Set(team.all().map(m => m.name.toLowerCase()));
  const transcript = parseTranscript(b.transcript || '', start.toISOString()).map(l => ({ ...l, internal: names.has(l.speaker.toLowerCase()) }));
  const participants = [{ name: me.name, email: me.email, internal: true }, ...(b.participants || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(x => {
    const e = (x.match(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/) || [])[0]?.toLowerCase();
    return { name: x.replace(/<[^>]*>|[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g, '').trim() || undefined, email: e, internal: !!e && internalDom.has(e.split('@')[1]) };
  })];
  const c: Conversation = {
    id: uid('cv'), kind: b.kind, accountId: me.id, dealId: d.id, title: b.title.trim(), participants, startedAt: start.toISOString(),
    lastAt: new Date(+start + (b.durationMin || 0) * 6e4).toISOString(), durationMin: b.durationMin, source: 'manual', transcript, notes: b.notes || undefined,
    recording: b.recordingUrl ? { url: b.recordingUrl, label: 'Recording link added by hand' } : undefined,
    transcriptNote: transcript.length ? undefined : 'No transcript was added.',
  };
  const saved = conversations.put({ ...c, snippet: lite(c).snippet });
  const p = activityPatch(d, saved);
  const deal = p ? deals.put(applyPatch(d, p)) : d;
  res.status(201).json({ conversation: saved, deal });
});
app.patch('/api/conversations/:id', requireAccess('conversations', 'edit'), (req, res) => {
  const c = conversations.get(String(req.params.id)) ?? fail(404, 'Conversation not found');
  const p = body(S.ConvPatch, req);
  if (p.dealId && !deals.get(p.dealId)) fail(404, 'Deal not found');
  const next: Conversation = { ...c };
  if (p.dealId !== undefined) next.dealId = p.dealId;
  if (p.title !== undefined) next.title = p.title;
  if (p.notes !== undefined) next.notes = p.notes;
  if (p.recordingUrl !== undefined) next.recording = p.recordingUrl ? { url: p.recordingUrl, label: 'Recording link added by hand' } : undefined;
  const saved = conversations.put(next);
  if (p.dealId && p.dealId !== c.dealId) { const d = deals.get(p.dealId)!, a = activityPatch(d, saved); if (a) deals.put(applyPatch(d, a)); }
  res.json(saved);
});
app.delete('/api/conversations/:id', requireAccess('conversations', 'edit'), (req, res) => {
  if (!conversations.del(String(req.params.id))) fail(404, 'Conversation not found');
  res.status(204).end();
});
app.post('/api/conversations/:id/summarize', requireAccess(['conversations', 'deals'], 'edit'), async (req, res) => {
  const c = conversations.get(String(req.params.id)) ?? fail(404, 'Conversation not found');
  if (!aiReady()) fail(503, 'Claude is not configured. Set ANTHROPIC_API_KEY.');
  if (!(c.messages?.length || c.transcript?.length || c.notes)) fail(400, 'There is nothing to summarise yet.');
  const x = parseJson<Partial<ConvSummary>>(await complete(summaryPrompt(c, c.dealId ? deals.get(c.dealId) : undefined), 1500));
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).slice(0, 10) : []);
  const summary: ConvSummary = { summary: String(x.summary || ''), nextSteps: arr(x.nextSteps), risks: arr(x.risks), sentiment: String(x.sentiment || 'neutral'), at: new Date().toISOString() };
  res.json(conversations.put({ ...(conversations.get(c.id) || c), summary }));
});

/* Google accounts for conversation capture. Each member connects their own account. */
const captureOn = (_req: Request, _res: Response, next: NextFunction) => {
  if (!capture.captureConfigured()) fail(503, 'Conversation capture is off. Set TEAM_CAPTURE_ENABLED=true with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.');
  next();
};
const selfOrManager = (req: Request, memberId: string) => {
  const me = currentMember(req);
  if (!me) fail(401, 'Unknown user. Send X-Demo-User with a team member id.');
  if (me!.id !== memberId && !has(req, 'conversations', 'edit')) fail(403, 'You can only manage your own Google account.');
};
app.get('/api/capture/accounts', requireAccess('conversations', 'view'), (_req, res) => { res.json(capture.accounts()); });
app.post('/api/capture/connect', captureOn, (req, res) => {
  const me = currentMember(req) ?? fail(401, 'Unknown user. Send X-Demo-User with a team member id.');
  if (me.status === 'Suspended') fail(403, 'This account is suspended.');
  res.json({ url: capture.authUrlFor(me) });
});
app.post('/api/capture/accounts/:id/disconnect', captureOn, async (req, res) => {
  const id = String(req.params.id);
  selfOrManager(req, id);
  await capture.disconnect(id);
  res.json(capture.accounts());
});
app.post('/api/capture/sync', captureOn, async (req, res) => {
  const { memberId } = body(S.SyncReq, req);
  const me = currentMember(req) ?? fail(401, 'Unknown user. Send X-Demo-User with a team member id.');
  if (memberId) { selfOrManager(req, memberId); res.json({ result: await capture.syncAccount(memberId), accounts: capture.accounts() }); return; }
  if (!has(req, 'conversations', 'edit')) { res.json({ result: await capture.syncAccount(me.id), accounts: capture.accounts() }); return; }
  await capture.syncAll();
  res.json({ accounts: capture.accounts() });
});

app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });

/* production: serve the built client from the same port */
const clientDir = path.resolve(process.cwd(), 'dist/client');
if (fs.existsSync(path.join(clientDir, 'index.html'))) {
  app.use(express.static(clientDir, { index: false, maxAge: '1h' }));
  app.get(/^(?!\/api\/).*/, (_req, res) => { res.sendFile(path.join(clientDir, 'index.html')); });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = err instanceof HttpError || err instanceof AiError ? err.status
    : (err as { status?: number })?.status && Number.isInteger((err as { status?: number }).status) ? (err as { status: number }).status
    : (err as { type?: string })?.type === 'entity.parse.failed' ? 400 : 500;
  if (status >= 500) console.error(err);
  if (res.headersSent) return res.end();
  res.status(status).json({ error: err instanceof Error ? err.message : 'Something went wrong' });
});

app.listen(env.port, () => {
  console.log(`TrueFan AI Deal Desk API on http://localhost:${env.port}  (db: ${path.relative(process.cwd(), DB_PATH)}${seeded ? ', new database: TrueFan accounts, suggested plays and the fictional demo pipeline' : ''})`);
  capture.startCapture();
  console.log(`Claude: ${aiReady() ? 'on, ' + env.model : 'off (no ANTHROPIC_API_KEY)'} · Firecrawl: ${firecrawlReady() ? 'on' : 'off'} · Gmail: ${gmail.gmailConnected() ? 'connected' : gmail.gmailConfigured() ? 'configured, not connected' : 'off'} · Conversation capture: ${capture.captureConfigured() ? `on, ${capture.connectedCount()} account(s), every ${env.captureIntervalMin} min` : 'off'}`);
});
