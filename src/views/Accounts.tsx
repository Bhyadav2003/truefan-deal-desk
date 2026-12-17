/* Accounts and health: TrueFan AI's real client accounts (from truefan.ai), what each has bought,
   the whitespace left, and cross-sell / upsell plays with proof, plus the team's health inputs. */
import { useMemo, useState } from 'react';
import { ACC_MAP, ACCOUNTS, AREA_NAME, AREAS, covered, health, oppsFor, oppValue, REF, SENTIMENTS, type Account, type Area, type Opp } from '../../shared/accounts';
import { AES, fdate, inr, isOpen, uid } from '../../shared/logic';
import type { AccountState, Deal, LoggedCampaign } from '../../shared/types';
import { api } from '../api';
import { accDeals, oppState, useAccountStates } from './Portfolio';
import { useStore } from '../store';
import { Area as TextArea, B, Field, Kpis, Opts, type KpiT } from '../ui';

const SECTORS: [string, string][] = [['', 'All industries'], ['bfsi', 'BFSI and fintech'], ['consumer-internet', 'Consumer internet'], ['travel', 'Travel and hospitality'], ['retail', 'Retail and consumer brands'], ['health', 'Healthcare and pharma'], ['auto-industrial', 'Auto, industrial and channel'], ['education', 'Education'], ['media', 'Media'], ['real-estate', 'Real estate'], ['enterprise', 'Technology'], ['other', 'Other']];

function HealthChip({ band, score }: { band: string; score: number }) {
  return <span className={`hc ${band === 'Healthy' ? 'ok' : band === 'Watch' ? 'wt' : band === 'At risk' ? 'rk' : 'ni'}`} title="Public evidence plus your team's inputs">{band} · {score}</span>;
}

export default function Accounts({ selected }: { selected?: string }) {
  const a = selected ? ACC_MAP.get(selected) : undefined;
  const data = useAccountStates();
  return a ? <AccountView a={a} {...data} /> : <Portfolio {...data} />;
}

function Portfolio({ st }: ReturnType<typeof useAccountStates>) {
  const { deals, S } = useStore();
  const [q, setQ] = useState(''), [sec, setSec] = useState(''), [hb, setHb] = useState('');
  const rows = useMemo(() => ACCOUNTS.map(a => {
    const s = st[a.id], ad = accDeals(a, deals), opps = oppsFor(a, s);
    const open = opps.filter(o => oppState(a, o, s, deals).label === 'Open');
    return { a, s, cov: covered(a, s), opps, open, value: open.reduce((t, o) => t + oppValue(o, S), 0), h: health(a, s, ad.filter(isOpen).length), pipe: ad.filter(isOpen).length };
  }), [st, deals, S]);
  const v = q.trim().toLowerCase();
  const shown = rows.filter(r => (!v || r.a.name.toLowerCase().includes(v) || r.a.industry.toLowerCase().includes(v)) && (!sec || r.a.sector === sec) && (!hb || r.h.band === hb));
  const k: KpiT[] = [
    [rows.length, 'TrueFan accounts', 'from published case studies and truefan.ai'],
    [rows.reduce((t, r) => t + r.open.length, 0), 'Open cross-sell and upsell plays', 'each with proof from a delivered campaign'],
    [inr(rows.reduce((t, r) => t + r.value, 0)), 'Expansion potential', `valued in the ${inr(S.dealMin)}–${inr(S.dealMax)} deal band`, 'acc'],
    [rows.reduce((t, r) => t + r.pipe, 0), 'Expansion deals in pipeline', 'created from this screen'],
    [rows.filter(r => r.h.band === 'At risk').length, 'At risk', `${rows.filter(r => r.h.band === 'No input yet').length} more have no team input yet`, 'hot'],
  ];
  return (
    <section className="view on" id="v-accounts">
      <div className="vh"><div><h1>Accounts and health</h1><p className="mute" style={{ margin: '6px 0 0', maxWidth: 760 }}>Every account and campaign here is from TrueFan AI's published case studies and truefan.ai, linked to its source. See what each client has already done with TrueFan, where the whitespace is, and the next cross-sell or upsell to pitch.</p></div></div>
      <Kpis k={k} />
      <div className="card" style={{ marginTop: 16 }}>
        <div className="acf">
          <input type="search" placeholder="Search accounts or industries" aria-label="Search accounts" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="Industry" value={sec} onChange={e => setSec(e.target.value)}>{SECTORS.map(([k2, l]) => <option key={k2} value={k2}>{l}</option>)}</select>
          <select aria-label="Health" value={hb} onChange={e => setHb(e.target.value)}><Opts arr={['Healthy', 'Watch', 'At risk', 'No input yet']} blank="Any health" /></select>
        </div>
        <p className="sm mute acl"><span className="wx dn">✓</span> already done with TrueFan <span className="wx op">+</span> opportunity <span className="wx" /> not yet mapped</p>
        <div className="scroll"><table className="acm">
          <thead><tr><th>Account</th><th>Health</th>{AREAS.map(([id, n, s]) => <th key={id} className="c" title={n}>{s}</th>)}<th>Plays</th><th>Potential</th></tr></thead>
          <tbody>{shown.map(r => <tr key={r.a.id} className="rl" tabIndex={0} role="link" onClick={() => { location.hash = '#accounts/' + r.a.id; }} onKeyDown={e => { if (e.key === 'Enter') location.hash = '#accounts/' + r.a.id; }}>
            <td><B>{r.a.name}</B>{r.a.status === 'Named by your team' && <span className="chip smp">named by team</span>}<br /><span className="sm mute">{r.a.industry || 'Industry not stated'} · {r.a.campaigns.length + (r.s?.logged?.length || 0)} campaign{r.a.campaigns.length + (r.s?.logged?.length || 0) === 1 ? '' : 's'}</span></td>
            <td><HealthChip band={r.h.band} score={r.h.score} /></td>
            {AREAS.map(([id, n]) => { const dn = r.cov.has(id), op = r.open.some(o => o.area === id); return <td key={id} className="c"><span className={`wx${dn ? ' dn' : op ? ' op' : ''}`} title={`${n}: ${dn ? 'done' : op ? 'opportunity' : 'not mapped'}`}>{dn ? '✓' : op ? '+' : ''}</span></td>; })}
            <td>{r.open.length}{r.pipe ? <span className="sm mute"> · {r.pipe} in pipeline</span> : null}</td><td>{inr(r.value)}</td>
          </tr>)}</tbody></table></div>
        {!shown.length && <p className="mute">No accounts match.</p>}
      </div>
    </section>
  );
}

function AccountView({ a, st, patch }: { a: Account } & ReturnType<typeof useAccountStates>) {
  const { deals, S, team, canEdit, putDeal, openPanel, toast } = useStore();
  const ed = canEdit('accounts');
  const s = st[a.id];
  const ad = accDeals(a, deals);
  const h = health(a, s, ad.filter(isOpen).length);
  const cov = covered(a, s), opps = oppsFor(a, s);
  const [busy, setBusy] = useState('');
  const [lg, setLg] = useState<{ title: string; at: string; areas: Area[]; note: string }>({ title: '', at: '', areas: [], note: '' });

  async function toPipe(o: Opp) {
    setBusy(o.id);
    try { const d = await api.accountDeal(a.id, o.id); putDeal(d); toast(`${d.code} added to the pipeline as Qualified, ${inr(+(d.amount || 0))}`); openPanel(d.id); }
    catch (e) { toast((e as Error).message); } finally { setBusy(''); }
  }
  const dismiss = (o: Opp, on: boolean) => patch(a.id, { dismissed: on ? [...new Set([...(s?.dismissed || []), o.id])] : (s?.dismissed || []).filter(x => x !== o.id) });
  function addLog() {
    if (!lg.title.trim()) return toast('Give the campaign a title');
    const c: LoggedCampaign = { id: uid('lc'), title: lg.title.trim(), at: lg.at || undefined, areas: lg.areas, note: lg.note.trim() || undefined };
    patch(a.id, { logged: [...(s?.logged || []), c] }); setLg({ title: '', at: '', areas: [], note: '' });
  }
  const sorted = [...opps].sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'Upsell' ? -1 : 1));
  const openV = opps.filter(o => oppState(a, o, s, deals).label === 'Open').reduce((t, o) => t + oppValue(o, S), 0);

  return (
    <section className="view on" id="v-account">
      <p className="sm" style={{ margin: '0 0 10px' }}><a href="#accounts">← All accounts</a></p>
      <div className="vh"><div><h1>{a.name}</h1><p className="mute" style={{ margin: '6px 0 0' }}>{a.industry || 'Industry not stated'} · {a.status} · {a.campaigns.length} published campaign{a.campaigns.length === 1 ? '' : 's'}{s?.logged?.length ? ` · ${s.logged.length} logged by your team` : ''}</p></div>
        <div style={{ textAlign: 'right' }}><div className="big" style={{ color: '#fff' }}>{inr(openV)}</div><span className="sm mute">open expansion potential</span></div></div>
      {a.note && <div className="card note"><p className="sm" style={{ margin: 0 }}>{a.note}</p></div>}
      <div className="acg">
        <div className="acmain">
          <div className="card"><h2>What {a.name} has done with TrueFan</h2>
            {!a.campaigns.length && !s?.logged?.length && <p className="sm mute">No published campaigns. Log the real ones on the right so the whitespace and health are accurate.</p>}
            <ol className="tl">{a.campaigns.map(c => <li key={c.title}>
              <div><B>{c.title}</B>{c.year ? <span className="sm mute"> · {c.year}</span> : null}</div>
              <p className="sm" style={{ margin: '4px 0 6px' }}>{c.what}</p>
              <div className="stl">{c.stats.map(x => <span key={x} className="chip st">{x}</span>)}{c.areas.map(x => <span key={x} className="chip ar">{AREAS.find(r => r[0] === x)![2]}</span>)}</div>
              <a className="sm" href={c.url} target="_blank" rel="noreferrer">{c.source === 'Case study' ? 'Read the case study' : 'See it on truefan.ai'} ↗</a>
            </li>)}
            {(s?.logged || []).map(c => <li key={c.id} className="lg">
              <div><B>{c.title}</B><span className="sm mute"> · logged by your team{c.at ? ' · ' + fdate(c.at) : ''}</span></div>
              {c.note && <p className="sm" style={{ margin: '4px 0 6px' }}>{c.note}</p>}
              <div className="stl">{c.areas.map(x => <span key={x} className="chip ar">{AREAS.find(r => r[0] === x)?.[2] || x}</span>)}</div>
              {ed && <button className="q sm" onClick={() => patch(a.id, { logged: (s?.logged || []).filter(x => x.id !== c.id) })}>Remove</button>}
            </li>)}</ol>
          </div>

          <div className="card"><h2>Whitespace</h2><p className="sm mute" style={{ marginTop: -6 }}>The 8 ways TrueFan clients use AI video. Green is done; violet is where to grow.</p>
            <div className="ws">{AREAS.map(([id, n]) => { const op = opps.find(o => o.area === id && oppState(a, o, s, deals).label !== 'Dismissed'); return (
              <div key={id} className={`wt ${cov.has(id) ? 'dn' : op ? 'op' : ''}`}><b>{n}</b><span className="sm">{cov.has(id) ? 'Done with TrueFan' + (op ? ' · more to sell: ' + op.title : '') : op ? op.title : 'Not mapped yet'}</span></div>); })}</div>
          </div>

          <div className="card"><h2>Cross-sell and upsell plays</h2>
            <p className="sm mute" style={{ marginTop: -6 }}>{opps.some(o => o.tailored) ? (a.campaigns.length ? 'Written for this account from its campaign history.' : "Written for this account from TrueFan's industry playbook.") : "Suggested from TrueFan's industry playbooks and this account's whitespace."} Upsell means more of what they already buy; cross-sell is a new use case. Each play is valued in the {inr(S.dealMin)}–{inr(S.dealMax)} band.</p>
            {sorted.map(o => { const os = oppState(a, o, s, deals); return (
              <div key={o.id} className={`opp${os.label === 'Dismissed' ? ' off' : ''}`} id={'opp-' + o.id}>
                <div className="oh"><span className={`chip ${o.kind === 'Upsell' ? 'up' : 'xs'}`}>{o.kind}</span><span className="sm mute">{AREA_NAME[o.area]}</span><span className="ov">{inr(oppValue(o, S))}</span></div>
                <h3>{o.title}</h3>
                <ul className="sm">{o.useCase.map(u => <li key={u}>{u}</li>)}</ul>
                <p className="sm"><b style={{ fontWeight: 500 }}>Why now:</b> {o.why}</p>
                <p className="sm pf"><span className="mute">Proof to share:</span> {o.proof.map(k => REF[k]).filter(Boolean).map(([l, u]) => <a key={l} href={u} target="_blank" rel="noreferrer">{l} ↗</a>)}</p>
                <div className="oa">
                  {os.deal ? <button className="q" onClick={() => openPanel(os.deal!.id)}>{os.label}: {os.deal.code} · {os.deal.stage}</button>
                    : os.label === 'Dismissed' ? (ed && <button className="q" onClick={() => dismiss(o, false)}>Restore</button>)
                    : ed ? <><button className="b" disabled={busy === o.id} onClick={() => toPipe(o)}>{busy === o.id ? 'Adding…' : 'Add to pipeline'}</button><button className="q" onClick={() => dismiss(o, true)}>Not a fit</button></>
                    : <span className="sm mute">View only</span>}
                </div>
              </div>); })}
          </div>
        </div>

        <div className="acside">
          <div className="card"><h2>Health</h2>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}><div className="big">{h.score}</div><HealthChip band={h.band} score={h.score} /></div>
            <div style={{ marginTop: 10 }}>{h.parts.map(([l, v, m]) => <div key={l} className="hp"><span className="sm">{l}</span><u><s style={{ width: `${(v / m) * 100}%` }} /></u><em className="sm">{v}/{m}</em></div>)}</div>
            {h.flags.length > 0 && <ul className="sm flags">{h.flags.map(f => <li key={f}>{f}</li>)}</ul>}
            <p className="sm mute" style={{ marginBottom: 0 }}>Half of the score is public evidence (campaigns and breadth on truefan.ai), half is your team's inputs below. It is not product-usage data.</p>
          </div>
          <div className="card as1"><h2>Account team inputs</h2>
            <label>Account owner<select disabled={!ed} value={s?.owner || ''} onChange={e => patch(a.id, { owner: e.target.value })}><Opts arr={[...new Set([...AES(team), ...team.filter(m => m.role === 'Sales leader').map(m => m.name.split(' ')[0]), ...(s?.owner ? [s.owner] : [])])]} blank="Unassigned" /></select></label>
            <label>Client sentiment<select disabled={!ed} value={s?.sentiment || ''} onChange={e => patch(a.id, { sentiment: e.target.value })}><Opts arr={SENTIMENTS} blank="Not logged" /></select></label>
            <label>Last contact<Field type="date" disabled={!ed} value={s?.lastContact || ''} onCommit={v => patch(a.id, { lastContact: v })} /></label>
            <label>Renewal or next campaign due<Field type="date" disabled={!ed} value={s?.renewal || ''} onCommit={v => patch(a.id, { renewal: v })} /></label>
            <label>Notes<TextArea rows={3} disabled={!ed} value={s?.notes || ''} onCommit={v => patch(a.id, { notes: v })} /></label>
          </div>
          {ed && <div className="card as1"><h2>Log a campaign</h2><p className="sm mute" style={{ marginTop: -6 }}>For work that is not on truefan.ai. It counts toward health and whitespace.</p>
            <label>Title<input value={lg.title} onChange={e => setLg({ ...lg, title: e.target.value })} placeholder="e.g. Diwali 2025 greetings" /></label>
            <label>Date<input type="date" value={lg.at} onChange={e => setLg({ ...lg, at: e.target.value })} /></label>
            <fieldset className="ars"><legend className="sm">Solution areas</legend>{AREAS.map(([id, , sh]) => <label key={id} className="sm"><input type="checkbox" checked={lg.areas.includes(id)} onChange={e => setLg({ ...lg, areas: e.target.checked ? [...lg.areas, id] : lg.areas.filter(x => x !== id) })} />{sh}</label>)}</fieldset>
            <label>Results or notes<textarea rows={2} value={lg.note} onChange={e => setLg({ ...lg, note: e.target.value })} /></label>
            <button className="b" onClick={addLog}>Log campaign</button>
          </div>}
          <div className="card"><h2>Pipeline for {a.name}</h2>
            {ad.length ? ad.map(d => <div key={d.id} className="li rl" tabIndex={0} role="button" onClick={() => openPanel(d.id)} onKeyDown={e => { if (e.key === 'Enter') openPanel(d.id); }}><div><B>{d.useCases?.[0] || d.subject || d.company}</B><br /><span className="sm mute">{d.code} · {d.stage}</span></div><span className="sm">{inr(+(d.amount || 0))}</span></div>)
              : <p className="sm mute" style={{ margin: 0 }}>No deals yet. Add a play to the pipeline.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
