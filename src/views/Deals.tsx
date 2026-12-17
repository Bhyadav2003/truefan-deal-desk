import { useRef, useState, type KeyboardEvent } from 'react';
import { AES, amt, BOARD, closeOf, days, fdate, FDES, inr, isForm, isOpen, num, prob, score, SRCN, STAGES, stalled, today } from '../../shared/logic';
import type { Deal } from '../../shared/types';
import { useStore } from '../store';
import { Av, B, SortHead, sortBy, SrcChip, TierChip, useOpen, useSort } from '../ui';

export default function Deals() {
  const { deals, S, team, canEdit, saveDeal, openPanel } = useStore();
  const open$ = useOpen();
  const [layout, setLayout] = useState<'board' | 'table'>('board');
  const [ft, setFt] = useState(''), [fo, setFo] = useState(''), [fs, setFs] = useState(''), [fop, setFop] = useState('open');
  const [sort, toggle] = useSort(['score', -1], ['company', 'stage', 'ae', 'close']);
  const [dragId, setDragId] = useState<string | null>(null), [over, setOver] = useState<string | null>(null);
  const [live, setLive] = useState('');
  const boardRef = useRef<HTMLDivElement>(null);
  const ed = canEdit('deals');
  const A = (d: Deal) => amt(d, S), P = (st: string) => prob(st, S);
  const people = [...AES(team), ...FDES(team)];

  const ds = deals.filter(d => (!fs || SRCN(d) === fs) && (fop === 'all' || isOpen(d)) && (!ft || String(score(d).tier) === ft) && (!fo || d.ae === fo || d.fde === fo));
  const tot = ds.reduce((a, d) => a + A(d), 0);
  const stages = fop === 'all' ? STAGES : BOARD;

  function move(d: Deal, st: string) {
    if (!ed || d.stage === st) return;
    const at = new Date().toISOString();
    saveDeal(d.id, { stage: st, lastTouchAt: at, touches: [...(d.touches || []), { at, kind: 'Note', note: `Moved to ${st}`, by: d.ae || '' }] });
    setLive(`${d.company} moved to ${st}.`);
  }
  function cardKey(e: KeyboardEvent<HTMLDivElement>, d: Deal) {
    if (e.key === 'Enter') { openPanel(d.id); return; }
    if (!e.shiftKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    e.preventDefault();
    if (!ed) { setLive('View only: you cannot move deals.'); return; }
    const i = stages.indexOf(d.stage), j = i + (e.key === 'ArrowRight' ? 1 : -1);
    if (i < 0 || j < 0 || j >= stages.length) return;
    move(d, stages[j]);
    setTimeout(() => (boardRef.current?.querySelector(`[data-id="${CSS.escape(d.id)}"]`) as HTMLElement | null)?.focus(), 50);
  }

  const keyFn: Record<string, (d: Deal) => string | number> = { company: d => d.company, amount: d => A(d), score: d => score(d).total + (4 - score(d).tier) * 100, stage: d => STAGES.indexOf(d.stage), ae: d => d.ae || '', close: d => closeOf(d), touch: d => days(d.lastTouchAt || d.receivedAt) ?? 0 };
  const rows = sortBy(ds, keyFn[sort[0]], sort[1]);

  return (
    <section className="view on" id="v-deals">
      <div className="vh"><div><h1>Deals</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>{ds.length} deals · {inr(tot)} · weighted {inr(ds.filter(isOpen).reduce((a, d) => a + A(d) * P(d.stage) / 100, 0))}</p></div>
        <div className="tg" role="group" aria-label="Layout"><button aria-pressed={layout === 'board'} onClick={() => setLayout('board')}>Board</button><button aria-pressed={layout === 'table'} onClick={() => setLayout('table')}>Table</button></div></div>
      <div className="tools">
        <select aria-label="Tier" value={ft} onChange={e => setFt(e.target.value)}><option value="">All tiers</option><option value="1">Tier 1</option><option value="2">Tier 2</option><option value="3">Tier 3</option></select>
        <select aria-label="Owner" value={fo} onChange={e => setFo(e.target.value)}><option value="">All owners</option>{people.map(p => <option key={p}>{p}</option>)}</select>
        <select aria-label="Source" value={fs} onChange={e => setFs(e.target.value)}><option value="">All sources</option><option>Website form</option><option>Email</option><option>Account expansion</option></select>
        <select aria-label="Status" value={fop} onChange={e => setFop(e.target.value)}><option value="open">Open deals</option><option value="all">All deals</option></select>
      </div>
      <p className="sr-only" aria-live="polite">{live}</p>
      {layout === 'board' ? <>
        <p className="kbd-hint">{ed ? 'Drag a card to another stage, or focus it and press Shift + ← / → to move it. Enter opens the deal.' : 'View only: you can open deals but not move them.'}</p>
        <div className="board" ref={boardRef}>
          {stages.map(st => {
            const c = ds.filter(d => d.stage === st).sort((a, b) => score(a).tier - score(b).tier || A(b) - A(a));
            return (
              <div key={st} className={`col${over === st ? ' over' : ''}`} data-stage={st} aria-label={`${st}, ${c.length} deals`} role="list"
                onDragOver={e => { if (!dragId) return; e.preventDefault(); setOver(st); }}
                onDragLeave={e => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setOver(o => (o === st ? null : o)); }}
                onDrop={e => { e.preventDefault(); const d = deals.find(x => x.id === dragId); if (d) move(d, st); setDragId(null); setOver(null); }}>
                <div className="ch">{st}<span>{c.length}</span></div><div className="cv">{inr(c.reduce((a, d) => a + A(d), 0))} · {P(st)}%</div>
                {c.map(d => {
                  const s = score(d), w = !d.firstReplyAt && isOpen(d);
                  return (
                    <div key={d.id} className={`dc${dragId === d.id ? ' drag' : ''}`} draggable={ed} data-id={d.id} tabIndex={0} role="listitem"
                      aria-label={`${d.company}, ${st}, Tier ${s.tier}, ${inr(A(d))}`}
                      onDragStart={e => { if (!ed) { e.preventDefault(); return; } setDragId(d.id); try { e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; } catch { /* ignore */ } }}
                      onDragEnd={() => { setDragId(null); setOver(null); }}
                      onClick={() => openPanel(d.id)} onKeyDown={e => cardKey(e, d)}>
                      <div className="r"><B>{d.company}</B><TierChip t={s.tier} /></div>
                      <div className="r"><span>{inr(A(d))}</span><Av n={d.ae} /></div>
                      <div className="r"><span className={`sm ${w || stalled(d) ? 'late' : 'mute'}`}>{w ? 'Awaiting reply' : stalled(d) ? 'Stalled' : 'Close ' + fdate(closeOf(d))}</span>{isForm(d) && <SrcChip d={d} />}</div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div></>
        : <div className="card" style={{ padding: '6px 10px' }}><div className="scroll"><table className="stack">
          <SortHead sort={sort} onSort={toggle} cols={[['company', 'Deal'], ['amount', 'Amount'], ['score', 'Score'], ['stage', 'Stage'], ['ae', 'Owner'], ['close', 'Close date'], ['', 'Next step'], ['touch', 'Last activity']]} />
          <tbody>{rows.map(d => {
            const s = score(d), lt = days(d.lastTouchAt), w = !d.firstReplyAt && isOpen(d);
            return <tr key={d.id} {...open$(d.id)}>
              <td><B>{d.company}</B> <SrcChip d={d} /><br /><span className="sm mute">{d.industry || ''}{d.employees ? ' · ' + num(d.employees) + ' people' : ''}</span></td>
              <td>{inr(A(d))}</td><td><TierChip t={s.tier} /> {s.total}</td>
              <td className="sm">{d.stage}<br /><span className="mute">{P(d.stage)}%</span></td>
              <td><Av n={d.ae} /> <span className="sm">{d.ae || ''}</span></td>
              <td className="sm">{fdate(closeOf(d))}</td>
              <td className="sm">{d.nextStep || ''}{d.nextDate && <><br /><span className={d.nextDate < today() && isOpen(d) ? 'late' : 'mute'}>{fdate(d.nextDate)}</span></>}</td>
              <td className={`sm ${w ? 'late' : ''}`}>{w ? 'No reply yet' : lt === null ? '–' : lt === 0 ? 'Today' : lt + ' d ago'}</td>
            </tr>;
          })}</tbody></table></div></div>}
    </section>
  );
}
