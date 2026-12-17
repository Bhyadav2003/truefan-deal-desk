/* Conversations: email threads, meetings and calls with deal contacts, recorded from each team
   member's Google account (or logged by hand), reviewed per account and per deal. */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { KIND_LABEL } from '../../shared/conversations';
import type { CaptureAccount, Conversation, ConvKind, ConvLite, Deal, Member } from '../../shared/types';
import { api } from '../api';
import { useStore } from '../store';
import { Av, B } from '../ui';

export const ftime = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const ago = (iso?: string) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - +new Date(iso)) / 6e4);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const mmss = (from: string, at?: string) => {
  if (!at) return '';
  const s = Math.max(0, Math.round((+new Date(at) - +new Date(from)) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const SRC: Record<string, string> = { gmail: 'Gmail', meet: 'Google Meet', manual: 'Logged by hand', sample: 'Fictional demo' };

export function KindIcon({ k }: { k: ConvKind }) {
  const p = k === 'email' ? <><rect x="2" y="3.5" width="12" height="9" rx="1.5" /><path d="m2.5 4.5 5.5 4 5.5-4" /></>
    : k === 'meeting' ? <><rect x="1.5" y="4" width="9" height="8" rx="1.5" /><path d="m10.5 7 4-2.5v7l-4-2.5" /></>
    : <path d="M5 2.5 3 3c-.6 4.8 3.2 9.6 8 10.5l1-2-2.6-1.6-1.2 1.2C6.6 10.3 5.6 9.2 4.9 7.6l1.3-1.1Z" />;
  return <span className={`kic k-${k}`} title={KIND_LABEL[k]} aria-label={KIND_LABEL[k]}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">{p}</svg></span>;
}

/** One line in a conversation list. */
export function ConvRow({ c, deal, team, active, onOpen, showDeal = true }: { c: ConvLite; deal?: Deal; team: Member[]; active?: boolean; onOpen: () => void; showDeal?: boolean }) {
  const acct = team.find(m => m.id === c.accountId);
  return (
    <div className={`cvr${active ? ' on' : ''}`} role="button" tabIndex={0} aria-current={active || undefined} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <KindIcon k={c.kind} />
      <div>
        <div className="cvt"><B>{c.title}</B>{c.source === 'sample' && <span className="chip smp">Fictional demo</span>}</div>
        <div className="sm mute">{showDeal && <>{deal?.company || 'Not linked to a deal'} · </>}{acct?.name || c.accountId}{c.alsoIn?.length ? ` +${c.alsoIn.length}` : ''} · {ftime(c.lastAt)}{c.kind === 'email' ? ` · ${c.count} message${c.count === 1 ? '' : 's'}` : c.durationMin ? ` · ${c.durationMin} min` : ''}</div>
        {c.summary ? <div className="sm cvs">{c.summary.summary}</div> : c.snippet ? <div className="sm mute cvs">{c.snippet}</div> : null}
      </div>
    </div>
  );
}

/** Form to log a phone call or an offline meeting against a deal, with an optional transcript and recording link. */
export function LogCall({ dealId, onDone, onCancel }: { dealId: string; onDone: (c: Conversation, d: Deal) => void; onCancel: () => void }) {
  const { toast } = useStore();
  const local = () => { const d = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
  const [f, setF] = useState({ kind: 'call' as 'call' | 'meeting', title: '', at: local(), durationMin: '', participants: '', recordingUrl: '', transcript: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return;
    setBusy(true);
    try {
      const r = await api.logConversation({ kind: f.kind, dealId, title: f.title.trim(), at: new Date(f.at).toISOString(), durationMin: f.durationMin ? Math.round(+f.durationMin) : undefined, participants: f.participants, recordingUrl: f.recordingUrl.trim(), transcript: f.transcript, notes: f.notes });
      onDone(r.conversation, r.deal);
    } catch (err) { toast((err as Error).message); }
    setBusy(false);
  }
  return (
    <form className="cvlog" onSubmit={submit}>
      <div className="f2">
        <label>Type<select value={f.kind} onChange={set('kind')}><option value="call">Phone call</option><option value="meeting">Meeting (not on Google Meet)</option></select></label>
        <label>Title<input required value={f.title} onChange={set('title')} placeholder="Call with procurement" /></label>
        <label>When<input type="datetime-local" required value={f.at} onChange={set('at')} /></label>
        <label>Minutes<input type="number" min={0} max={1440} value={f.durationMin} onChange={set('durationMin')} /></label>
      </div>
      <label>Who joined <span className="mute">(names or emails, comma separated)</span><input value={f.participants} onChange={set('participants')} placeholder="Ritu Bansal <ritu.bansal@samparktel.example>" /></label>
      <label>Recording link <span className="mute">(https only, for example a Drive or dialler link)</span><input type="url" value={f.recordingUrl} onChange={set('recordingUrl')} placeholder="https://" /></label>
      <label>Transcript <span className="mute">(one line per turn: "Name: text" or "[00:12] Name: text")</span><textarea rows={5} value={f.transcript} onChange={set('transcript')} /></label>
      <label>Notes<textarea rows={2} value={f.notes} onChange={set('notes')} /></label>
      <div className="acts"><button className="b" disabled={busy || !f.title.trim()}>{busy ? 'Saving…' : 'Save to deal'}</button><button type="button" className="q" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Detail({ id, onChanged, onGone }: { id: string; onChanged: (c: Conversation) => void; onGone: () => void }) {
  const { team, deals, dealMap, status, canEdit, toast, openPanel } = useStore();
  const [c, setC] = useState<Conversation | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => { setC(null); setErr(''); setConfirmDel(false); api.conversation(id).then(setC).catch(e => setErr(e.message)); }, [id]);
  if (err) return <div className="card cvd"><p className="mute">{err}</p></div>;
  if (!c) return <div className="card cvd"><p className="mute">Loading…</p></div>;
  const deal = c.dealId ? dealMap.get(c.dealId) : undefined;
  const name = (mid: string) => team.find(m => m.id === mid)?.name || mid;
  const canSum = canEdit('conversations') || canEdit('deals');
  const ed = canEdit('conversations');

  async function summarize() {
    setBusy(true);
    try { const n = await api.summarize(c!.id); setC(n); onChanged(n); } catch (e) { toast((e as Error).message); }
    setBusy(false);
  }
  async function relink(dealId: string) {
    try { const n = await api.patchConversation(c!.id, { dealId: dealId || null }); setC(x => x && { ...x, dealId: n.dealId }); onChanged(n); toast('Link updated'); } catch (e) { toast((e as Error).message); }
  }
  async function remove() {
    try { await api.deleteConversation(c!.id); toast('Conversation removed'); onGone(); } catch (e) { toast((e as Error).message); }
  }

  return (
    <div className="card cvd" aria-live="polite">
      <div className="cvh">
        <KindIcon k={c.kind} />
        <div>
          <h2 style={{ marginBottom: 4 }}>{c.title}</h2>
          <div className="sm mute">
            {KIND_LABEL[c.kind]} · {ftime(c.startedAt)}{c.durationMin ? ` · ${c.durationMin} min` : ''} · <span className={`chip${c.source === 'sample' ? ' smp' : ''}`}>{SRC[c.source]}</span>
          </div>
          <div className="sm" style={{ marginTop: 4 }}>
            Deal: {deal ? <button className="lnk" onClick={() => openPanel(deal.id)}>{deal.company}</button> : <span className="mute">not linked</span>}
            {' · '}Recorded from <B>{name(c.accountId)}</B>'s account{c.alsoIn?.length ? <span className="mute">, also in {c.alsoIn.map(name).join(', ')}</span> : null}
          </div>
        </div>
      </div>

      <div className="cvp">{c.participants.map((p, i) => <span key={i} className={`chip${p.internal ? ' int' : ''}`} title={p.email || ''}>{p.name || p.email}{p.internal ? ' · team' : ''}</span>)}</div>

      <div className="cvsum">
        {c.summary ? <>
          <div className="sm mute" style={{ marginBottom: 4 }}>Summary{c.source === 'sample' ? ' (sample)' : ' by Claude'} · {c.summary.sentiment}</div>
          <p style={{ margin: '0 0 6px' }}>{c.summary.summary}</p>
          {c.summary.nextSteps.length > 0 && <><B>Next steps</B><ul>{c.summary.nextSteps.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
          {c.summary.risks.length > 0 && <><B>Risks</B><ul>{c.summary.risks.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        </> : <p className="sm mute" style={{ margin: 0 }}>No summary yet.</p>}
        {canSum && <span title={status?.ai ? '' : 'Claude is off: set ANTHROPIC_API_KEY'} style={{ display: 'inline-block', marginTop: 8 }}>
          <button className="q" disabled={!status?.ai || busy} onClick={summarize}>{busy ? 'Summarising…' : c.summary ? 'Summarise again with Claude' : 'Summarise with Claude'}</button>
        </span>}
      </div>

      {(c.recording || c.url) && <p className="sm" style={{ margin: '0 0 12px' }}>
        {c.recording && (c.recording.url ? <a href={c.recording.url} target="_blank" rel="noopener noreferrer">Play recording</a> : <span className="mute">{c.recording.label}</span>)}
        {c.recording && c.url && ' · '}
        {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer">{c.kind === 'email' ? 'Open in Gmail' : 'Open in Google Calendar'}</a>}
      </p>}

      {c.kind === 'email' ? (
        <div className="cvmsgs">{(c.messages || []).map((m, i) => (
          <div key={i} className={`cvm ${m.dir}`}>
            <div className="sm"><B>{m.from.replace(/<[^>]*>/, '').trim() || m.from}</B> <span className="mute">{m.dir === 'out' ? 'our team' : 'customer'} · {ftime(m.at)}</span></div>
            {(m.to || m.cc) && <div className="sm mute">To {m.to}{m.cc ? ` · Cc ${m.cc}` : ''}</div>}
            <div className="cvb">{m.body}</div>
          </div>))}
        </div>
      ) : (
        <>
          {c.transcript?.length ? <div className="cvtr" aria-label="Transcript">{c.transcript.map((l, i) => (
            <div key={i} className={`cvl${l.internal ? ' int' : ''}`}><span className="mute sm">{mmss(c.startedAt, l.at)}</span><div><B>{l.speaker}</B> {l.text}</div></div>))}
          </div> : <p className="sm mute">{c.transcriptNote || 'No transcript.'}</p>}
          {c.notes && <p className="sm"><B>Notes:</B> {c.notes}</p>}
        </>
      )}

      {ed && <div className="cved">
        <label className="sm">Linked deal<select value={c.dealId || ''} onChange={e => relink(e.target.value)}>
          <option value="">Not linked</option>{deals.map(d => <option key={d.id} value={d.id}>{d.company}</option>)}</select></label>
        {confirmDel
          ? <div className="acts"><span className="sm">Remove this conversation from the desk? It stays in Google.</span><button className="b" onClick={remove}>Remove</button><button className="q" onClick={() => setConfirmDel(false)}>Cancel</button></div>
          : <button className="q" onClick={() => setConfirmDel(true)}>Remove</button>}
      </div>}
    </div>
  );
}

function Accounts({ accounts, onChange }: { accounts: CaptureAccount[] | null; onChange: (a: CaptureAccount[]) => void }) {
  const { team, status, asWho, canEdit, toast } = useStore();
  const cap = status?.capture;
  const mgr = canEdit('conversations');
  const [busy, setBusy] = useState('');
  async function run(key: string, f: () => Promise<CaptureAccount[] | { accounts: CaptureAccount[]; result?: { emails: number; meetings: number; error?: string } }>) {
    setBusy(key);
    try {
      const r = await f();
      if (Array.isArray(r)) onChange(r);
      else { onChange(r.accounts); toast(r.result ? (r.result.error ? r.result.error : `Synced: ${r.result.emails} new email thread(s), ${r.result.meetings} new meeting(s)`) : 'Sync finished for all accounts'); }
    } catch (e) { toast((e as Error).message); }
    setBusy('');
  }
  async function connect() {
    try { const { url } = await api.captureConnect(); location.href = url; } catch (e) { toast((e as Error).message); }
  }
  const off = !cap?.configured;
  const nConn = (accounts || []).filter(a => a.connected).length;
  const meAcct = (accounts || []).find(a => a.memberId === asWho);
  return (
    <details className="card cvacc" open={!off && !!meAcct && !meAcct.connected ? true : undefined}>
      <summary>
        <h2 style={{ margin: 0, display: 'inline' }}>Team Google accounts</h2>
        <span className="sm mute"> · {off ? 'capture is off: open to see how to connect Google, or log calls from a deal' : `${nConn} of ${(accounts || []).length} connected · syncs every ${cap.intervalMin} min`}{!off && meAcct && !meAcct.connected ? ' · yours is not connected' : ''}</span>
      </summary>
      <div className="cvah" style={{ marginTop: 10 }}>
        {off ? <div className="conn sm">
          To record real conversations, set <code>TEAM_CAPTURE_ENABLED=true</code> with <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in <code>.env</code>, enable the Gmail, Google Calendar and Google Meet REST APIs in Google Cloud, and restart. Each person then connects their own account here. See the README.
        </div> : <p className="sm mute" style={{ margin: 0 }}>
          The server reads new email and meetings from each connected account, read-only. Only threads and meetings that include a contact at one of your deal companies are kept; internal-only and personal email is skipped. Meet transcripts and recording links are saved when Meet made them.
        </p>}
        {mgr && <span title={off ? 'Capture is off' : ''} style={{ flex: 'none' }}><button className="q" disabled={off || !!busy} onClick={() => run('all', () => api.captureSync())}>{busy === 'all' ? 'Syncing…' : 'Sync all now'}</button></span>}
      </div>
      <div className="scroll"><table className="stack"><thead><tr><th>Member</th><th>Google account</th><th>Last sync</th><th>Recorded</th><th></th></tr></thead>
        <tbody>{(accounts || []).map(a => {
          const m = team.find(x => x.id === a.memberId);
          const self = a.memberId === asWho;
          return (
            <tr key={a.memberId}>
              <td data-l="Member"><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Av n={m?.name} />{m?.name}{self && <span className="mute sm">(you)</span>}</span></td>
              <td data-l="Google account">{a.connected ? <span className="st-ok">Connected{a.email ? ` as ${a.email}` : ''}</span> : <span className="mute">Not connected</span>}{a.lastError && <div className="sm st-bl">{a.lastError}</div>}</td>
              <td data-l="Last sync">{a.syncing ? 'Syncing…' : a.connected ? ago(a.lastSyncAt) : '–'}</td>
              <td data-l="Recorded">{a.count}</td>
              <td data-l="">{a.connected
                ? (self || mgr) && <span className="acts" style={{ justifyContent: 'flex-end' }}>
                    <button className="q" disabled={!!busy} onClick={() => run(a.memberId, () => api.captureSync(a.memberId))}>{busy === a.memberId ? 'Syncing…' : 'Sync'}</button>
                    <button className="q" disabled={!!busy} onClick={() => run('d' + a.memberId, () => api.captureDisconnect(a.memberId))}>Disconnect</button></span>
                : self && <span title={off ? 'Capture is off' : ''}><button className="q" disabled={off} onClick={connect}>Connect my Google account</button></span>}</td>
            </tr>);
        })}</tbody></table></div>
    </details>
  );
}

export default function Conversations({ selected }: { selected?: string }) {
  const { team, deals, dealMap, toast } = useStore();
  const [list, setList] = useState<ConvLite[] | null>(null);
  const [accounts, setAccounts] = useState<CaptureAccount[] | null>(null);
  const [acct, setAcct] = useState(''), [kind, setKind] = useState<'' | ConvKind>(''), [dealF, setDealF] = useState(''), [q, setQ] = useState('');

  const load = useCallback(() => {
    api.conversations().then(setList).catch(e => { setList([]); toast(e.message); });
    api.captureAccounts().then(setAccounts).catch(() => setAccounts([]));
  }, [toast]);
  useEffect(load, [load]);

  // Search runs on the server so it covers full email bodies and transcripts.
  const [hits, setHits] = useState<Set<string> | null>(null);
  useEffect(() => {
    const v = q.trim();
    if (v.length < 2) { setHits(null); return; }
    const t = setTimeout(() => { api.conversations({ q: v }).then(r => setHits(new Set(r.map(c => c.id)))).catch(() => setHits(null)); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const shown = useMemo(() => (list || []).filter(c => (!acct || c.accountId === acct || (c.alsoIn || []).includes(acct)) && (!kind || c.kind === kind) && (!dealF || c.dealId === dealF) && (!hits || hits.has(c.id))),
    [list, acct, kind, dealF, hits]);

  // A conversation opened from elsewhere (for example a call just logged in the deal panel) may be newer than this list.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!selected || !list || list.some(c => c.id === selected) || tried.current.has(selected)) return;
    tried.current.add(selected);
    api.conversations().then(setList).catch(() => {});
  }, [selected, list]);
  const sel = selected;
  const open = (id: string) => { location.hash = '#conversations/' + id; setTimeout(() => document.getElementById('cv-detail')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };
  const n = (k: ConvKind) => (list || []).filter(c => c.kind === k).length;
  const people = team.filter(m => (accounts || []).some(a => a.memberId === m.id && (a.connected || a.count)));

  return (
    <section className="view on" id="v-conversations">
      <div className="vh"><div><h1>Conversations</h1>
        <p className="mute" style={{ margin: '6px 0 0' }}>Email threads, meetings and calls with deal contacts, recorded from each team member's Google account. {list ? `${n('email')} email threads · ${n('meeting')} meetings · ${n('call')} calls` : ''}</p></div></div>

      <Accounts accounts={accounts} onChange={a => { setAccounts(a); api.conversations().then(setList).catch(() => {}); }} />

      <div className="tools cvf">
        <select aria-label="Account" value={acct} onChange={e => setAcct(e.target.value)}><option value="">All accounts</option>{people.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <div className="tg" role="group" aria-label="Type">{([['', 'All'], ['email', 'Email'], ['meeting', 'Meetings'], ['call', 'Calls']] as const).map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
        <select aria-label="Deal" value={dealF} onChange={e => setDealF(e.target.value)}><option value="">All deals</option>{deals.filter(d => (list || []).some(c => c.dealId === d.id)).map(d => <option key={d.id} value={d.id}>{d.company}</option>)}</select>
        <input type="search" aria-label="Search conversations" placeholder="Search conversations" value={q} onChange={e => setQ(e.target.value)} />
      </div>

      <div className="cvg">
        <div className="card cvlist" aria-label="Conversation list">
          {!list ? <p className="mute">Loading…</p> : !list.length ? <div className="sm"><p style={{ marginTop: 0 }}><b style={{ fontWeight: 500 }}>No conversations recorded yet.</b> This screen fills itself once team members connect their Google accounts (above): Gmail threads, Calendar meetings and Meet transcripts with deal contacts are matched to deals automatically.</p>
              <p>Until then you can log a call or meeting by hand from any deal's panel, under <b style={{ fontWeight: 500 }}>Conversations</b>. Logged calls also update the deal's last activity.</p>
              <p className="mute" style={{ marginBottom: 0 }}>Want to see how it looks? An admin can load the fictional demo pipeline in Deal sizing and priority: it adds 14 sample threads, meetings and calls, labelled Fictional demo.</p></div>
            : !shown.length ? <p className="mute">No conversations match.</p>
            : shown.map(c => <ConvRow key={c.id} c={c} deal={dealMap.get(c.dealId || '')} team={team} active={c.id === sel} onOpen={() => open(c.id)} />)}
        </div>
        <div id="cv-detail">{sel
          ? <Detail id={sel} onChanged={x => setList(l => (l || []).map(y => (y.id === x.id ? { ...y, dealId: x.dealId, summary: x.summary } : y)))} onGone={() => { location.hash = '#conversations'; load(); }} />
          : <div className="card cvd"><p className="mute" style={{ margin: 0 }}>Choose a conversation to read the full thread or transcript.</p></div>}
        </div>
      </div>
    </section>
  );
}
