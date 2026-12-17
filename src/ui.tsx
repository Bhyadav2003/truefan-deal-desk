/* Small building blocks shared by the screens. Markup and class names follow the reference. */
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { isDemo, isForm } from '../shared/logic';
import { useStore } from './store';

const AVC = ['#6258e9', '#2f7d9b', '#3d3592', '#108145', '#8a4fd1', '#b07d1a', '#cc3544'];
export function Av({ n }: { n?: string }) {
  if (!n) return <span className="av" style={{ background: 'var(--line)', color: 'var(--mute)' }}>–</span>;
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) | 0;
  return <span className="av" style={{ background: AVC[Math.abs(h) % AVC.length] }} title={n}>{n.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase()}</span>;
}
export const TierChip = ({ t }: { t: number }) => <span className={`chip t${t}`}>Tier {t}</span>;
export function SrcChip({ d }: { d: { id?: string; code?: string; channel?: string } }) {
  const demo = d.id && isDemo(d as { id: string }) ? <span className="chip smp" title="Fictional company and people from the demo pipeline">Fictional demo</span> : null;
  if (d.channel === 'Account expansion') return <><span className="src exp" title="Created from an opportunity in Accounts and health">Account expansion</span>{demo}</>;
  return isForm(d)
    ? <span className="src wf" title="Talk to our team form on truefan.ai"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.5" y="1.5" width="9" height="9" rx="2" /><path d="M4 5h4M4 7.5h2.5" /></svg>Website form</span>
    : <><span className="src em">Email</span>{demo}</>;
}
export const B = ({ children }: { children: ReactNode }) => <b style={{ fontWeight: 500 }}>{children}</b>;

/** Horizontal bar row: optional light (w) and dark (w2) bars. */
export function Fr({ label, w, w2, right }: { label: string; w: number; w2?: number | null; right: ReactNode }) {
  return (
    <div className="fr"><span>{label}</span>
      <u>{w2 != null ? <><s style={{ width: `${w}%`, opacity: .25 }} /><s style={{ width: `${w2}%` }} /></> : <s style={{ width: `${w}%` }} />}</u>
      <em>{right}</em></div>
  );
}
export type KpiT = [ReactNode, string, string, string?];
export const Kpis = ({ k }: { k: KpiT[] }) => (
  <div className="kpis">{k.map((x, i) => <div key={i} className={`card kpi ${x[3] || ''}`}><span>{x[1]}</span><b>{x[0]}</b><span>{x[2]}</span></div>)}</div>
);

/* sortable tables */
export type Sort = [string, number];
export function useSort(init: Sort, ascKeys: string[]) {
  const [s, set] = useState<Sort>(init);
  const toggle = (k: string) => set(([ck, dir]) => [k, ck === k ? -dir : (ascKeys.includes(k) ? 1 : -1)]);
  return [s, toggle] as const;
}
export function SortHead({ cols, sort, onSort }: { cols: [string, string][]; sort: Sort; onSort: (k: string) => void }) {
  return (
    <thead><tr>{cols.map(([k, l]) => (
      <th key={l} aria-sort={k && sort[0] === k ? (sort[1] > 0 ? 'ascending' : 'descending') : undefined}>
        {k ? <button onClick={() => onSort(k)}>{l}{sort[0] === k ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''}</button> : l}
      </th>
    ))}</tr></thead>
  );
}
export function sortBy<T>(rows: T[], key: (r: T) => string | number, dir: number) {
  return rows.slice().sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
}

/** Text input that commits on change (blur or Enter), like the reference's `change` events. */
export function Field({ value, onCommit, ...rest }: { value: string | number | undefined; onCommit: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(String(value ?? ''));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(String(value ?? '')); }, [value]);
  const commit = () => { if (v !== String(value ?? '')) onCommit(v); };
  return <input {...rest} value={v} onChange={e => { setV(e.target.value); if (rest.type === 'date') onCommit(e.target.value); }}
    onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; if (rest.type !== 'date') commit(); }}
    onKeyDown={e => { if (e.key === 'Enter' && rest.type !== 'date') { (e.target as HTMLInputElement).blur(); } }} />;
}
export function Area({ value, onCommit, ...rest }: { value: string | undefined; onCommit: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value ?? '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(value ?? ''); }, [value]);
  return <textarea {...rest} value={v} onChange={e => setV(e.target.value)} onFocus={() => { focused.current = true; }}
    onBlur={() => { focused.current = false; if (v !== (value ?? '')) onCommit(v); }} />;
}
export const Opts = ({ arr, blank }: { arr: string[]; blank?: string }) => (
  <>{blank != null && <option value="">{blank}</option>}{arr.map(o => <option key={o} value={o}>{o}</option>)}</>
);

/** Props for a clickable row that opens the deal panel (mouse or keyboard). */
export function useOpen() {
  const { openPanel } = useStore();
  return (id: string, dep?: boolean, cls = 'rl') => ({
    className: cls, tabIndex: 0, role: 'button' as const,
    onClick: (e: { target: EventTarget }) => { if (!(e.target as HTMLElement).closest('input,select,button:not(.pt)')) openPanel(id, dep); },
    onKeyDown: (e: { key: string; target: EventTarget; currentTarget: EventTarget; preventDefault: () => void }) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); openPanel(id, dep); } },
  });
}

/** Shown in place of an empty list: what the screen is for, and how to fill it. */
export function Guide({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return <div className="card guide"><h2>{title}</h2><div className="sm">{children}</div>{actions && <div className="oa" style={{ marginTop: 12 }}>{actions}</div>}</div>;
}
