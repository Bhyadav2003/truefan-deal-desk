import { useState } from 'react';
import { isDemo, prob, STAGES } from '../../shared/logic';
import type { Settings } from '../../shared/types';
import { useStore } from '../store';
import { Field } from '../ui';

const F: [keyof Settings, string][] = [['dealMin', 'Smallest typical deal, ₹ (default 10,00,000)'], ['dealMax', 'Largest typical deal, ₹ (default 15,00,000)'], ['campaignsPerYear', 'Campaigns a year at full expansion']];
const W: [string, number][] = [['Company size', 25], ['Stakeholder seniority', 20], ['Use-case breadth', 15], ['Intent signals', 15], ['Fit: B2C-heavy industry, named martech systems', 15], ['Engagement', 10]];

export default function Setup() {
  const { S, canEdit, saveSettings, loadSample, removeSample, deals } = useStore();
  const ed = canEdit('setup');
  const [msg, setMsg] = useState('');

  async function sample() {
    setMsg('Loading…');
    try { const n = await loadSample(); setMsg(n ? `${n} fictional demo deals loaded.` : 'Already loaded.'); } catch (e) { setMsg((e as Error).message); }
  }
  async function unsample() {
    setMsg('Removing…');
    try { const n = await removeSample(); setMsg(`${n} demo deals and their demo conversations removed.`); } catch (e) { setMsg((e as Error).message); }
  }
  const demo = deals.filter(isDemo).length;

  return (
    <section className="view on" id="v-setup"><div className="vh"><div><h1>Deal sizing and priority settings</h1><p className="mute" style={{ margin: '6px 0 0' }}>How deals are valued, scored and forecast. Changes apply to every deal and are saved for the team.</p></div></div>
      <div className="as">
        <div className="card"><h2>Deal sizing</h2><p className="sm mute" style={{ marginTop: 0 }}>A typical TrueFan AI deal is ₹10–15 L. The land estimate places each deal inside this band: larger companies, API or managed delivery and more use cases move it up; unknown size sits mid-band. Expand = campaigns a year at that value. Opportunities in Accounts and health are valued in the same band. A deal's own amount, when set, overrides the estimate.</p>
          <form onSubmit={e => e.preventDefault()}>{F.map(([k, l]) => <label key={k}>{l}<Field type="number" min="0" step="any" disabled={!ed} value={S[k] as number} onCommit={v => saveSettings({ [k]: +v || 0 })} /></label>)}</form></div>
        <div className="card"><h2>Priority score</h2><table><tbody><tr><th>Factor</th><th>Points</th></tr>{W.map(r => <tr key={r[0]}><td className="sm">{r[0]}</td><td>{r[1]}</td></tr>)}</tbody></table>
          <p className="sm mute">Tier 1: score 75+ or 5,000+ employees, reply within 2 hours. Tier 2: 50 to 74, same day. Tier 3: under 50 or under 1,000 employees, nurture.</p></div>
        <div className="card"><h2>Stage probability</h2><table><tbody><tr><th>Stage</th><th>Win probability, %</th></tr>
          {STAGES.map(s => <tr key={s}><td className="sm">{s}</td><td><Field type="number" min="0" max="100" style={{ width: 90 }} aria-label={`${s} probability`} disabled={!ed} value={prob(s, S)}
            onCommit={v => saveSettings({ prob: { ...S.prob, [s]: Math.max(0, Math.min(100, +v || 0)) } })} /></td></tr>)}</tbody></table>
        </div>
        <div className="card"><h2>Fictional demo pipeline</h2>
          <p className="sm mute" style={{ marginTop: 0 }}>Loaded by default so every screen has data to explore: 15 deals and 14 conversations with <b>fictional companies and people</b>, tagged "Fictional demo" everywhere. Remove them in one click when you start using the desk for real; TrueFan's real accounts, the suggested expansion plays and deals you add yourself are kept.</p>
          <p className="sm" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="q" disabled={!ed || demo > 0} onClick={sample}>Load fictional demo pipeline</button>
            <button className="q" disabled={!ed || !demo} onClick={unsample}>Remove demo data</button>
            <span className="mute">{demo ? `${demo} demo deals loaded` : 'Not loaded'}</span> <span>{msg}</span></p></div>
      </div>
    </section>
  );
}
