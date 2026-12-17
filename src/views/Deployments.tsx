import { useState } from 'react';
import { book30, CAP, comp, depActive, depLive, DSTAGES, eff, fdate, FDE_TEAM, FDES, gate, isOpen, num, remain, today } from '../../shared/logic';
import { useStore } from '../store';
import { Av, B, Guide, Kpis, useOpen, type KpiT } from '../ui';
import { ACCOUNTS } from '../../shared/accounts';

const ORDER = { 'st-bl': 0, 'st-wt': 1, 'st-ok': 2 } as const;

export default function Deployments() {
  const { deals, team } = useStore();
  const open$ = useOpen();
  const [f, setF] = useState('');
  const deps = deals.filter(depActive), ds = deps.filter(d => !f || d.fde === f);
  const blocked = ds.filter(d => gate(d)[1] === 'st-bl'), pend = ds.reduce((a, d) => a + gate(d)[2], 0), rem = ds.filter(d => !depLive(d)).reduce((a, d) => a + remain(d), 0);
  const nxt = ds.filter(d => !depLive(d) && d.dep!.goLive).sort((a, b) => (a.dep!.goLive! < b.dep!.goLive! ? -1 : 1))[0];
  const loads = FDE_TEAM.map(p => deps.filter(d => d.fde === p.n && !depLive(d)).reduce((a, d) => a + book30(d), 0)), over = FDE_TEAM.filter((_p, i) => Math.round(loads[i]) > CAP);
  const overTxt = over.map(p => p.n).join(', ');
  const lead = blocked.length
    ? `${blocked.length} campaign${blocked.length > 1 ? 's are' : ' is'} blocked on approvals or dates before launch${over.length ? `, and ${overTxt} ${over.length > 1 ? 'are' : 'is'} over capacity` : ''}.`
    : over.length ? `${overTxt} ${over.length > 1 ? 'are' : 'is'} over capacity for the next 30 days; rebalance before new pilots.` : 'All campaigns are on track.';
  const K: KpiT[] = [[ds.length, 'Campaigns in delivery', `${ds.filter(d => d.stage === 'Won').length} paid, ${ds.filter(d => d.stage !== 'Won').length} in pilot or pre-sale`],
    [Math.round(rem) + ' days', 'Effort remaining', `about ${num(Math.round(rem * 8))} delivery hours`], [pend, 'Approvals pending', 'before launch'],
    [nxt ? fdate(nxt.dep!.goLive) : '–', 'Next launch', nxt ? nxt.company : ''], [blocked.length, 'Blocked', 'approvals or dates', blocked.length ? 'hot' : '']];
  const active = FDES(team);
  const rows = ds.slice().sort((a, b) => ORDER[gate(a)[1]] - ORDER[gate(b)[1]] || ((a.dep!.goLive || '9') < (b.dep!.goLive || '9') ? -1 : 1));

  return (
    <section className="view on" id="v-deployments">
      <div className="vh"><div><h1>Campaign delivery</h1><p className="mute" style={{ margin: '6px 0 0' }}>{lead}</p></div>
        <div className="dfil"><label className="sm mute" htmlFor="dp-f">Solutions engineer</label><select id="dp-f" value={f} onChange={e => setF(e.target.value)}><option value="">All solutions engineers</option>{FDE_TEAM.map(p => <option key={p.n} value={p.n}>{p.full}</option>)}</select></div></div>
      <div className="dk"><Kpis k={K} /></div>
      <h2 style={{ fontSize: 17, margin: '22px 0 10px' }}>Solutions engineers</h2>
      <div className="roster">{FDE_TEAM.map((p, i) => [p, i] as const).filter(([p]) => active.includes(p.n)).map(([p, i]) => {
        const mine = deps.filter(d => d.fde === p.n), all = deals.filter(d => (d.fde === p.n && isOpen(d)) || (d.fde === p.n && d.stage === 'Won')), l = loads[i], pc = Math.min(100, l / CAP * 100);
        const nx = mine.filter(d => !depLive(d) && d.dep!.goLive).sort((a, b) => (a.dep!.goLive! < b.dep!.goLive! ? -1 : 1))[0];
        const ov = Math.round(l) > CAP;
        return <div className="card fde" key={p.n}>
          <div className="nm"><Av n={p.n} /><div><B>{p.full}</B><br /><span className="sm mute">{p.focus}</span></div></div>
          <div className="sm"><B>{all.length}</B> deals · <B>{mine.length}</B> campaigns</div>
          <div className="sm mute">{[...new Set(all.map(d => d.company))].join(', ') || 'No accounts yet'}</div>
          <div><div className="cap" role="meter" aria-valuemin={0} aria-valuemax={CAP} aria-valuenow={Math.round(l)} aria-label={`${p.full} capacity`}><s className={ov ? 'ov' : l > CAP * .8 ? 'hi' : ''} style={{ width: `${pc}%` }} /></div>
            <span className={`sm ${ov ? 'late' : 'mute'}`}>{Math.round(l)} of {CAP} days booked in the next 30{ov ? ', over capacity' : ''}</span></div>
          <div className="sm">{nx ? <>Next launch: <span {...open$(nx.id, true)} style={{ textDecoration: 'underline' }}>{nx.company}</span>, {fdate(nx.dep!.goLive)}</> : <span className="mute">No launch scheduled</span>}</div>
        </div>;
      })}</div>
      {!deps.length && <div style={{ marginTop: 16 }}><Guide title="No campaigns in delivery yet">
        <p style={{ marginTop: 0 }}>A deal appears here once it reaches <b style={{ fontWeight: 500 }}>Pilot campaign</b> or <b style={{ fontWeight: 500 }}>Won</b>. Its delivery card then tracks the brief, script and consent, the shoot or avatar, data and integration, QA and approvals, launch and scale-up, plus the compliance checks for the client's sector. Move an expansion play forward on the Deals board to start one.</p>
        <p className="mute">For scoping, these are campaigns TrueFan has already delivered:</p>
        {ACCOUNTS.flatMap(a => a.campaigns.filter(c => c.source === 'Case study').slice(0, 1).map(c => ({ a, c }))).slice(0, 8).map(({ a, c }) => <div key={a.id} className="li"><div><B>{a.name}</B> <span className="mute">· {c.title}</span><br /><span>{c.stats.join(' · ')}</span></div><a href={c.url} target="_blank" rel="noreferrer">Case study ↗</a></div>)}
      </Guide></div>}
      <h2 style={{ fontSize: 17, margin: '22px 0 10px' }}>Campaigns by delivery stage</h2>
      <div className="flow">{DSTAGES.map(s => { const n = ds.filter(d => d.dep!.stage === s).length; return <div key={s} className={n ? 'on' : ''}><b>{n}</b>{s}</div>; })}</div>
      <div className="card" style={{ padding: '6px 10px' }}><div className="scroll"><table className="stack">
        <thead><tr><th>Account</th><th>Solutions engineer</th><th>Stage</th><th>Effort</th><th>Data and channels</th><th>Compliance</th><th>Approvals</th><th>Launch</th><th>Status</th></tr></thead>
        <tbody>{rows.map(d => {
          const p = d.dep!, si = DSTAGES.indexOf(p.stage), g = gate(d), ints = p.integrations || [], ap = (p.approvals || []).filter(a => a.status !== 'Not needed'), ok = ap.filter(a => a.status === 'Approved').length, cp = p.compliance || comp(d);
          return <tr key={d.id} {...open$(d.id, true)}>
            <td><B>{d.company}</B><br /><span className="sm mute">{d.industry || ''} · {d.deployment || ''}</span></td>
            <td><Av n={d.fde} /> <span className="sm">{d.fde || 'Unassigned'}</span></td>
            <td className="sm">{p.stage}<div className="dots">{DSTAGES.map((s, i) => <i key={s} className={i < si ? 'd' : i === si ? 'c' : ''} />)}</div></td>
            <td className="sm">{Math.round(eff(d))} days<br /><span className="mute">{num(p.loggedHours || 0)} h logged</span></td>
            <td className="sm">{ints.filter(x => x.status === 'Done').length}/{ints.length} done<br /><span className="mute">{ints.map(x => x.name).slice(0, 3).join(', ')}</span></td>
            <td className="sm">{cp.length} items<br /><span className="mute">{cp.map(x => x.split(/[:(]/)[0].trim()).filter(x => !/^DPDP/.test(x)).slice(0, 2).join(', ') || 'DPDP'}</span></td>
            <td className="sm">{ok}/{ap.length} approved{ap.length - ok ? <><br /><span className="mute">{ap.filter(a => a.status === 'Pending').map(a => a.name).slice(0, 2).join(', ')}</span></> : null}</td>
            <td className={`sm ${p.goLive && p.goLive < today() && !depLive(d) ? 'late' : ''}`}>{fdate(p.goLive) || '–'}</td>
            <td className={`sm ${g[1]}`}>{g[0]}</td>
          </tr>;
        })}</tbody></table></div></div>
      <p className="disc">Compliance items are a starting checklist drawn from each client's industry and delivery choice, not legal advice. Confirm every item with TrueFan's legal counsel and the client's compliance team before go-live.</p>
    </section>
  );
}
