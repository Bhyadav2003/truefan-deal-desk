import { useState, type FormEvent } from 'react';
import { FORM_SIZES, hrs, isForm, now, score, sla, SRCN, waitingList } from '../../shared/logic';
import type { FormLead } from '../../shared/types';
import { api, type GmailThreadSummary } from '../api';
import { useStore } from '../store';
import { B, SrcChip, TierChip, useOpen } from '../ui';

const EMPTY_FORM: FormLead = { name: '', title: '', email: '', phone: '', company: '', size: '', message: '' };

export default function Inbound() {
  const { deals, canEdit, status, addDeal, openPanel } = useStore();
  const open$ = useOpen();
  const ed = canEdit('inbound');
  const [qs, setQs] = useState('');
  const wl = waitingList(deals);
  const w = wl.filter(d => !qs || SRCN(d) === qs).map(d => ({ d, s: score(d), h: hrs(d.receivedAt, now()) })).sort((a, b) => a.s.tier - b.s.tier || b.h - a.h);

  /* website form */
  const [F, setF] = useState<FormLead>(EMPTY_FORM);
  const [wBusy, setWBusy] = useState(false), [wMsg, setWMsg] = useState('');
  const set = (k: keyof FormLead) => (e: { target: { value: string } }) => setF(f => ({ ...f, [k]: e.target.value }));
  async function submitForm(e: FormEvent) {
    e.preventDefault();
    const f = { ...F, name: F.name.trim(), title: F.title?.trim(), email: F.email.trim(), phone: F.phone?.trim(), company: F.company.trim(), message: F.message?.trim() };
    if (!f.name || !f.email || !f.company || !f.size) { setWMsg('Fill in name, work email, company and size.'); return; }
    setWBusy(true); setWMsg(status?.ai && f.message ? 'Claude is reading the message…' : 'Creating the deal…');
    try {
      const r = await api.extractForm(f);
      const deal = await addDeal(r.deal);
      setWMsg(`${r.warning ? r.warning + ' ' : ''}Created ${deal.company} from the website form: Tier ${r.tier}, owner ${deal.ae || 'nurture queue'}.`);
      setF(EMPTY_FORM); openPanel(deal.id);
    } catch (err) { setWMsg((err as Error).message); }
    setWBusy(false);
  }

  /* pasted email */
  const [P, setP] = useState({ from: '', cc: '', subject: '', body: '' });
  const [pBusy, setPBusy] = useState(false), [pMsg, setPMsg] = useState('');
  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    const p = { from: P.from.trim(), cc: P.cc.trim(), subject: P.subject.trim(), body: P.body.trim() };
    if (!p.body && !p.from) { setPMsg('Paste at least the sender and the email body.'); return; }
    setPBusy(true); setPMsg(status?.ai ? 'Claude is reading the email…' : 'Reading the email…');
    try {
      const r = await api.extractEmail(p);
      const deal = await addDeal(r.deal);
      setPMsg(`${r.warning ? r.warning + ' ' : ''}Created ${deal.company}: Tier ${r.tier}, owner ${deal.ae || 'nurture queue'}.`);
      setP({ from: '', cc: '', subject: '', body: '' }); openPanel(deal.id);
    } catch (err) { setPMsg((err as Error).message); }
    setPBusy(false);
  }

  return (
    <section className="view on" id="v-inbound">
      <div className="vh"><div><h1>Inbound desk</h1><p className="mute" style={{ margin: '6px 0 0' }}>Every enterprise email and "Talk to our team" form lead becomes a scored deal with an owner and a reply target.</p></div></div>
      <div className="steps"><span>1 Capture</span><span>2 Parse</span><span>3 Verify</span><span>4 Score and size</span><span>5 Route</span><span>6 Draft reply</span></div>
      <div className="card"><h2>Waiting for a first reply</h2>
        <div className="tools" style={{ margin: '-4px 0 4px' }}>
          <select aria-label="Source" value={qs} onChange={e => setQs(e.target.value)}><option value="">All sources</option><option>Website form</option><option>Email</option></select>
          <span className="sm mute">{wl.filter(isForm).length} from the website form, {wl.filter(d => !isForm(d)).length} by email</span></div>
        <div>{w.length ? w.map(({ d, s, h }) => {
          const left = sla(s.tier) - h;
          return <div key={d.id} {...open$(d.id, false, 'qi rl')}><TierChip t={s.tier} />
            <div><B>{d.company}</B> <SrcChip d={d} /> <span className="sm mute">· {d.from?.name || ''}{d.from?.title ? ', ' + d.from.title : ''} · score {s.total}</span><br /><span className="sm">{d.subject || ''}</span></div>
            <span className={`sm ${left < 1 ? 'late' : 'mute'}`} style={{ whiteSpace: 'nowrap' }}>{left < 0 ? Math.abs(left).toFixed(1) + ' h over' : left.toFixed(1) + ' h left'}</span></div>;
        }) : <p className="good">Every inbound has had a first reply.</p>}</div></div>

      <div className="ib">
        <div className="card"><h2>Log a website form lead</h2><p className="sm mute" style={{ margin: '-6px 0 12px' }}>Same fields as "Talk to our team" on truefan.ai. In production the form would post straight into the desk.</p>
          <form className="form" onSubmit={submitForm}><fieldset disabled={!ed} style={{ all: 'unset', display: 'contents' }}>
            <div className="f2"><label>Full name<input required value={F.name} onChange={set('name')} /></label><label>Job title (optional)<input value={F.title} onChange={set('title')} /></label></div>
            <div className="f2"><label>Work email<input type="email" required value={F.email} onChange={set('email')} /></label><label>Phone number (optional)<input placeholder="+91" value={F.phone} onChange={set('phone')} /></label></div>
            <div className="f2"><label>Company name<input required value={F.company} onChange={set('company')} /></label>
              <label>Company size<select required value={F.size} onChange={set('size')}><option value="">Select a range</option>{FORM_SIZES.map(s => <option key={s}>{s}</option>)}</select></label></div>
            <label>Anything else you need us to know (optional)<textarea rows={4} placeholder="Which campaign, audience size, languages and channels (WhatsApp, app, email) do you have in mind?" value={F.message} onChange={set('message')} /></label>
            <div><button type="submit" className="b" disabled={wBusy || !ed}>Create deal</button></div>
          </fieldset><div className="msg" role="status">{wMsg}</div></form></div>

        <div className="card"><h2>Add an inbound email</h2>
          <form className="form" onSubmit={submitEmail}><fieldset disabled={!ed} style={{ all: 'unset', display: 'contents' }}>
            <label>From<input id="p-from" placeholder="Name <name@company.com>, Title" value={P.from} onChange={e => setP({ ...P, from: e.target.value })} /></label>
            <label>CC<input placeholder="Comma-separated" value={P.cc} onChange={e => setP({ ...P, cc: e.target.value })} /></label>
            <label>Subject<input value={P.subject} onChange={e => setP({ ...P, subject: e.target.value })} /></label>
            <label>Email body<textarea rows={8} placeholder="Paste the full email, including the signature" value={P.body} onChange={e => setP({ ...P, body: e.target.value })} /></label>
            <div><button type="submit" className="b" disabled={pBusy || !ed}>Create deal</button> <span className="mute sm">{status?.ai ? 'Claude reads the email and fills the record' : 'Simple parsing (Claude unavailable)'}</span></div>
          </fieldset><div className="msg" role="status">{pMsg}</div></form></div>

        <GmailCard />
      </div>
    </section>
  );
}

function ConnectGmail({ step }: { step: 'off' | 'keys' | 'connect' }) {
  return (
    <div className="conn">
      {step === 'connect'
        ? <><p style={{ margin: '0 0 10px' }}>Gmail is set up but not connected. Sign in with the enterprise inbox account. The app asks for read and compose access only and never sends email.</p><a className="btnlink" href="/api/gmail/auth">Connect Gmail</a></>
        : <><p style={{ margin: 0 }}><B>Connect Gmail</B> to pull inbound threads and save reply drafts. It's optional and off by default.</p>
          <ol>
            <li>In Google Cloud Console, create an OAuth client (Web application) and enable the Gmail API.</li>
            <li>Add the redirect URI <code>http://localhost:3001/api/gmail/callback</code>.</li>
            <li>In <code>.env</code>, set <code>GMAIL_ENABLED=true</code>, <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code>, then restart <code>npm run dev</code>.</li>
            <li>Come back here and click Connect Gmail.</li>
          </ol>
          <p className="sm mute" style={{ margin: '8px 0 0' }}>{step === 'keys' ? 'GMAIL_ENABLED is on, but the Google client id or secret is missing.' : 'See the README for details.'} Scopes: gmail.readonly and gmail.compose. Nothing is ever sent.</p></>}
    </div>
  );
}

function GmailCard() {
  const { status, deals, canEdit, addDeal, refreshStatus } = useStore();
  const [q, setQ] = useState('newer_than:30d (TrueFan OR "personalised video" OR demo) -in:sent');
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const [threads, setThreads] = useState<GmailThreadSummary[]>([]);
  const [imp, setImp] = useState<Record<string, 'busy' | 'done'>>({});
  const gm = status?.gmail;
  const have = new Set(deals.map(d => d.threadId).filter(Boolean));
  const ed = canEdit('inbound');

  async function search(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('Searching Gmail…'); setThreads([]);
    try { const r = await api.gmailThreads(q); setThreads(r.threads); setMsg(r.threads.length ? `${r.threads.length} threads found. Import the ones that are enterprise inbound.` : 'No threads matched that search.'); }
    catch (err) { setMsg((err as Error).message); refreshStatus(); }
    setBusy(false);
  }
  async function importThread(id: string) {
    setImp(m => ({ ...m, [id]: 'busy' }));
    try {
      const t = await api.gmailThread(id);
      const r = await api.extractGmail(t);
      const deal = await addDeal(r.deal);
      setImp(m => ({ ...m, [id]: 'done' })); setMsg(`${r.warning ? r.warning + ' ' : ''}Imported ${deal.company}: Tier ${r.tier}.`);
    } catch (err) { setImp(m => { const n = { ...m }; delete n[id]; return n; }); setMsg((err as Error).message); }
  }

  return (
    <div className="card"><h2>Pull from Gmail</h2>
      {!gm?.enabled ? <ConnectGmail step="off" /> : !gm.configured ? <ConnectGmail step="keys" /> : !gm.connected ? <ConnectGmail step="connect" /> : <>
        <form className="form" onSubmit={search}><label>Gmail search<input value={q} onChange={e => setQ(e.target.value)} disabled={!ed} /></label>
          <div><button type="submit" disabled={busy || !ed}>Search inbox</button> <span className="mute sm">Point this at the enterprise inbox address</span>
            <button type="button" className="q" style={{ marginLeft: 8, minHeight: 32, padding: '3px 10px' }} disabled={!ed} onClick={async () => { await api.gmailDisconnect().catch(() => null); refreshStatus(); }}>Disconnect</button></div>
          <div className="msg" role="status">{msg}</div></form>
        <div>{threads.map(t => {
          const done = have.has(t.id) || imp[t.id] === 'done';
          return <div className="li" key={t.id}><div><B>{t.subject}</B><br /><span className="sm mute">{t.sender}{t.date ? ' · ' + new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</span><br /><span className="sm">{t.snippet.slice(0, 140)}</span></div>
            <button className="q" disabled={done || imp[t.id] === 'busy' || !ed} onClick={() => importThread(t.id)}>{done ? 'Imported' : imp[t.id] === 'busy' ? 'Reading…' : 'Import'}</button></div>;
        })}</div>
      </>}
    </div>
  );
}
