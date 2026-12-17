/* App state: deals, tasks, team and settings from the API, plus who we are viewing as.
   Edits are applied locally first (same merge rules as the server) and then saved. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { acc as accOf, applyPatch, DEF } from '../shared/logic';
import type { Deal, Level, Member, Settings, Status, Task } from '../shared/types';
import { api, getWho, setWho } from './api';

interface Store {
  deals: Deal[];
  dealMap: Map<string, Deal>;
  tasks: Task[];
  team: Member[];
  S: Settings;
  status: Status | null;
  loaded: boolean;
  asWho: string;
  me: Member | undefined;
  tick: number;
  acc: (mod: string) => Level;
  canEdit: (mod: string) => boolean;
  setAsWho: (id: string) => void;
  saveDeal: (id: string, patch: Partial<Deal>) => Promise<Deal | undefined>;
  putDeal: (d: Deal) => void;
  addDeal: (d: Deal) => Promise<Deal>;
  removeDeal: (id: string) => Promise<void>;
  loadSample: () => Promise<number>;
  removeSample: () => Promise<number>;
  addTask: (t: Task) => Promise<void>;
  patchTask: (id: string, p: Partial<Task>) => Promise<void>;
  saveSettings: (p: Partial<Settings>) => Promise<void>;
  patchMember: (id: string, p: Partial<Pick<Member, 'role' | 'status' | 'access'>>) => Promise<void>;
  invite: (m: { name: string; email: string; title: string; role: string }) => Promise<void>;
  openId: string | null;
  openDep: number;
  openPanel: (id: string, dep?: boolean) => void;
  closePanel: () => void;
  toast: (msg: string) => void;
  toastMsg: string;
  refreshStatus: () => void;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('useStore outside provider'); return s; };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [team, setTeam] = useState<Member[]>([]);
  const [S, setS] = useState<Settings>(DEF);
  const [status, setStatus] = useState<Status | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [asWho, setAs] = useState(getWho());
  const [openId, setOpenId] = useState<string | null>(null);
  const [openDep, setOpenDep] = useState(0);
  const [tick, setTick] = useState(0);
  const [toastMsg, setToastMsg] = useState('');
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dealsRef = useRef(deals); dealsRef.current = deals;

  const toast = useCallback((m: string) => { setToastMsg(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToastMsg(''), 4500); }, []);
  const refreshStatus = useCallback(() => { api.status().then(setStatus).catch(() => setStatus(null)); }, []);

  // Data for the current viewer. Lists the viewer's role can't read are not requested (the server would answer 403).
  const teamRef = useRef<Member[]>([]); teamRef.current = team;
  const loadData = useCallback(async (members: Member[] = teamRef.current) => {
    const m = members.find(x => x.id === getWho());
    const can = (mods: string[]) => !m || mods.some(x => accOf(x, m) !== 'none');
    const [d, t] = await Promise.all([
      can(['dashboard', 'analytics', 'inbound', 'deals', 'deployments', 'companies', 'contacts', 'tasks']) ? api.deals().catch(() => [] as Deal[]) : [] as Deal[],
      can(['tasks']) ? api.tasks().catch(() => [] as Task[]) : [] as Task[],
    ]);
    setDeals(d); setTasks(t); setLoaded(true);
  }, []);

  useEffect(() => {
    refreshStatus();
    Promise.all([api.team(), api.settings()]).then(([tm, s]) => {
      setTeam(tm); setS(s);
      if (!tm.some(m => m.id === getWho() && m.status !== 'Suspended')) { const f = tm.find(m => m.status !== 'Suspended'); if (f) { setWho(f.id); setAs(f.id); } }
      return loadData(tm);
    }).catch(() => { setLoaded(true); toast('Could not reach the API. Is the server running on port 3001?'); });
    const iv = setInterval(() => setTick(x => x + 1), 60_000);
    return () => clearInterval(iv);
  }, [loadData, refreshStatus, toast]);

  const me = team.find(m => m.id === asWho) || team[0];
  const acc = useCallback((mod: string) => accOf(mod, me), [me]);
  const canEdit = useCallback((mod: string) => accOf(mod, me) === 'edit', [me]);

  const setAsWho = useCallback((id: string) => { setWho(id); setAs(id); setOpenId(null); void loadData(); }, [loadData]);

  const putDeal = useCallback((d: Deal) => setDeals(ds => ds.some(x => x.id === d.id) ? ds.map(x => (x.id === d.id ? d : x)) : [d, ...ds]), []);

  // Saves are queued per deal so they reach the server in order.
  const queues = useRef(new Map<string, Promise<unknown>>());
  const saveDeal = useCallback(async (id: string, patch: Partial<Deal>) => {
    const before = dealsRef.current.find(d => d.id === id);
    if (!before) return undefined;
    setDeals(ds => ds.map(d => (d.id === id ? applyPatch(d, patch) : d)));
    const run = (queues.current.get(id) || Promise.resolve()).then(() => api.patchDeal(id, patch));
    queues.current.set(id, run.catch(() => undefined));
    try {
      const saved = await run;
      setDeals(ds => ds.map(d => (d.id === id ? saved : d)));
      return saved;
    } catch (e) {
      setDeals(ds => ds.map(d => (d.id === id ? before : d)));
      toast('Not saved: ' + (e as Error).message);
      return undefined;
    }
  }, [toast]);

  const addDeal = useCallback(async (d: Deal) => { const saved = await api.createDeal(d); putDeal(saved); return saved; }, [putDeal]);
  const removeDeal = useCallback(async (id: string) => {
    try { await api.deleteDeal(id); setDeals(ds => ds.filter(d => d.id !== id)); setOpenId(null); }
    catch (e) { toast('Not removed: ' + (e as Error).message); }
  }, [toast]);
  const loadSample = useCallback(async () => { const r = await api.loadSample(); setDeals(r.deals); return r.added; }, []);
  const removeSample = useCallback(async () => { const r = await api.removeSample(); setDeals(r.deals); return r.removed; }, []);

  const addTask = useCallback(async (t: Task) => {
    setTasks(ts => [...ts, t]);
    try { const s = await api.createTask(t); setTasks(ts => ts.map(x => (x.id === t.id ? s : x))); }
    catch (e) { setTasks(ts => ts.filter(x => x.id !== t.id)); toast('Task not saved: ' + (e as Error).message); }
  }, [toast]);
  const patchTask = useCallback(async (id: string, p: Partial<Task>) => {
    const before = tasks.find(t => t.id === id);
    setTasks(ts => ts.map(t => (t.id === id ? { ...t, ...p } : t)));
    try { const s = await api.patchTask(id, p); setTasks(ts => ts.map(t => (t.id === id ? s : t))); }
    catch (e) { if (before) setTasks(ts => ts.map(t => (t.id === id ? before : t))); toast('Task not saved: ' + (e as Error).message); }
  }, [tasks, toast]);

  const saveSettings = useCallback(async (p: Partial<Settings>) => {
    const before = S;
    setS(s => ({ ...s, ...p }));
    try { setS(await api.putSettings(p)); } catch (e) { setS(before); toast('Settings not saved: ' + (e as Error).message); }
  }, [S, toast]);

  const patchMember = useCallback(async (id: string, p: Partial<Pick<Member, 'role' | 'status' | 'access'>>) => {
    try { const m = await api.patchMember(id, p); setTeam(tm => tm.map(x => (x.id === id ? m : x))); }
    catch (e) { toast((e as Error).message); setTeam(await api.team()); }
  }, [toast]);
  const invite = useCallback(async (m: { name: string; email: string; title: string; role: string }) => {
    const n = await api.invite(m); setTeam(tm => [...tm, n]);
  }, []);

  const openPanel = useCallback((id: string, dep?: boolean) => { setOpenId(id); if (dep) setOpenDep(x => x + 1); }, []);
  const closePanel = useCallback(() => setOpenId(null), []);

  const dealMap = useMemo(() => new Map(deals.map(d => [d.id, d])), [deals]);

  const value: Store = {
    deals, dealMap, tasks, team, S, status, loaded, asWho, me, tick, acc, canEdit, setAsWho, saveDeal, putDeal, addDeal, removeDeal, loadSample, removeSample,
    addTask, patchTask, saveSettings, patchMember, invite, openId, openDep, openPanel, closePanel, toast, toastMsg, refreshStatus,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
