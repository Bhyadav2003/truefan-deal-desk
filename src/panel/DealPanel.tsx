import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AES, amt, band, CASES, closeOf, comp, DEPS, DSTAGES, eff, effAuto, FDES, fdate, gate, inr, isForm, list, newDeployment, num, prob, remain, ROLES, score, SEN, size, STAGES,
} from '../../shared/logic';
import type { ConvLite, Deal, Deployment } from '../../shared/types';
import { ConvRow, LogCall } from '../views/Conversations';
import { api } from '../api';
import { useStore } from '../store';
import { Area, Av, B, Field, Opts, SrcChip, TierChip } from '../ui';

function Confirm({ text, yes, onYes, onNo }: { text: ReactNode; yes: string; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="dr on" onClick={e => { if (e.target === e.currentTarget) onNo(); }}>
      <div className="card" role="alertdialog" aria-modal="true" style={{ position: 'absolute', left: '50%', top: '30%', transform: 'translateX(-50%)', width: 'min(92%,400px)' }}>
        <p style={{ marginTop: 0 }}>{text}</p>
        <div className="acts"><button className="b" onClick={onYes}>{yes}</button><button className="q" ref={ref} onClick={onNo}>Cancel</button></div>
      </div>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [l, setL] = useState('Copy');
  return <button className="q" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setL('Copied'); } catch { setL('Select and copy'); }
    setTimeout(() => setL('Copy'), 1500);
  }}>{l}</button>;
}

export default function DealPanel() {
  const { openId, dealMap } = useStore();
  const d = openId ? dealMap.get(openId) : undefined;
  if (!openId || !d) return null;
  return <Panel key={openId} d={d} />;
}

function Panel({ d }: { d: Deal }) {
  const st = useStore();
  const { S, team, deals, status, canEdit, saveDeal, putDeal, closePanel, removeDeal, openDep } = st;
  const de = canEdit('deals'), dp = canEdit('deployments');
  const [msg, setMsg] = useState<ReactNode>('');
  const [confirm, setConfirm] = useState<null | 'remove' | 'verify'>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [streaming, setStreaming] = useState<{ kind: 'reply' | 'proposal'; text: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null), closeRef = useRef<HTMLButtonElement>(null), depRef = useRef<HTMLDivElement>(null);
  const s = score(d), z = size(d, S), A = amt(d, S), P = prob(d.stage, S);
  const save = (p: Partial<Deal>) => saveDeal(d.id, p);
  const saveDep = (p: Partial<Deployment>) => save({ dep: { ...(d.dep as Deployment), ...p } });

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => { if (openDep) depRef.current?.scrollIntoView({ block: 'start' }); }, [openDep]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (confirm) setConfirm(null); else closePanel(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [confirm, closePanel]);

  const viewOnly = !de ? `View only: your role can read this deal${dp && d.dep ? ' and edit its campaign delivery' : ''}.` : '';
  const ci = STAGES.indexOf(d.stage);
  const aiOff = !status?.ai, fcOff = !status?.firecrawl, gm = status?.gmail;

  async function draft(kind: 'reply' | 'proposal') {
    setBusy(b => ({ ...b, [kind]: true })); setMsg('Claude is drafting…'); setStreaming({ kind, text: '' });
    try {
      const r = await api.streamDraft(kind, d.id, text => setStreaming({ kind, text }));
      putDeal(r.deal);
      setMsg(kind === 'proposal' ? 'Proposal drafted. Review before sharing.' : 'Reply drafted. Review, then save it as a Gmail draft or copy it.');
    } catch (e) { setMsg((e as Error).message); }
    setStreaming(null); setBusy(b => ({ ...b, [kind]: false }));
  }
  async function verify() {
    setConfirm(null); setBusy(b => ({ ...b, verify: true })); setMsg('Checking company and people with Firecrawl. This uses Firecrawl credits.');
    try { const r = await api.verify(d.id); putDeal(r.deal); setMsg(r.message); } catch (e) { setMsg((e as Error).message); }
    setBusy(b => ({ ...b, verify: false }));
  }
  async function gmailDraft() {
    if (!gm?.connected) {
      setMsg(<>Connect Gmail first. Set <code>GMAIL_ENABLED=true</code>, <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in <code>.env</code>, restart, then use <a href="#inbound" onClick={closePanel}>Connect Gmail on the Inbound desk</a>. Until then, use Copy.</>);
      return;
    }
    const body = (d.draftReply || '').trim();
    if (!body) { setMsg('Draft a reply first.'); return; }
    setBusy(b => ({ ...b, gdraft: true })); setMsg('Saving the draft in Gmail…');
    try { const r = await api.gmailDraft(d.id, body); setMsg(<>Draft saved in Gmail. Open Gmail to review and send it. <a href={r.viewUrl} target="_blank" rel="noopener">Open drafts</a></>); }
    catch (e) { setMsg((e as Error).message); }
    setBusy(b => ({ ...b, gdraft: false }));
  }
  function markReplied() {
    if (d.firstReplyAt) return;
    const at = new Date().toISOString();
    save({ firstReplyAt: at, lastTouchAt: at, stage: d.stage === 'New inbound' ? 'Qualified' : d.stage, nextStep: d.stage === 'New inbound' ? 'Book discovery call' : d.nextStep, engagement: { ...(d.engagement || {}) }, touches: [...(d.touches || []), { at, kind: 'Email', note: 'First reply sent', by: d.ae || '' }] });
  }

  /* small forms */
  const [sh, setSh] = useState({ n: '', t: '', e: '' });
  const addContact = (e: FormEvent) => { e.preventDefault(); if (!sh.n.trim()) return; save({ stakeholders: [...(d.stakeholders || []), { name: sh.n.trim(), title: sh.t.trim(), email: sh.e.trim(), role: 'Unknown', verified: false }], engagement: { ...(d.engagement || {}), more: true } }); setSh({ n: '', t: '', e: '' }); };
  const [tc, setTc] = useState({ k: 'Email', n: '' });
  const logTouch = (e: FormEvent) => { e.preventDefault(); const at = new Date().toISOString(); save({ lastTouchAt: at, touches: [...(d.touches || []), { at, kind: tc.k, note: tc.n.trim(), by: d.ae || '' }], engagement: tc.k === 'Meeting' ? { ...(d.engagement || {}), meeting: true } : d.engagement }); setTc({ ...tc, n: '' }); };

  const f = d.form;
  const row = (k: string, v?: string | null) => <div className="sh" style={{ gridTemplateColumns: 'minmax(0,9em) minmax(0,1fr)' }} key={k}><span className="sm mute">{k}</span><span>{v || '–'}</span></div>;
  const TL = [...(d.touches || [])].sort((a, b) => (b.at < a.at ? -1 : 1));
  const tip = (on: boolean, t: string, el: ReactNode) => on ? <span title={t} style={{ display: 'inline-flex' }}>{el}</span> : el;

  return (
    <div className="dr on" onClick={e => { if (e.target === e.currentTarget) closePanel(); }}>
      <div className="panel" role="dialog" aria-modal="true" aria-labelledby="d-name" ref={panelRef}>
        <div className="ph">
          <div><h2 id="d-name">{d.company}</h2><span className="sm mute">{d.code || ''} · <SrcChip d={d} /> · received {fdate(d.receivedAt)}</span></div>
          <TierChip t={s.tier} /><span className="sc" title="Priority score">{s.total}</span><span className="big">{inr(A)}</span>
          <button className="q x" ref={closeRef} onClick={closePanel}>Close</button>
        </div>
        <div className="stg" role="group" aria-label="Stage">{STAGES.map((x, i) => <button key={x} className={x === d.stage ? 'cur' : i < ci && ci < 7 ? 'done' : ''} aria-pressed={x === d.stage} disabled={!de} onClick={() => save({ stage: x })}>{x}</button>)}</div>
        <div className="pb">
          <div className="acts">
            {tip(aiOff, 'Set ANTHROPIC_API_KEY to draft with Claude', <button className="b" disabled={aiOff || !de || busy.reply} onClick={() => draft('reply')}>Draft reply with Claude</button>)}
            {tip(aiOff, 'Set ANTHROPIC_API_KEY to draft with Claude', <button disabled={aiOff || !de || busy.proposal} onClick={() => draft('proposal')}>Draft proposal</button>)}
            {tip(fcOff, 'Set FIRECRAWL_API_KEY to verify with Firecrawl', <button className="q" disabled={fcOff || !de || busy.verify} onClick={() => { if (!d.domain) { setMsg('Add the company domain first.'); return; } setConfirm('verify'); }}>Verify with Firecrawl</button>)}
            <button className="q" disabled={!de || !!d.firstReplyAt} onClick={markReplied}>{d.firstReplyAt ? 'Replied ' + fdate(d.firstReplyAt) : 'Mark first reply sent'}</button>
            {/^https:\/\//.test(d.threadUrl || '') && <a className="sm" href={d.threadUrl} target="_blank" rel="noopener" style={{ alignSelf: 'center' }}>Open in Gmail</a>}
            <button className="q" style={{ marginLeft: 'auto' }} disabled={!de} onClick={() => setConfirm('remove')}>Remove</button>
          </div>
          <div className="msg" role="status">{msg || viewOnly}</div>
          {(aiOff || fcOff) && <p className="sm mute" style={{ margin: '-6px 0 0' }}>{[aiOff && 'Claude drafting is off (no ANTHROPIC_API_KEY)', fcOff && 'Firecrawl verify is off (no FIRECRAWL_API_KEY)'].filter(Boolean).join(' · ')}.</p>}

          <fieldset disabled={!de} style={{ all: 'unset', display: 'contents' }}>
          <div className="pg">
            {isForm(d)
              ? <div className="card"><h2>Talk to our team form</h2><p className="sm mute" style={{ margin: '-6px 0 8px' }}>Submitted on truefan.ai, {fdate(d.receivedAt)}</p>
                {row('Full name', f?.name || d.from?.name)}{row('Job title', f?.title || d.from?.title)}{row('Work email', f?.email || d.from?.email)}{row('Phone', f?.phone)}{row('Company', f?.company || d.company)}{row('Company size', f?.size || (d.employees ? band(+d.employees) + ' employees' : ''))}
                <div style={{ marginTop: 10 }}><span className="sm mute">Anything else</span><div className="mail" style={{ marginTop: 4 }}>{f?.message || d.body || ''}</div></div></div>
              : <div className="card"><h2>Inbound email</h2><p className="sm" style={{ margin: '0 0 6px' }}><B>{d.subject || '(no subject)'}</B><br /><span className="mute">From {d.from?.name || ''} {d.from?.email ? `<${d.from.email}>` : ''}</span></p><div className="mail">{d.body || ''}</div></div>}

            <div className="card"><h2>Priority score</h2>
              {s.parts.map(p => <div className="sb" key={p[0]}><span>{p[0]}</span><u><s style={{ width: `${p[1] / p[2] * 100}%` }} /></u><span className="sm mute">{p[1]}/{p[2]}</span></div>)}
              <label className="f" style={{ marginTop: 10 }}>Tier<select value={d.tierOverride || ''} onChange={e => save({ tierOverride: e.target.value })}><Opts arr={['1', '2', '3']} blank="Automatic" /></select></label>
              <h2 style={{ marginTop: 12 }}>Deal value</h2>
              <div className="f2"><div><div className="big">{inr(z.land)}</div><span className="sm mute">Land estimate, first campaign ({inr(S.dealMin)}–{inr(S.dealMax)} band)</span></div><div><div className="big">{inr(z.expand)}</div><span className="sm mute">Expand, {z.campaigns} campaigns a year</span></div></div>
              <p className="sm mute" style={{ margin: '6px 0 0' }}>Weighted: {inr(A * P / 100)} at {P}% for {d.stage}.</p>
              <div className="f2" style={{ marginTop: 10 }}>
                <label className="f">Deal amount, ₹ (blank uses the estimate)<Field type="number" min="0" value={+(d.amount || 0) > 0 ? d.amount : ''} onCommit={v => save({ amount: +v || 0 })} /></label>
                <label className="f">Expected close<Field type="date" value={closeOf(d)} onCommit={v => save({ closeDate: v })} /></label></div></div>

            <div className="card"><h2>Company</h2><div className="f2">
              <label className="f">Company<Field value={d.company} onCommit={v => save({ company: v.trim() || d.company })} /></label>
              <label className="f">Domain<Field value={d.domain} onCommit={v => save({ domain: v.trim() })} /></label>
              <label className="f"><span>Employees{d.verifiedAt && <> <span className="v">verified {fdate(d.verifiedAt)}</span></>}</span><Field type="number" min="0" value={d.employees || ''} onCommit={v => save({ employees: +v || 0 })} /></label>
              <label className="f">Industry<Field value={d.industry} onCommit={v => save({ industry: v })} /></label>
              <label className="f">HQ<Field value={d.hq} onCommit={v => save({ hq: v })} /></label>
              <label className="f">Delivery<select value={d.deployment || 'Not stated'} onChange={e => save({ deployment: e.target.value })}><Opts arr={DEPS} /></select></label></div>
              <label className="f">Martech and CRM systems<Field value={(d.systems || []).join(', ')} onCommit={v => save({ systems: list(v) })} /></label></div>

            <div className="card"><h2>Requirement</h2>
              <label className="f">Video use cases<Area rows={3} value={(d.useCases || []).join(', ')} onCommit={v => save({ useCases: list(v) })} /></label>
              <label className="f">Sender seniority<select value={d.seniority || 'manager'} onChange={e => save({ seniority: e.target.value })}>{Object.entries(SEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <div className="checks">{([['signals', 'timeline', 'Timeline given'], ['signals', 'replacing', 'Replacing a tool'], ['signals', 'security', 'Compliance or consent ask'], ['engagement', 'replied', 'They replied'], ['engagement', 'meeting', 'Meeting held'], ['engagement', 'more', 'Brought more people']] as const).map(([g, k, l]) => (
                <label key={k}><input type="checkbox" checked={!!(d[g] as Record<string, boolean> | undefined)?.[k]} onChange={e => save({ [g]: { ...(d[g] || {}), [k]: e.target.checked } })} />{l}</label>
              ))}</div></div>

            <div className="card"><h2>Buying committee</h2>
              {(d.stakeholders || []).length ? (d.stakeholders || []).map((p, i) => <div className="sh" key={i}><div><Av n={p.name} /> <B>{p.name}</B> <span className={p.verified ? 'v' : 'nv'}>{p.verified ? 'verified' : 'not verified'}</span><br />
                <span className="sm mute">{p.title || ''}{p.email ? ' · ' + p.email : ''}</span><br />
                <a className="sm" style={{ color: 'var(--blu)' }} target="_blank" rel="noopener" href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(p.name + ' ' + d.company)}`}>Find on LinkedIn</a></div>
                <select value={p.role || 'Unknown'} aria-label={`Role of ${p.name}`} onChange={e => save({ stakeholders: (d.stakeholders || []).map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })}><Opts arr={ROLES} /></select></div>)
                : <p className="mute sm">No contacts yet.</p>}
              <form className="f2" style={{ marginTop: 10 }} onSubmit={addContact}>
                <input placeholder="Name" aria-label="Name" value={sh.n} onChange={e => setSh({ ...sh, n: e.target.value })} />
                <input placeholder="Title" aria-label="Title" value={sh.t} onChange={e => setSh({ ...sh, t: e.target.value })} />
                <input placeholder="Email" aria-label="Email" style={{ marginTop: 8 }} value={sh.e} onChange={e => setSh({ ...sh, e: e.target.value })} />
                <button className="q" style={{ marginTop: 8 }}>Add contact</button></form></div>

            <div className="card"><h2>Owner and next step</h2><div className="f2">
              <label className="f">Account executive<select value={d.ae || ''} onChange={e => save({ ae: e.target.value })}><Opts arr={[...new Set([...AES(team), ...(d.ae ? [d.ae] : [])])]} blank="Unassigned" /></select></label>
              <label className="f">Solutions engineer<select value={d.fde || ''} onChange={e => save({ fde: e.target.value })}><Opts arr={[...new Set([...FDES(team), ...(d.fde ? [d.fde] : [])])]} blank="None" /></select></label>
              <label className="f">Next step<Field value={d.nextStep} onCommit={v => save({ nextStep: v })} /></label>
              <label className="f">Due<Field type="date" value={d.nextDate} onCommit={v => save({ nextDate: v })} /></label></div>
              <label className="f">Notes<Area rows={2} value={d.notes} onCommit={v => save({ notes: v })} /></label>
              <h2 style={{ marginTop: 6 }}>Activity</h2>
              <div className="tl">{TL.length ? TL.map((t, i) => <div key={i}><Av n={t.by} /> <B>{t.kind}</B> <span className="mute sm">{fdate(t.at)}{t.by ? ' · ' + t.by : ''}</span><br /><span className="sm">{t.note || ''}</span></div>) : <span className="mute sm">No activity yet.</span>}</div>
              <form className="f2" style={{ marginTop: 10 }} onSubmit={logTouch}>
                <select aria-label="Kind" value={tc.k} onChange={e => setTc({ ...tc, k: e.target.value })}><Opts arr={['Email', 'Call', 'Meeting', 'Note']} /></select>
                <input placeholder="What happened" aria-label="What happened" value={tc.n} onChange={e => setTc({ ...tc, n: e.target.value })} />
                <button className="q" style={{ marginTop: 8 }}>Log activity</button></form></div>
          </div>
          </fieldset>

          {st.acc('conversations') !== 'none' && <DealConversations d={d} />}

          <div className="card" id="d-dep" ref={depRef}><DepCard d={d} canEdit={dp} onSave={saveDep} onStart={() => save(newDeployment(d, deals))} /></div>

          <div className="card"><h2>Proven by TrueFan AI</h2>
            {(d.cases || []).filter(k => CASES[k]).length ? (d.cases || []).filter(k => CASES[k]).map(k => <div className="sh" style={{ gridTemplateColumns: '1fr' }} key={k}><div><B>{CASES[k][0]}</B> <span className="sm mute">· {CASES[k][1]}</span><br /><span className="sm">{CASES[k][2]}</span> <a className="sm" style={{ color: 'var(--blu)' }} target="_blank" rel="noopener" href={CASES[k][3]}>Read the case study</a></div></div>) : <p className="sm mute" style={{ margin: 0 }}>No matching TrueFan case study yet.</p>}
            <label className="f" style={{ marginTop: 10 }}>Add a case study<select value="" disabled={!de} onChange={e => { if (e.target.value) save({ cases: [...(d.cases || []), e.target.value] }); }}><option value="">Choose</option>{Object.entries(CASES).filter(([k]) => !(d.cases || []).includes(k)).map(([k, c]) => <option key={k} value={k}>{c[0]}</option>)}</select></label></div>
          <div className="card"><h2>Draft reply</h2>
            {streaming?.kind === 'reply' ? <textarea rows={9} readOnly value={streaming.text} aria-busy="true" aria-label="Draft reply (writing)" /> : <Area rows={9} disabled={!de} aria-label="Draft reply" value={d.draftReply} onCommit={v => save({ draftReply: v })} />}
            <div className="acts" style={{ marginTop: 8 }}>
              <CopyBtn text={streaming?.kind === 'reply' ? streaming.text : d.draftReply || ''} />
              <button className="q" disabled={!de || busy.gdraft} onClick={gmailDraft} title={gm?.connected ? 'Create a draft in Gmail' : 'Connect Gmail to save drafts'}>{gm?.connected ? 'Save as Gmail draft' : 'Save as Gmail draft (connect Gmail)'}</button>
              <span className="sm mute" style={{ alignSelf: 'center' }}>Nothing is sent: you review and send it yourself.</span></div></div>
          <div className="card"><h2>Draft proposal</h2>
            {streaming?.kind === 'proposal' ? <textarea rows={14} readOnly value={streaming.text} aria-busy="true" aria-label="Draft proposal (writing)" /> : <Area rows={14} disabled={!de} aria-label="Draft proposal" value={d.draftProposal} onCommit={v => save({ draftProposal: v })} />}
            <div className="acts" style={{ marginTop: 8 }}><CopyBtn text={streaming?.kind === 'proposal' ? streaming.text : d.draftProposal || ''} /></div></div>
        </div>
      </div>
      {confirm === 'remove' && <Confirm text={`Remove ${d.company} from the CRM?`} yes="Remove" onNo={() => setConfirm(null)} onYes={() => { setConfirm(null); removeDeal(d.id); }} />}
      {confirm === 'verify' && <Confirm yes="Verify" onNo={() => setConfirm(null)} onYes={verify}
        text={<>Verify {d.company} with Firecrawl? This <B>uses Firecrawl credits</B>: one company lookup for {d.domain} and up to {Math.min(9, (d.stakeholders || []).length)} people lookups. Lookups that find nothing are usually free.</>} />}
    </div>
  );
}

/** Email threads, meetings and calls recorded for this deal, newest first, plus logging a call by hand. */
function DealConversations({ d }: { d: Deal }) {
  const { team, canEdit, closePanel, putDeal, toast } = useStore();
  const [list, setList] = useState<ConvLite[] | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => { api.conversations({ dealId: d.id }).then(setList).catch(() => setList([])); }, [d.id]);
  const go = (id: string) => { closePanel(); location.hash = '#conversations/' + encodeURIComponent(id); };
  const canLog = canEdit('deals') || canEdit('conversations');
  return (
    <div className="card" id="d-conv"><h2>Conversations</h2>
      <p className="sm mute" style={{ margin: '-6px 0 8px' }}>Recorded from the team's Google accounts: email, Meet transcripts and calls.</p>
      {!list ? <p className="sm mute">Loading…</p> : !list.length ? <p className="sm mute" style={{ margin: 0 }}>Nothing recorded for this deal yet.</p>
        : <div className="cvdeal">{list.map(c => <ConvRow key={c.id} c={c} team={team} showDeal={false} onOpen={() => go(c.id)} />)}</div>}
      {canLog && (adding
        ? <LogCall dealId={d.id} onCancel={() => setAdding(false)} onDone={(c, nd) => { setList(l => [{ ...c, count: c.transcript?.length || 0 }, ...(l || [])]); putDeal(nd); setAdding(false); toast('Saved to the deal'); }} />
        : <button className="q" style={{ marginTop: 10 }} onClick={() => setAdding(true)}>Log a call</button>)}
    </div>
  );
}

function DepCard({ d, canEdit, onSave, onStart }: { d: Deal; canEdit: boolean; onSave: (p: Partial<Deployment>) => void; onStart: () => void }) {
  const p = d.dep;
  const [ni, setNi] = useState(''), [na, setNa] = useState(''), [no, setNo] = useState('Client');
  if (!p) return <><h2>Campaign delivery</h2><p className="sm mute" style={{ marginTop: 0 }}>No delivery plan yet. Start one to estimate effort, list data hookups and channels, consent and compliance, and the approvals needed before launch.</p>
    <button className="b" disabled={!canEdit} onClick={onStart}>Start delivery plan</button></>;
  const g = gate(d);
  return (
    <fieldset disabled={!canEdit} style={{ all: 'unset', display: 'block' }}>
      <h2>Campaign delivery</h2><p className="sm" style={{ margin: '-4px 0 10px' }}><span className={g[1]}>{g[0]}</span></p>
      <div className="f2">
        <label className="f">Stage<select value={p.stage} onChange={e => onSave({ stage: e.target.value })}><Opts arr={DSTAGES} /></select></label>
        <label className="f">Target launch<Field type="date" value={p.goLive} onCommit={v => onSave({ goLive: v })} /></label>
        <label className="f">Effort, days (estimate {effAuto(d)})<Field type="number" min="0" value={p.effortDays || ''} placeholder={String(effAuto(d))} onCommit={v => onSave({ effortDays: +v || null })} /></label>
        <label className="f">Hours logged<Field type="number" min="0" value={p.loggedHours || 0} onCommit={v => onSave({ loggedHours: +v || 0 })} /></label></div>
      <p className="sm mute" style={{ margin: '0 0 10px' }}>{Math.round(eff(d))} days estimated ({num(Math.round(eff(d) * 8))} hours) · {Math.round(remain(d))} days remaining</p>
      <h3 style={{ fontSize: 15, margin: '6px 0' }}>Data, channels and integrations</h3>
      {(p.integrations || []).map((x, i) => <div className="sh" key={i}><span>{x.name}</span><select value={x.status} aria-label={`${x.name} status`} onChange={e => onSave({ integrations: (p.integrations || []).map((y, j) => (j === i ? { ...y, status: e.target.value } : y)) })}><Opts arr={['Planned', 'In progress', 'Done', 'Blocked']} /></select></div>)}
      <form className="f2" style={{ margin: '8px 0 12px' }} onSubmit={e => { e.preventDefault(); if (!ni.trim()) return; onSave({ integrations: [...(p.integrations || []), { name: ni.trim(), status: 'Planned' }] }); setNi(''); }}>
        <input placeholder="Add one, e.g. WhatsApp via Gupshup" aria-label="System" value={ni} onChange={e => setNi(e.target.value)} /><button className="q">Add</button></form>
      <h3 style={{ fontSize: 15, margin: '6px 0' }}>Compliance checklist <span className="sm mute" style={{ fontWeight: 400 }}>confirm with legal counsel</span></h3>
      <Area rows={5} aria-label="Compliance checklist" value={(p.compliance || comp(d)).join('\n')} onCommit={v => onSave({ compliance: v.split('\n').map(x => x.trim()).filter(Boolean) })} />
      <h3 style={{ fontSize: 15, margin: '14px 0 6px' }}>Approvals before launch</h3>
      {(p.approvals || []).map((a, i) => <div className="sh" key={i}><div>{a.name}<br /><span className="sm mute">{a.owner}</span></div><select value={a.status} aria-label={a.name} onChange={e => onSave({ approvals: (p.approvals || []).map((y, j) => (j === i ? { ...y, status: e.target.value } : y)) })}><Opts arr={['Pending', 'Approved', 'Not needed']} /></select></div>)}
      <form className="f2" style={{ margin: '8px 0 12px' }} onSubmit={e => { e.preventDefault(); if (!na.trim()) return; onSave({ approvals: [...(p.approvals || []), { name: na.trim(), owner: no, status: 'Pending' }] }); setNa(''); }}>
        <input placeholder="Add an approval" aria-label="Approval" value={na} onChange={e => setNa(e.target.value)} />
        <select aria-label="Owner" value={no} onChange={e => setNo(e.target.value)}><Opts arr={['Client', 'TrueFan', 'Both']} /></select>
        <button className="q" style={{ marginTop: 8 }}>Add approval</button></form>
      <label className="f">Risks and notes<Area rows={2} value={p.risks} onCommit={v => onSave({ risks: v })} /></label>
    </fieldset>
  );
}
