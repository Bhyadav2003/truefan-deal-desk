import { useState, type FormEvent } from 'react';
import { AES, FDES, fdate, isOpen, now, today, uid, ymd } from '../../shared/logic';
import type { Deal, Task } from '../../shared/types';
import { useStore } from '../store';
import { Av } from '../ui';

/** Deal next steps plus your own tasks. */
export function allTasks(deals: Deal[], tasks: Task[]): Task[] {
  const dt = deals.filter(d => isOpen(d) && d.nextStep).map(d => ({ id: 'deal:' + d.id, title: d.nextStep!, due: d.nextDate || '', owner: d.ae || '', dealId: d.id, done: false, fromDeal: true }));
  return [...dt, ...tasks];
}

export default function Tasks() {
  const { deals, dealMap, tasks, team, canEdit, saveDeal, addTask, patchTask, openPanel } = useStore();
  const ed = canEdit('tasks');
  const [title, setTitle] = useState(''), [due, setDue] = useState(''), [owner, setOwner] = useState(''), [dealId, setDealId] = useState('');
  const people = [...AES(team), ...FDES(team)];
  const T = allTasks(deals, tasks), t0 = today(), wk = ymd(new Date(now() + 7 * 864e5));
  const open = T.filter(t => !t.done);
  const groups: [string, Task[]][] = [['Overdue', open.filter(t => t.due && t.due < t0)], ['Today', open.filter(t => t.due === t0)], ['This week', open.filter(t => t.due && t.due > t0 && t.due <= wk)], ['Later', open.filter(t => !t.due || t.due > wk)], ['Done', T.filter(t => t.done).slice(-6)]];

  function add(e: FormEvent) {
    e.preventDefault();
    const t = title.trim(); if (!t) return;
    addTask({ id: uid('t'), title: t, due, owner, dealId, done: false, createdAt: new Date().toISOString() });
    setTitle(''); setDue(''); setOwner(''); setDealId('');
  }
  function check(t: Task, checked: boolean) {
    if (t.fromDeal) {
      const d = dealMap.get(t.dealId!); if (!d) return;
      const at = new Date().toISOString();
      saveDeal(d.id, { nextStep: '', nextDate: '', lastTouchAt: at, touches: [...(d.touches || []), { at, kind: 'Task', note: 'Done: ' + d.nextStep, by: d.ae || '' }] });
    } else patchTask(t.id, { done: checked, doneAt: checked ? new Date().toISOString() : '' });
  }

  const shown = groups.filter(g => g[1].length);
  return (
    <section className="view on" id="v-tasks"><div className="vh"><div><h1>Tasks</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>Deal next steps and your own to-dos, by due date</p></div></div>
      <div className="card" style={{ marginBottom: 16 }}><form className="tadd" onSubmit={add}>
        <input placeholder="New task" aria-label="Task" value={title} onChange={e => setTitle(e.target.value)} disabled={!ed} />
        <input type="date" aria-label="Due date" value={due} onChange={e => setDue(e.target.value)} disabled={!ed} />
        <select aria-label="Owner" value={owner} onChange={e => setOwner(e.target.value)} disabled={!ed}><option value="">Owner</option>{people.map(p => <option key={p}>{p}</option>)}</select>
        <select aria-label="Deal" value={dealId} onChange={e => setDealId(e.target.value)} disabled={!ed}><option value="">No deal</option>{deals.filter(isOpen).sort((a, b) => (a.company < b.company ? -1 : 1)).map(d => <option key={d.id} value={d.id}>{d.company}</option>)}</select>
        <button disabled={!ed}>Add task</button></form></div>
      <div className="card">{shown.length ? shown.map(([n, ts]) => <div key={n}>
        <div className="tgrp">{n} · {ts.length}</div>
        {ts.slice().sort((a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1)).map(t => {
          const d = t.dealId ? dealMap.get(t.dealId) : undefined;
          return <div className="tk" key={t.id}>
            <input type="checkbox" checked={!!t.done} disabled={!ed} onChange={e => check(t, e.target.checked)} aria-label={`Complete ${t.title}`} />
            <div className={d ? 'rl' : undefined} onClick={d ? () => openPanel(d.id) : undefined} tabIndex={d ? 0 : undefined} role={d ? 'button' : undefined} onKeyDown={d ? e => { if (e.key === 'Enter') openPanel(d.id); } : undefined}>
              <span style={t.done ? { textDecoration: 'line-through', color: 'var(--mute)' } : undefined}>{t.title}</span><br />
              <span className="sm mute">{d ? d.company + ' · ' : ''}{t.fromDeal ? 'deal next step' : 'task'}</span></div>
            <div style={{ textAlign: 'right' }}><span className={`sm ${n === 'Overdue' ? 'late' : 'mute'}`}>{t.due ? fdate(t.due) : 'No date'}</span><br /><Av n={t.owner} /></div>
          </div>;
        })}</div>) : <p className="mute">No tasks.</p>}</div>
    </section>
  );
}
