import { useState } from 'react';
import { amt, band, BOARD, closeOf, days, depActive, fdate, gate, hrs, inr, isOpen, now, prob, score, sla, SRCN, stalled, today, AES, FDES } from '../../shared/logic';
import type { Deal } from '../../shared/types';
import { useStore } from '../store';
import { PortfolioDash } from './Portfolio';
import { Av, B, Fr, Kpis, SrcChip, TierChip, useOpen, type KpiT } from '../ui';

export default function Dashboard() {
  const { deals, S, team, loaded } = useStore();
  const open$ = useOpen();
  const [own, setOwn] = useState('');
  const people = [...AES(team), ...FDES(team)];
  const A = (d: Deal) => amt(d, S), P = (st: string) => prob(st, S);

  const all = deals.filter(d => !own || d.ae === own || d.fde === own), open = all.filter(isOpen);
  const dateLine = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const head = (title: string) => (
    <div className="vh"><div><p className="mute sm" style={{ margin: '0 0 6px' }}>{dateLine}</p><h1>{title}</h1></div>
      <div className="dfil"><label className="sm mute" htmlFor="d-own">Owner</label>
        <select id="d-own" value={own} onChange={e => setOwn(e.target.value)}><option value="">Everyone</option>{people.map(p => <option key={p}>{p}</option>)}</select></div></div>
  );
  if (!all.length) return <section className="view on" id="v-dashboard">{head(loaded ? (own ? `No deals for ${own} yet` : 'No deals in the pipeline yet') : 'Loading…')}{loaded && <PortfolioDash />}</section>;

  const waiting = all.filter(d => !d.firstReplyAt && d.stage !== 'Lost'), w1 = waiting.filter(d => score(d).tier === 1);
  const breach = waiting.filter(d => hrs(d.receivedAt, now()) > sla(score(d).tier)), st = all.filter(stalled);
  const rt = all.filter(d => d.firstReplyAt).map(d => hrs(d.receivedAt, d.firstReplyAt!)).sort((a, b) => a - b), med = rt.length ? rt[Math.floor((rt.length - 1) / 2)] : 0;
  const pipe = open.reduce((a, d) => a + A(d), 0), wtd = open.reduce((a, d) => a + A(d) * P(d.stage) / 100, 0);
  const won = all.filter(d => d.stage === 'Won'), lost = all.filter(d => d.stage === 'Lost');
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const wonM = won.filter(d => new Date(d.wonAt || d.updatedAt || 0) >= m0).reduce((a, d) => a + A(d), 0);
  const wk = all.filter(d => SRCN(d) !== 'Account expansion' && (days(d.receivedAt) as number) < 7).length;
  const title = w1.length ? `${w1.length} Tier 1 ${w1.length > 1 ? 'deals need' : 'deal needs'} a first reply now`
    : breach.length ? `${breach.length} inbound ${breach.length > 1 ? 'emails are' : 'email is'} past the reply target`
    : st.length ? `${inr(st.reduce((a, d) => a + A(d), 0))} of pipeline has stalled`
    : `${inr(wtd)} weighted pipeline, all inbound answered`;
  const K: KpiT[] = [[inr(pipe), 'Open pipeline', `${open.length} open deals`, 'acc'], [inr(wtd), 'Weighted forecast', 'value × stage probability'], [inr(wonM), 'Won this month', `${won.length} won in total`],
    [won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) + '%' : '–', 'Win rate', `${won.length} won, ${lost.length} lost`],
    [med ? med.toFixed(1) + ' h' : '–', 'Median first reply', 'target 2 h for Tier 1'], [waiting.length, 'Awaiting reply', `${wk} new this week`, waiting.length ? 'hot' : '']];

  // pipeline by stage
  const fs = BOARD.map(s => { const ds = all.filter(d => d.stage === s); const v = ds.reduce((a, d) => a + A(d), 0); return [s, ds.length, v, v * P(s) / 100] as const; });
  const fm = Math.max(1, ...fs.map(f => f[2]));

  // speed to first reply: piecewise scale 0/2/8/24/48 h
  const KN = [0, 2, 8, 24, 48], X = (h: number) => { h = Math.max(0, Math.min(h, 48)); let i = 0; while (i < 3 && h > KN[i + 1]) i++; return (i + (h - KN[i]) / (KN[i + 1] - KN[i])) * 25; }, lanes: Record<number, number> = {};
  const dots = all.filter(d => d.stage !== 'Lost' && SRCN(d) !== 'Account expansion').map(d => {
    const w = !d.firstReplyAt, hh = w ? hrs(d.receivedAt, now()) : hrs(d.receivedAt, d.firstReplyAt!), t = score(d).tier, k = Math.round(X(hh) / 3);
    lanes[k] = (lanes[k] || 0) + 1;
    const label = `${d.company}: ${w ? 'waiting ' + hh.toFixed(1) + ' h' : 'replied in ' + hh.toFixed(1) + ' h'}`;
    return <button key={d.id} style={{ left: `${X(hh)}%`, top: `${102 - 18 * (lanes[k] - 1)}px` }} title={label}
      aria-label={`${d.company}, ${w ? 'waiting' : 'replied in'} ${hh.toFixed(1)} hours`} {...open$(d.id, false, `pt ${w ? 'w ' : ''}r${t}`)} />;
  });

  // forecast by close month
  const months = [0, 1, 2, 3].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); return [d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), d.toLocaleDateString('en-IN', { month: 'short' })]; });
  const fv = months.map(([k, l], i) => [l, open.filter(d => { const c = closeOf(d).slice(0, 7); return i === 0 ? c <= k : i === 3 ? c >= k : c === k; }).reduce((a, d) => a + A(d) * P(d.stage) / 100, 0)] as const);
  const fvm = Math.max(1, ...fv.map(f => f[1]));
  // weekly inbound
  const wv = [5, 4, 3, 2, 1, 0].map(i => { const n = all.filter(d => { if (SRCN(d) === 'Account expansion') return false; const a = days(d.receivedAt) as number; return a >= i * 7 && a < i * 7 + 7; }).length; return [i === 0 ? 'This wk' : i + ' wk ago', n] as const; });
  const wvm = Math.max(1, ...wv.map(w => w[1]));
  // owners
  const ow: Record<string, [number, number]> = {}; open.forEach(d => { const k = d.ae || 'Unassigned'; ow[k] = ow[k] || [0, 0]; ow[k][0]++; ow[k][1] += A(d); });
  const oe = Object.entries(ow).sort((a, b) => b[1][1] - a[1][1]), om = Math.max(1, ...oe.map(o => o[1][1]));
  // push
  const push = open.filter(d => d.stage !== 'New inbound').map(d => ({ d, s: score(d) })).sort((a, b) => a.s.tier - b.s.tier || A(b.d) - A(a.d)).slice(0, 5);
  // attention
  const at: [Deal, string][] = [...waiting.map(d => [d, `${hrs(d.receivedAt, now()) > sla(score(d).tier) ? 'Past reply target' : 'Awaiting first reply'} · ${hrs(d.receivedAt, now()).toFixed(1)} h`] as [Deal, string]),
    ...st.map(d => [d, `Stalled · ${days(d.lastTouchAt || d.receivedAt)} days quiet${d.nextDate && d.nextDate < today() ? ', step overdue' : ''}`] as [Deal, string])];
  // feed
  const fe = all.flatMap(d => (d.touches || []).map(t => ({ ...t, d }))).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 7);
  // uses + sizes
  const uc: Record<string, number> = {}; all.forEach(d => (d.useCases || []).forEach(u => { uc[u] = (uc[u] || 0) + 1; }));
  const ue = Object.entries(uc).sort((a, b) => b[1] - a[1]).slice(0, 7), um = Math.max(1, ...ue.map(u => u[1]));
  const bands = ['5,000+', '1,001–5,000', '201–1,000', '51–200', '1–50', 'Unknown'].map(b => [b, all.filter(d => SRCN(d) !== 'Account expansion' && band(+(d.employees || 0)) === b).length] as const).filter(b => b[1]), bm = Math.max(1, ...bands.map(b => b[1]));
  const dp = deals.filter(d => depActive(d) && (!own || d.fde === own || d.ae === own)).map(d => ({ d, g: gate(d) })).sort((a, b) => (a.g[1] < b.g[1] ? -1 : 1)).slice(0, 5);

  return (
    <section className="view on" id="v-dashboard">
      {head(title)}
      <Kpis k={K} />
      <div className="lead">
        <div className="card"><h2>Pipeline by stage</h2><div className="fun">{fs.map(f => <Fr key={f[0]} label={f[0]} w={f[2] / fm * 100} w2={f[3] / fm * 100} right={`${f[1]} · ${inr(f[2])}`} />)}</div>
          <p className="sm mute" style={{ margin: '10px 0 0' }}>Bar length is deal value. Light bar is the open value, dark is weighted by stage probability.</p></div>
        <div className="card"><h2>Speed to first reply</h2><p className="sm mute" style={{ margin: '-6px 0 0' }}>{dots.length ? 'Each dot is an inbound deal. Click one to open it.' : 'No inbound emails or website leads yet. Account expansion deals are not counted here.'}</p>
          <div className="scale"><div className="track" />
            {KN.map(x => <div key={x} className="tick" style={{ left: `${X(x)}%` }}><span>{x === 48 ? '48 h+' : x + ' h'}</span></div>)}
            <div className="sla" style={{ left: `${X(2)}%` }}><span>Tier 1 target</span></div>
            {dots}</div>
          <div className="leg"><span><i style={{ background: 'var(--br)' }} />Tier 1</span><span><i style={{ background: 'var(--ink)' }} />Tier 2</span><span><i style={{ border: '2px solid var(--ink)' }} />Tier 3</span><span><i style={{ border: '2px dashed var(--red)' }} />Waiting, at its age</span></div></div>
      </div>
      <div className="g3">
        <div className="card"><h2>Forecast by expected close</h2><div className="cols">{fv.map((f, i) => <div key={f[0]}><b>{inr(f[1])}</b><u className={i === 0 ? 'c' : ''} style={{ height: `${Math.max(2, f[1] / fvm * 100)}%` }} />{f[0]}{i === 3 ? '+' : ''}</div>)}</div></div>
        <div className="card"><h2>Inbound by week</h2><div className="cols">{wv.map((w, i) => <div key={w[0]}><b>{w[1]}</b><u className={i === 5 ? 'c' : ''} style={{ height: `${Math.max(2, w[1] / wvm * 100)}%` }} />{w[0]}</div>)}</div></div>
        <div className="card"><h2>Inbound by source</h2>
          {['Website form', 'Email'].map(n => {
            const ds = all.filter(d => SRCN(d) === n), rp = ds.filter(d => d.firstReplyAt), r = rp.map(d => hrs(d.receivedAt, d.firstReplyAt!)).sort((a, b) => a - b), md = r.length ? r[Math.floor((r.length - 1) / 2)] : 0, t1 = ds.filter(d => score(d).tier === 1).length, ov = ds.filter(isOpen).reduce((a, d) => a + A(d), 0);
            return <div className="li" key={n}><div><SrcChip d={{ channel: n === 'Website form' ? 'Form' : 'Email' }} /> <B>{ds.length}</B> <span className="sm mute">inbounds · {t1} Tier 1</span><br />
              <span className="sm mute">{ds.length ? Math.round(rp.length / ds.length * 100) : 0}% replied · median {md ? md.toFixed(1) + ' h' : '–'} · {ds.filter(d => !d.firstReplyAt && d.stage !== 'Lost').length} waiting</span></div><span>{inr(ov)}</span></div>;
          })}
          <p className="sm mute" style={{ margin: '8px 0 0' }}>Website form = "Talk to our team" on truefan.ai.</p></div>
        <div className="card"><h2>Pipeline by owner</h2><div className="fun">{oe.map(([k, v]) => <Fr key={k} label={k} w={v[1] / om * 100} right={`${v[0]} · ${inr(v[1])}`} />)}</div></div>
        <div className="card"><h2>Deals to push this week</h2>
          {push.length ? push.map(({ d, s }) => <div key={d.id} {...open$(d.id, false, 'li rl')}><div><TierChip t={s.tier} /> <B>{d.company}</B><br />
            <span className="sm mute">{d.stage} · {d.nextStep || 'no next step'}{d.nextDate && <> · <span className={d.nextDate < today() ? 'late' : ''}>{fdate(d.nextDate)}</span></>}</span></div>
            <div style={{ textAlign: 'right' }}>{inr(A(d))}<br /><Av n={d.ae} /></div></div>) : <p className="mute">Nothing open.</p>}</div>
        <div className="card"><h2>Needs attention</h2>
          {at.length ? at.slice(0, 7).map(([d, t], i) => <div key={d.id + i} {...open$(d.id, false, 'li rl')}><div><B>{d.company}</B><br /><span className="sm late">{t}</span></div><Av n={d.ae} /></div>) : <p className="good">Nothing needs attention.</p>}</div>
        <div className="card"><h2>Recent activity</h2><div className="feed">
          {fe.length ? fe.map((t, i) => <div key={i} {...open$(t.d.id)}><Av n={t.by} /><div><B>{t.by || 'Someone'}</B> <span className="mute">· {t.kind} · {t.d.company}</span><br /><span className="sm">{t.note || ''}</span> <span className="sm mute">{fdate(t.at)}</span></div></div>) : <p className="mute">No activity yet.</p>}</div></div>
        <div className="card"><h2>Most requested use cases</h2><div className="fun">{ue.map(u => <Fr key={u[0]} label={u[0]} w={u[1] / um * 100} right={u[1]} />)}</div></div>
        <div className="card"><h2>Inbound by company size</h2><div className="fun">{bands.map(b => <Fr key={b[0]} label={b[0]} w={b[1] / bm * 100} right={b[1]} />)}</div>{!bands.length && <p className="mute sm">No inbound emails or website leads yet. Account expansion deals are not counted here.</p>}</div>
        <div className="card"><h2>Win and loss</h2>
          <div className="f2"><div><div className="big good">{won.length}</div><span className="sm mute">Won · {inr(won.reduce((a, d) => a + A(d), 0))}</span></div><div><div className="big" style={{ color: 'var(--red)' }}>{lost.length}</div><span className="sm mute">Lost · {inr(lost.reduce((a, d) => a + A(d), 0))}</span></div></div>
          {[...won, ...lost].sort((a, b) => ((b.wonAt || b.lostAt || '') > (a.wonAt || a.lostAt || '') ? 1 : -1)).slice(0, 4).map(d => <div key={d.id} {...open$(d.id, false, 'li rl')}><div>{d.company}<br /><span className="sm mute">{d.stage === 'Lost' ? (d.notes || 'Lost') : 'Won'}</span></div><span className={d.stage === 'Won' ? 'good' : 'late'}>{inr(A(d))}</span></div>)}</div>
        <div className="card"><h2>Campaign delivery</h2>
          {dp.length ? dp.map(({ d, g }) => <div key={d.id} {...open$(d.id, true, 'li rl')}><div><B>{d.company}</B> <span className="sm mute">· {d.dep!.stage} · {d.fde || ''}</span><br /><span className={`sm ${g[1]}`}>{g[0]}</span></div><span className="sm mute">{fdate(d.dep!.goLive)}</span></div>) : <p className="mute">No campaigns in delivery yet.</p>}
          <p className="sm" style={{ margin: '10px 0 0' }}><a href="#deployments" style={{ color: 'var(--blu)' }}>Open campaign delivery</a></p></div>
      </div>
      <PortfolioDash />
    </section>
  );
}
