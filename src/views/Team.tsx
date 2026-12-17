import { useState, type FormEvent } from 'react';
import { acc, MODS, RDEF, RDESC } from '../../shared/logic';
import type { Level } from '../../shared/types';
import { useStore } from '../store';
import { Av, B } from '../ui';

const LV: Record<Level, string> = { edit: 'Edit', view: 'View', none: 'None' };

export default function Team() {
  const { team, canEdit, patchMember, invite, toast } = useStore();
  const ed = canEdit('team');
  const [n, setN] = useState(''), [e, setE] = useState(''), [t, setT] = useState(''), [r, setR] = useState('Account executive');
  const [busy, setBusy] = useState(false);

  async function add(ev: FormEvent) {
    ev.preventDefault();
    if (!n.trim() || !e.trim()) return;
    setBusy(true);
    try { await invite({ name: n.trim(), email: e.trim(), title: t.trim(), role: r }); setN(''); setE(''); setT(''); }
    catch (err) { toast((err as Error).message); }
    setBusy(false);
  }

  return (
    <section className="view on" id="v-team">
      <div className="vh"><div><h1>Team and access</h1><p className="mute" style={{ margin: '6px 0 0' }}>Assign roles and choose what each person can see or change in the TrueFan AI Deal Desk.</p></div></div>
      <div className="card"><h2>Roles</h2><div className="rolecard">{Object.keys(RDEF).map(role => <div key={role}><B>{role}</B> <span className="sm mute">· {team.filter(m => m.role === role).length}</span><p className="sm mute" style={{ margin: '4px 0 0' }}>{RDESC[role]}</p></div>)}</div></div>
      <div className="card" style={{ marginTop: 16, padding: '14px 10px' }}><h2 style={{ padding: '0 8px' }}>Members and module access</h2>
        <p className="sm mute" style={{ margin: '-6px 8px 10px' }}>Edit can change records, View is read-only, None hides the module. A change here overrides the role default.</p>
        <div className="scroll"><table className="mx"><thead><tr><th>Member</th><th>Role</th><th>Status</th>{MODS.map(m => <th key={m[0]}>{m[1]}</th>)}</tr></thead>
          <tbody>{team.map(m => <tr key={m.id}>
            <td><Av n={m.name} /> <B>{m.name}</B><br /><span className="sm mute">{m.title || ''} · {m.email}</span></td>
            <td><select value={m.role} disabled={!ed} aria-label={`Role of ${m.name}`} onChange={ev => patchMember(m.id, { role: ev.target.value })}>{Object.keys(RDEF).map(x => <option key={x}>{x}</option>)}</select></td>
            <td><select value={m.status} disabled={!ed} aria-label={`Status of ${m.name}`} onChange={ev => patchMember(m.id, { status: ev.target.value })}>{['Active', 'Invited', 'Suspended'].map(x => <option key={x}>{x}</option>)}</select></td>
            {MODS.map(([k, l]) => {
              const v = acc(k, m), ov = m.access && m.access[k];
              return <td key={k}><select className={`lv-${v[0]}`} value={v} disabled={!ed || m.role === 'Admin'} aria-label={`${m.name} ${l}`} style={ov ? { borderColor: 'var(--br)' } : undefined}
                onChange={ev => patchMember(m.id, { access: { [k]: ev.target.value as Level } })}>{(['edit', 'view', 'none'] as Level[]).map(x => <option key={x} value={x}>{LV[x]}</option>)}</select></td>;
            })}
          </tr>)}</tbody></table></div></div>
      <div className="card" style={{ marginTop: 16 }}><h2>Invite a team member</h2>
        <form className="tadd" onSubmit={add}>
          <input placeholder="Full name" aria-label="Full name" value={n} onChange={ev => setN(ev.target.value)} disabled={!ed} />
          <input type="email" placeholder="Work email" aria-label="Work email" value={e} onChange={ev => setE(ev.target.value)} disabled={!ed} />
          <input placeholder="Title" aria-label="Title" value={t} onChange={ev => setT(ev.target.value)} disabled={!ed} />
          <select aria-label="Role" value={r} onChange={ev => setR(ev.target.value)} disabled={!ed}>{Object.keys(RDEF).filter(x => x !== 'Admin').map(x => <option key={x}>{x}</option>)}</select>
          <button disabled={!ed || busy}>Invite</button></form>
        <p className="sm mute" style={{ margin: '12px 0 0' }}>Access is applied in this app for whoever is selected in "Viewing as" at the top, and the API checks the same rules on every request. In production it would be enforced through the company's single sign-on and database rules.</p></div>
    </section>
  );
}
