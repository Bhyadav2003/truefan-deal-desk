import { useState } from 'react';
import { AES, amt, BOARD, days, inr, isOpen, OPENST, prob, score, SRCN, STAGES, stalled } from '../../shared/logic';
import type { Deal } from '../../shared/types';
import { useStore } from '../store';
import { PortfolioAnalytics } from './Portfolio';
import { Av, B, Kpis, TierChip, useOpen, type KpiT } from '../ui';

export default function Analytics() {
  const { deals, S, team } = useStore();
  const open$ = useOpen();
  const [o, setO] = useState(''), [t, setT] = useState(''), [ind, setInd] = useState(''), [sr, setSr] = useState('');
  const A = (d: Deal) => amt(d, S), P = (st: string) => prob(st, S);
  const indOf = (d: Deal) => (d.industry || 'Other').split(' · ')[0];
  const industries = [...new Set(deals.map(indOf))].sort();

  const all = deals.filter(d => (!sr || SRCN(d) === sr) && (!o || d.ae === o) && (!t || String(score(d).tier) === t) && (!ind || (d.industry || '').split(' · ')[0] === ind));
  const open = all.filter(isOpen), won = all.filter(d => d.stage === 'Won'), lost = all.filter(d => d.stage === 'Lost');

  const filters = (
    <div className="an-f">
      <select aria-label="Owner" value={o} onChange={e => setO(e.target.value)}><option value="">All owners</option>{AES(team).map(p => <option key={p}>{p}</option>)}</select>
      <select aria-label="Tier" value={t} onChange={e => setT(e.target.value)}><option value="">All tiers</option><option value="1">Tier 1</option><option value="2">Tier 2</option><option value="3">Tier 3</option></select>
      <select aria-label="Industry" value={ind} onChange={e => setInd(e.target.value)}><option value="">All industries</option>{industries.map(p => <option key={p}>{p}</option>)}</select>
      <select aria-label="Source" value={sr} onChange={e => setSr(e.target.value)}><option value="">All sources</option><option>Website form</option><option>Email</option><option>Account expansion</option></select>
    </div>
  );
  if (!all.length) return <section className="view on" id="v-analytics"><div className="vh"><div><h1>Pipeline analytics</h1><p className="mute" style={{ margin: '6px 0 0' }}>No deals match these filters.</p></div>{filters}</div><PortfolioAnalytics /></section>;

  const pipe = open.reduce((a, d) => a + A(d), 0), wtd = open.reduce((a, d) => a + A(d) * P(d.stage) / 100, 0);
  const cyc = won.map(d => (+new Date(d.wonAt || d.updatedAt || '') - +new Date(d.receivedAt)) / 864e5).filter(x => x > 0);
  const avgAge = open.length ? open.reduce((a, d) => a + (days(d.receivedAt) as number), 0) / open.length : 0;
  const si = (d: Deal) => (d.stage === 'Won' ? 7 : d.stage === 'Lost' || d.stage === 'Nurture' ? Math.max(0, STAGES.indexOf(d.lostFrom || 'Qualified')) : STAGES.indexOf(d.stage));
  const reached = BOARD.map((_s, i) => all.filter(d => si(d) >= i));
  let worst: [string, string, number] | null = null;
  for (let i = 1; i < BOARD.length; i++) { const a = reached[i - 1].length, b = reached[i].length; if (a >= 2) { const r = b / a; if (!worst || r < worst[2]) worst = [BOARD[i - 1], BOARD[i], r]; } }
  const late = open.filter(d => P(d.stage) >= 65).reduce((a, d) => a + A(d), 0);
  const lead = `${inr(pipe)} open across ${open.length} deals; ${Math.round(late / Math.max(1, pipe) * 100)}% of it is at Proposal or later.${worst ? ` The biggest drop is ${worst[0]} to ${worst[1]} (${Math.round(worst[2] * 100)}% move on).` : ''}`;
  const K: KpiT[] = [[inr(pipe), 'Open pipeline', `${open.length} deals`, 'acc'], [inr(wtd), 'Weighted forecast', `${Math.round(wtd / Math.max(1, pipe) * 100)}% of open value`], [inr(open.length ? pipe / open.length : 0), 'Average deal size', 'land estimate or amount'],
    [won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) + '%' : '–', 'Win rate', `${won.length} won, ${lost.length} lost, ${open.length} open`],
    [cyc.length ? Math.round(cyc.reduce((a, b) => a + b, 0) / cyc.length) + ' days' : '–', 'Sales cycle', 'inbound to won'], [Math.round(avgAge) + ' days', 'Average deal age', 'open deals']];
  const mx = Math.max(1, reached[0].length);
  const cat: [string, Deal[]][] = [['Commit', open.filter(d => P(d.stage) >= 65)], ['Best case', open.filter(d => P(d.stage) >= 35 && P(d.stage) < 65)], ['Pipeline', open.filter(d => P(d.stage) < 35)]];
  const big = open.slice().sort((a, b) => A(b) - A(a)).slice(0, 5);
  const sv = OPENST.map(s => { const ds = open.filter(d => d.stage === s); return [s, [1, 2, 3].map(k => ds.filter(d => score(d).tier === k).reduce((a, d) => a + A(d), 0)), ds.length] as const; });
  const sm = Math.max(1, ...sv.map(x => x[1][0] + x[1][1] + x[1][2]));
  const ag = OPENST.map(s => { const ds = open.filter(d => d.stage === s); const avg = ds.length ? ds.reduce((a, d) => a + (days(d.stageAt || d.lastTouchAt || d.receivedAt) as number), 0) / ds.length : 0; return [s, avg, ds.length, ds.filter(stalled).length] as const; });
  const am = Math.max(1, ...ag.map(x => x[1]));
  const inds = [...new Set(open.map(indOf))].sort();
  const cell = (ds: Deal[]) => ds.reduce((a, d) => a + A(d), 0);
  const hmMax = Math.max(1, ...inds.flatMap(i => OPENST.map(s => cell(open.filter(d => indOf(d) === i && d.stage === s)))));
  const shade = (v: number) => (v ? { background: `color-mix(in srgb,var(--br) ${Math.round(12 + v / hmMax * 70)}%,var(--card))`, color: v / hmMax > .55 ? '#fff' : 'var(--ink)' } : undefined);
  const ows = [...new Set(open.map(d => d.ae || 'Unassigned'))];

  return (
    <section className="view on" id="v-analytics">
      <div className="vh"><div><h1>Pipeline analytics</h1><p className="mute" style={{ margin: '6px 0 0' }}>{lead}</p></div>{filters}</div>
      <Kpis k={K} />
      <div className="lead">
        <div className="card"><h2>How deals move through the stages</h2><p className="sm mute" style={{ margin: '-6px 0 12px' }}>Deals that reached each stage, and the share that went on to the next.</p>
          <div className="cv2">{BOARD.map((s, i) => {
            const n = reached[i].length, v = reached[i].reduce((a, d) => a + A(d), 0);
            let drop = null;
            if (i < BOARD.length - 1) { const nx = reached[i + 1].length, r = n ? nx / n : 0; drop = <div className={`drop ${n && r < .5 ? 'bad' : ''}`}>↓ {n ? Math.round(r * 100) + '% move on' : '–'}</div>; }
            return <div key={s}><div className="cvr"><span>{s}</span><u style={{ width: `${Math.max(3, n / mx * 100)}%`, ...(s === 'Won' ? { background: 'var(--grn)' } : {}) }} /><b>{n}</b></div>
              <div className="sm mute" style={{ paddingLeft: 'calc(9.5em + 10px)', textAlign: 'center', marginTop: -2 }}>{inr(v)}</div>{drop}</div>;
          })}
            <p className="sm mute" style={{ margin: '10px 0 0' }}>{lost.length} lost and {all.filter(d => d.stage === 'Nurture').length} in nurture are counted up to Qualified.</p></div></div>
        <div className="card"><h2>Forecast category</h2>
          <div className="fcat">{cat.map(([n, ds]) => <div key={n}><span className="sm mute">{n}</span><b>{inr(ds.reduce((a, d) => a + A(d) * P(d.stage) / 100, 0))}</b><span className="sm mute">{ds.length} deals · {inr(ds.reduce((a, d) => a + A(d), 0))} open</span></div>)}</div>
          <p className="sm mute">Commit: Proposal and later. Best case: pilot campaign and creative workshop. Pipeline: earlier stages. Values are weighted by stage probability.</p>
          <h2 style={{ marginTop: 18 }}>Where the value sits</h2>
          <div>{big.map(d => <div key={d.id} {...open$(d.id, false, 'li rl')}><div><B>{d.company}</B> <TierChip t={score(d).tier} /><br /><span className="sm mute">{d.stage} · {P(d.stage)}%{stalled(d) && <> · <span className="late">stalled</span></>}</span></div><span>{inr(A(d))}</span></div>)}</div></div>
      </div>
      <div className="g3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,460px),1fr))' }}>
        <div className="card"><h2>Value by stage and tier</h2>
          {sv.map(([s, v, n]) => { const tot = v[0] + v[1] + v[2]; return <div className="sr" key={s}><span>{s}</span><div className="stk" style={{ width: `${Math.max(2, tot / sm * 100)}%` }}>{v.map((x, k) => x ? <i key={k} className={`k${k + 1}`} style={{ width: `${x / Math.max(1, tot) * 100}%` }} title={`Tier ${k + 1}: ${inr(x)}`} /> : null)}</div><em>{n} · {inr(tot)}</em></div>; })}
          <div className="lg"><span><i className="k1" />Tier 1</span><span><i className="k2" />Tier 2</span><span><i className="k3" />Tier 3</span></div></div>
        <div className="card"><h2>Time in stage</h2><p className="sm mute" style={{ margin: '-6px 0 12px' }}>Average days since each open deal entered its current stage, and how many have gone quiet.</p>
          {ag.map(([s, a, n, st]) => <div className="sr" key={s}><span>{s}</span><div className="stk" style={{ width: `${n ? Math.max(2, a / am * 100) : 0}%` }}><i className={st ? '' : 'k2'} style={{ width: '100%', ...(st ? { background: 'var(--red)' } : {}) }} /></div>
            <em>{n ? Math.round(a) + ' d avg' : '–'}{st ? <> · <span className="late">{st} quiet</span></> : null}</em></div>)}</div>
      </div>
      <div className="card" style={{ marginTop: 16 }}><h2>Industry by stage</h2><p className="sm mute" style={{ margin: '-6px 0 10px' }}>Open value in each cell; darker means more value.</p>
        <div className="scroll"><table className="hm"><tbody>
          <tr><th>Industry</th>{OPENST.map(s => <th key={s}>{s}</th>)}<th>Total</th></tr>
          {inds.map(i => { const r = open.filter(d => indOf(d) === i); return <tr key={i}><td>{i}</td>{OPENST.map(s => { const v = cell(r.filter(d => d.stage === s)); return <td key={s} style={shade(v)}>{v ? inr(v) : ''}</td>; })}<td><B>{inr(cell(r))}</B></td></tr>; })}
        </tbody></table></div></div>
      <div className="card" style={{ marginTop: 16 }}><h2>Owner by stage</h2>
        <div className="scroll"><table className="hm"><tbody>
          <tr><th>Owner</th>{OPENST.map(s => <th key={s}>{s}</th>)}<th>Open</th><th>Weighted</th></tr>
          {ows.map(w => { const r = open.filter(d => (d.ae || 'Unassigned') === w); return <tr key={w}><td><Av n={w === 'Unassigned' ? '' : w} /> {w}</td>{OPENST.map(s => { const n = r.filter(d => d.stage === s).length; return <td key={s}>{n || ''}</td>; })}<td>{inr(cell(r))}</td><td>{inr(r.reduce((a, d) => a + A(d) * P(d.stage) / 100, 0))}</td></tr>; })}
        </tbody></table></div></div>
      <PortfolioAnalytics />
    </section>
  );
}
