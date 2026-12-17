import { amt, band, fdate, inr, isOpen, num, score } from '../../shared/logic';
import type { Deal, Person } from '../../shared/types';
import { useStore } from '../store';
import { Av, B, Guide, SortHead, sortBy, TierChip, useOpen, useSort } from '../ui';

export function Companies() {
  const { deals, S } = useStore();
  const open$ = useOpen();
  const [sort, toggle] = useSort(['value', -1], ['name']);
  const m = new Map<string, { name: string; domain?: string; industry?: string; hq?: string; employees?: number | null; deals: Deal[] }>();
  for (const d of deals) {
    const k = (d.domain || d.company || '').toLowerCase();
    const c = m.get(k) || { name: d.company, domain: d.domain, industry: d.industry, hq: d.hq, employees: d.employees, deals: [] };
    c.deals.push(d); if (+(d.employees || 0) > +(c.employees || 0)) c.employees = d.employees; m.set(k, c);
  }
  const cs = [...m.values()].map(c => ({ ...c, value: c.deals.filter(isOpen).reduce((a, d) => a + amt(d, S), 0), last: c.deals.map(d => d.lastTouchAt || d.receivedAt).sort().pop() || '', tier: Math.min(...c.deals.map(d => score(d).tier)) }));
  const key: Record<string, (c: typeof cs[number]) => string | number> = { name: c => c.name, emp: c => +(c.employees || 0), value: c => c.value, tier: c => c.tier, last: c => c.last };
  const rows = sortBy(cs, key[sort[0]], sort[1]);
  return (
    <section className="view on" id="v-companies"><div className="vh"><div><h1>Companies</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>{cs.length} companies</p></div></div>
      <div className="card" style={{ padding: '6px 10px' }}><div className="scroll"><table className="stack">
        <SortHead sort={sort} onSort={toggle} cols={[['name', 'Company'], ['emp', 'Employees'], ['', 'Industry'], ['tier', 'Best tier'], ['value', 'Open value'], ['', 'Deals'], ['last', 'Last activity']]} />
        <tbody>{!rows.length && <tr><td colSpan={7} className="mute">No companies yet: companies appear here from deals. Start from <a href="#accounts">Accounts and health</a> or log an inbound email.</td></tr>}{rows.map(c => <tr key={c.name + c.domain} {...open$(c.deals[0].id)}>
          <td><B>{c.name}</B><br /><span className="sm mute">{c.domain || ''}{c.hq ? ' · ' + c.hq : ''}</span></td>
          <td>{c.employees ? num(c.employees) : '–'}<br /><span className="sm mute">{band(+(c.employees || 0))}</span></td>
          <td className="sm">{c.industry || ''}</td><td><TierChip t={c.tier} /></td><td>{inr(c.value)}</td>
          <td className="sm">{c.deals.map(d => d.stage).join(', ')}</td><td className="sm">{fdate(c.last)}</td>
        </tr>)}</tbody></table></div></div>
    </section>
  );
}

export function Contacts() {
  const { deals } = useStore();
  const open$ = useOpen();
  const [sort, toggle] = useSort(['company', 1], ['name', 'company', 'role']);
  const ps: (Person & { company: string; deal: Deal; last: string })[] = [];
  for (const d of deals) for (const p of d.stakeholders || []) ps.push({ ...p, company: d.company, deal: d, last: d.lastTouchAt || d.receivedAt });
  const key: Record<string, (p: typeof ps[number]) => string> = { name: p => p.name, company: p => p.company, role: p => p.role || '', last: p => p.last || '' };
  const rows = sortBy(ps, key[sort[0]], sort[1]);
  const need = deals.filter(d => isOpen(d) && !(d.stakeholders || []).length);
  const guide = need.length > 0 && <Guide title={`${need.length} open deal${need.length > 1 ? 's have' : ' has'} no contacts yet`}>
    <p style={{ marginTop: 0 }}>Contacts come from the people on each deal. Expansion plays start without any, because this app does not invent people. Open a deal and add the real stakeholders under <b>Stakeholders</b>: the champion, the economic buyer, IT or security, and procurement. Inbound emails and website forms add their senders automatically.</p>
    {need.slice(0, 8).map(d => <div key={d.id} {...open$(d.id, false, 'li rl')}><div><B>{d.company}</B><br /><span className="mute">{d.useCases?.[0] || d.subject || ''}</span></div><span className="mute">{d.ae || 'Unassigned'} · add contacts</span></div>)}
  </Guide>;
  return (
    <section className="view on" id="v-contacts"><div className="vh"><div><h1>Contacts</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>{ps.length} contacts · {ps.filter(p => p.verified).length} verified</p></div></div>
      {guide}
      {ps.length > 0 && <div className="card" style={{ padding: '6px 10px', marginTop: guide ? 16 : 0 }}><div className="scroll"><table className="stack">
        <SortHead sort={sort} onSort={toggle} cols={[['name', 'Name'], ['', 'Title'], ['company', 'Company'], ['role', 'Buying role'], ['', 'Email'], ['last', 'Last activity']]} />
        <tbody>{rows.map((p, i) => <tr key={p.deal.id + p.name + i} {...open$(p.deal.id)}>
          <td><Av n={p.name} /> <B>{p.name}</B> <span className={p.verified ? 'v' : 'nv'}>{p.verified ? 'verified' : ''}</span></td>
          <td className="sm">{p.title || ''}</td><td className="sm">{p.company}</td><td className="sm">{p.role || 'Unknown'}</td><td className="sm">{p.email || ''}</td><td className="sm">{fdate(p.last)}</td>
        </tr>)}</tbody></table></div></div>}
    </section>
  );
}
