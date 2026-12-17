import { useEffect, useMemo, useState, type ReactNode } from "react";
import { depActive, gate, today, VIEWS, waitingList, ymd, now } from '../shared/logic';
import { useStore } from './store';
import { allTasks } from './views/Tasks';
import Dashboard from './views/Dashboard';
import Analytics from './views/Analytics';
import Inbound from './views/Inbound';
import Deals from './views/Deals';
import Conversations from './views/Conversations';
import Accounts from './views/Accounts';
import Deployments from './views/Deployments';
import { Companies, Contacts } from './views/Companies';
import Tasks from './views/Tasks';
import Team from './views/Team';
import Setup from './views/Setup';
import DealPanel from './panel/DealPanel';
import { B } from './ui';

const NAV: [string, string][] = [['dashboard', 'Dashboard'], ['analytics', 'Analytics'], ['inbound', 'Inbound desk'], ['deals', 'Deals'], ['accounts', 'Accounts and health'], ['conversations', 'Conversations'], ['deployments', 'Campaign delivery'], ['companies', 'Companies'], ['contacts', 'Contacts'], ['tasks', 'Tasks'], ['team', 'Team and access'], ['setup', 'Deal sizing and priority']];

function useHash() {
  const [h, set] = useState(location.hash.slice(1));
  useEffect(() => {
    // Scroll to the top only when the screen changes, not when a sub-route (#conversations/<id>) changes.
    let base = location.hash.slice(1).split('/')[0];
    const f = () => { const h = location.hash.slice(1); set(h); if (h.split('/')[0] !== base) { base = h.split('/')[0]; window.scrollTo(0, 0); } };
    window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

function ThemeToggle() {
  const [t, setT] = useState(() => document.documentElement.dataset.theme || 'system');
  const next = t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system';
  const apply = () => {
    if (next === 'system') { delete document.documentElement.dataset.theme; localStorage.removeItem('edd-theme'); }
    else { document.documentElement.dataset.theme = next; localStorage.setItem('edd-theme', next); }
    setT(next);
  };
  return <button className="q thm" onClick={apply} title={`Theme: ${t}. Click for ${next}.`} aria-label={`Theme: ${t}`}>{t === 'dark' ? 'Dark' : t === 'light' ? 'Light' : 'Auto theme'}</button>;
}

function Search() {
  const { deals, openPanel } = useStore();
  const [q, setQ] = useState('');
  const [on, setOn] = useState(false);
  const v = q.trim().toLowerCase();
  const hits = useMemo(() => {
    const out: [string, string, ReactNode][] = [];
    if (v.length < 2) return out;
    for (const d of deals) {
      if (d.company.toLowerCase().includes(v)) out.push([d.id, 'c' + d.id, <><B>{d.company}</B> <span className="sm mute">deal · {d.stage}</span></>]);
      for (const p of d.stakeholders || []) if ((p.name || '').toLowerCase().includes(v)) out.push([d.id, 'p' + d.id + p.name, <>{p.name} <span className="sm mute">contact · {d.company}</span></>]);
      if ((d.useCases || []).some(u => u.toLowerCase().includes(v))) out.push([d.id, 'u' + d.id, <>{d.company} <span className="sm mute">use case match</span></>]);
    }
    return out.slice(0, 8);
  }, [deals, v]);
  useEffect(() => {
    const close = (e: MouseEvent) => { const t = e.target as HTMLElement; if (!t.closest('#gres') && t.id !== 'gs') setOn(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOn(false); };
    document.addEventListener('click', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, []);
  return (
    <>
      <input id="gs" type="search" placeholder="Search deals, companies, contacts" aria-label="Search" value={q}
        onChange={e => { setQ(e.target.value); setOn(e.target.value.trim().length >= 2); }} onFocus={() => setOn(v.length >= 2)} />
      <div className={`res${on ? ' on' : ''}`} id="gres" role="listbox">
        {hits.length ? hits.map(([id, k, el]) => <div key={k} role="option" tabIndex={0} onClick={() => { setOn(false); openPanel(id); }} onKeyDown={e => { if (e.key === 'Enter') { setOn(false); openPanel(id); } }}>{el}</div>) : <div className="mute sm">No matches</div>}
      </div>
    </>
  );
}

export default function App() {
  const st = useStore();
  const { acc, canEdit, team, asWho, setAsWho, deals, status, loaded, tick } = st;
  const fullHash = useHash();
  const [hash, arg] = fullHash.split('/');
  void tick;

  let v = VIEWS.includes(hash) ? hash : 'dashboard';
  if (acc(v) === 'none' && (!hash || !VIEWS.includes(hash))) v = VIEWS.find(x => acc(x) !== 'none') || v;
  const locked = acc(v) === 'none';

  const nWait = waitingList(deals).length;
  const nDep = deals.filter(d => depActive(d) && gate(d)[1] === 'st-bl').length;
  const t0 = today(); void ymd; void now;
  const nTask = acc('tasks') === 'none' ? 0 : allTasks(deals, st.tasks).filter(t => !t.done && t.due && t.due <= t0).length;
  const badge: Record<string, number> = { inbound: nWait, deployments: nDep, tasks: nTask };

  useEffect(() => { document.title = `${NAV.find(n => n[0] === v)?.[1] || 'Dashboard'} · TrueFan AI Deal Desk concept`; }, [v]);

  const gm = status?.gmail;
  return (
    <div className="app">
      <aside>
        <div className="logo"><span className="wm" aria-label="TrueFan AI"><i aria-hidden="true" />TrueFan<b>AI</b></span><span className="ld">deal desk <small>concept</small></span></div>
        {NAV.map(([k, l]) => (
          <a key={k} href={'#' + k} hidden={acc(k) === 'none'} aria-current={k === v ? 'page' : undefined}>{l}{badge[k] ? <b>{badge[k]}</b> : null}</a>
        ))}
        <div className="sfoot">
          <div className="sdots">
            <span className={`dot${status?.db ? ' on' : ''}`} title="SQLite database">Database</span>
            <span className={`dot${status?.ai ? ' on' : ''}`} title={status?.ai ? `Claude: ${status.model}` : 'Claude is off: set ANTHROPIC_API_KEY'}>Claude</span>
            <span className={`dot${gm?.connected ? ' on' : ''}`} title={gm?.connected ? 'Gmail connected (drafts only)' : !gm?.enabled ? 'Gmail is off: set GMAIL_ENABLED=true' : 'Gmail not connected'}>Gmail</span>
            <span className={`dot${status?.firecrawl ? ' on' : ''}`} title={status?.firecrawl ? 'Firecrawl on (uses credits)' : 'Firecrawl is off: set FIRECRAWL_API_KEY'}>Firecrawl</span>
          </div>
          <span>Concept by Bhupender. Not an official TrueFan AI product. Accounts and campaign facts are from truefan.ai and link to their source. Deals tagged Fictional demo are dummy data.</span>
        </div>
      </aside>
      <div>
        <div className="top">
          <Search />
          <div className="r">
            <label className="asb">Viewing as <select id="as-who" value={asWho} onChange={e => setAsWho(e.target.value)}>
              {team.filter(m => m.status !== 'Suspended').map(m => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
            </select></label>
            <ThemeToggle />
            {canEdit('inbound') && <button className="b" id="new-deal" onClick={() => { location.hash = '#inbound'; setTimeout(() => (document.getElementById('p-from') as HTMLInputElement | null)?.focus(), 80); }}>New deal</button>}
          </div>
        </div>
        <main>
          {!loaded ? <div className="vh"><h1>Loading…</h1></div>
            : locked ? <section className="view on" id="v-locked"><div className="card lock"><h1 style={{ fontSize: 28 }}>No access</h1><p className="mute">Your role does not include this module. Ask an admin to change your access.</p></div></section>
            : v === 'dashboard' ? <Dashboard />
            : v === 'analytics' ? <Analytics />
            : v === 'inbound' ? <Inbound />
            : v === 'deals' ? <Deals />
            : v === 'accounts' ? <Accounts selected={arg ? decodeURIComponent(arg) : undefined} />
            : v === 'conversations' ? <Conversations selected={arg ? decodeURIComponent(arg) : undefined} />
            : v === 'deployments' ? <Deployments />
            : v === 'companies' ? <Companies />
            : v === 'contacts' ? <Contacts />
            : v === 'tasks' ? <Tasks />
            : v === 'team' ? <Team />
            : <Setup />}
        </main>
      </div>
      <DealPanel />
      {st.toastMsg && <div className="toast" role="status">{st.toastMsg}</div>}
    </div>
  );
}
