/* Account portfolio panels for the Dashboard and Analytics, built from TrueFan's real accounts.
   They show even when the pipeline is empty. */
import { useEffect, useMemo, useState } from 'react';
import { ACCOUNTS, AREAS, covered, health, oppsFor, oppValue, type Account, type Opp } from '../../shared/accounts';
import { CLOSED, inr, isOpen } from '../../shared/logic';
import type { AccountState, Deal, Settings } from '../../shared/types';
import { api } from '../api';
import { useStore } from '../store';
import { B, Fr } from '../ui';

/** The team's inputs per account, loaded from the API (empty when the role cannot read accounts). */
export function useAccountStates() {
  const { acc, toast, asWho } = useStore();
  const [st, setSt] = useState<Record<string, AccountState>>({});
  const can = acc('accounts') !== 'none';
  useEffect(() => { if (can) api.accounts().then(r => setSt(Object.fromEntries(r.map(x => [x.id, x])))).catch(e => toast((e as Error).message)); }, [can, toast, asWho]);
  const patch = async (id: string, p: Partial<AccountState>) => {
    setSt(s => ({ ...s, [id]: { ...(s[id] || { id }), ...p } }));
    try { const r = await api.patchAccount(id, p); setSt(s => ({ ...s, [id]: r })); } catch (e) { toast((e as Error).message); }
  };
  return { st, patch, can };
}

export const accDeals = (a: Account, deals: Deal[]) => deals.filter(d => d.accountId === a.id || d.company.toLowerCase() === a.name.toLowerCase());
export function oppState(a: Account, o: Opp, st: AccountState | undefined, deals: Deal[]) {
  const d = deals.find(x => x.accountId === a.id && x.oppId === o.id);
  if (d) return { deal: d, label: CLOSED.includes(d.stage) ? d.stage : 'In pipeline' };
  if ((st?.dismissed || []).includes(o.id)) return { label: 'Dismissed' };
  return { label: 'Open' };
}

const SECTOR: Record<string, string> = { bfsi: 'BFSI and fintech', 'consumer-internet': 'Consumer internet', travel: 'Travel and hospitality', retail: 'Retail and consumer brands', health: 'Healthcare and pharma', 'auto-industrial': 'Auto, industrial and channel', education: 'Education', media: 'Media', 'real-estate': 'Real estate', enterprise: 'Technology', other: 'Other' };

export function usePortfolio(st: Record<string, AccountState>, deals: Deal[], S: Settings) {
  return useMemo(() => ACCOUNTS.map(a => {
    const s = st[a.id], ad = accDeals(a, deals), opps = oppsFor(a, s);
    const open = opps.filter(o => oppState(a, o, s, deals).label === 'Open');
    return { a, s, cov: covered(a, s), open, value: open.reduce((t, o) => t + oppValue(o, S), 0), h: health(a, s, ad.filter(isOpen).length), pipe: ad.filter(isOpen).length };
  }), [st, deals, S]);
}

const go = (id: string, opp?: string) => () => { location.hash = '#accounts/' + id; if (opp) setTimeout(() => document.getElementById('opp-' + opp)?.scrollIntoView({ block: 'center' }), 150); };

/** Dashboard: what to pitch next, who needs attention, and published proof. */
export function PortfolioDash() {
  const { deals, S } = useStore();
  const { st, can } = useAccountStates();
  const rows = usePortfolio(st, deals, S);
  if (!can) return null;
  const plays = rows.flatMap(r => r.open.map(o => ({ r, o }))).sort((x, y) => (+y.o.tailored - +x.o.tailored) || (oppValue(y.o, S) - oppValue(x.o, S))).slice(0, 6);
  const attn = rows.filter(r => r.h.band === 'At risk' || r.h.flags.some(f => /Renewal/.test(f))).slice(0, 5);
  const noInput = rows.filter(r => r.h.band === 'No input yet').length;
  const proof = ACCOUNTS.flatMap(a => a.campaigns.map(c => ({ a, c }))).filter(x => x.c.source === 'Case study').slice(0, 6);
  return (
    <>
      <h2 style={{ fontSize: 17, margin: '22px 0 10px' }}>Account expansion · {ACCOUNTS.length} TrueFan accounts, {inr(rows.reduce((t, r) => t + r.value, 0))} of open plays</h2>
      <div className="g3">
        <div className="card"><h2>Next plays to pitch</h2>
          {plays.length ? plays.map(({ r, o }) => <div key={r.a.id + o.id} className="li rl" tabIndex={0} role="link" onClick={go(r.a.id, o.id)} onKeyDown={e => { if (e.key === 'Enter') go(r.a.id, o.id)(); }}>
            <div><B>{r.a.name}</B> <span className={`chip ${o.kind === 'Upsell' ? 'up' : 'xs'}`}>{o.kind}</span><br /><span className="sm mute">{o.title}</span></div><span>{inr(oppValue(o, S))}</span></div>)
            : <p className="good">Every play is in the pipeline or reviewed.</p>}
          <p className="sm" style={{ margin: '10px 0 0' }}><a href="#accounts" style={{ color: 'var(--blu)' }}>Open accounts and health</a></p></div>
        <div className="card"><h2>Accounts needing attention</h2>
          {attn.length ? attn.map(r => <div key={r.a.id} className="li rl" tabIndex={0} role="link" onClick={go(r.a.id)} onKeyDown={e => { if (e.key === 'Enter') go(r.a.id)(); }}><div><B>{r.a.name}</B><br /><span className="sm late">{r.h.flags[0] || r.h.band}</span></div><span className="sm mute">{r.h.score}</span></div>)
            : <p className="good">No account is at risk or due for renewal.</p>}
          <p className="sm mute" style={{ margin: '10px 0 0' }}>{noInput} account{noInput === 1 ? ' has' : 's have'} no team input yet: log sentiment and last contact so health is meaningful.</p></div>
        <div className="card"><h2>Proof to share this week</h2>
          {proof.map(({ a, c }) => <div key={a.id + c.title} className="li"><div><B>{a.name}</B> <span className="sm mute">· {c.title}</span><br /><span className="sm">{c.stats[0]}</span></div><a className="sm" href={c.url} target="_blank" rel="noreferrer">Case study ↗</a></div>)}</div>
      </div>
    </>
  );
}

/** Analytics: where the expansion value is, which solution areas are sold, and account health. */
export function PortfolioAnalytics() {
  const { deals, S } = useStore();
  const { st, can } = useAccountStates();
  const rows = usePortfolio(st, deals, S);
  if (!can) return null;
  const bySec = Object.entries(rows.reduce<Record<string, [number, number]>>((m, r) => { const k = SECTOR[r.a.sector]; const v = m[k] || [0, 0]; m[k] = [v[0] + 1, v[1] + r.value]; return m; }, {})).sort((a, b) => b[1][1] - a[1][1]);
  const sm = Math.max(1, ...bySec.map(x => x[1][1]));
  const areas = AREAS.map(([id, n]) => [n, rows.filter(r => r.cov.has(id)).length, rows.filter(r => r.open.some(o => o.area === id)).length] as const);
  const am = Math.max(1, ...areas.map(a => a[1] + a[2]));
  const bands = ['Healthy', 'Watch', 'At risk', 'No input yet'].map(b => [b, rows.filter(r => r.h.band === b).length] as const);
  const top = [...rows].sort((a, b) => b.value - a.value).slice(0, 8);
  return (
    <>
      <h2 style={{ fontSize: 17, margin: '22px 0 10px' }}>Account portfolio · real TrueFan accounts from truefan.ai</h2>
      <div className="g3">
        <div className="card"><h2>Expansion potential by industry</h2><div className="fun">{bySec.map(([k, v]) => <Fr key={k} label={k} w={v[1] / sm * 100} right={`${v[0]} · ${inr(v[1])}`} />)}</div></div>
        <div className="card"><h2>Solution areas sold vs open</h2><p className="sm mute" style={{ margin: '-6px 0 10px' }}>Dark: accounts already using it. Light: accounts with an open play.</p>
          <div className="fun">{areas.map(([n, d, o]) => <Fr key={n} label={n.split(',')[0]} w={(d + o) / am * 100} w2={d / am * 100} right={`${d} · +${o}`} />)}</div></div>
        <div className="card"><h2>Account health</h2><div className="fun">{bands.map(([b, n]) => <Fr key={b} label={b} w={n / rows.length * 100} right={n} />)}</div>
          <p className="sm mute" style={{ margin: '8px 0 0' }}>Half public evidence, half your team's inputs. Not usage data.</p></div>
        <div className="card"><h2>Biggest expansion potential</h2>
          {top.map(r => <div key={r.a.id} className="li rl" tabIndex={0} role="link" onClick={go(r.a.id)} onKeyDown={e => { if (e.key === 'Enter') go(r.a.id)(); }}><div><B>{r.a.name}</B><br /><span className="sm mute">{r.open.length} open plays · {r.cov.size} of 8 areas used</span></div><span>{inr(r.value)}</span></div>)}</div>
      </div>
    </>
  );
}
