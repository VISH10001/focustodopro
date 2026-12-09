import React, { useState } from 'react';
import { Clock, Keyboard } from 'lucide-react';
import './ReminderClock.css';

type Props = { initialTime: string; onCancel: () => void; onConfirm: (time: string) => void };
const pad = (n: number) => String(n).padStart(2, '0');
const valid = (s: string, max: number) => /^\d{1,2}$/.test(s) && Number(s) <= max;
const pos = (v: number, count: number, r: number) => ({ x: 120 + Math.sin(v * 2 * Math.PI / count) * r, y: 120 - Math.cos(v * 2 * Math.PI / count) * r });

export default function ReminderClock({ initialTime, onCancel, onConfirm }: Props) {
  const [hour, setHour] = useState(initialTime.slice(0, 2));
  const [minute, setMinute] = useState(initialTime.slice(3, 5));
  const [part, setPart] = useState<'hour' | 'minute'>('hour');
  const [keyboard, setKeyboard] = useState(false);
  const hours = part === 'hour';
  const h = valid(hour, 23) ? Number(hour) : 0;
  const m = valid(minute, 59) ? Number(minute) : 0;
  const selected = hours ? h : m;
  const radius = hours && (h === 0 || h > 12) ? 65 : 94;
  const hand = pos(selected, hours ? 12 : 60, radius);
  const select = (value: number) => {
    if (hours) { setHour(pad(value)); setPart('minute'); }
    else setMinute(pad(value));
  };
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) * 240 / r.width - 120;
    const y = (e.clientY - r.top) * 240 / r.height - 120;
    if (Math.hypot(x, y) < 20) return;
    const angle = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
    if (hours) {
      const n = Math.round(angle / (2 * Math.PI) * 12) % 12;
      select(Math.hypot(x, y) < 80 ? (n === 0 ? 0 : n + 12) : (n || 12));
    } else select(Math.round(angle / (2 * Math.PI) * 60) % 60);
  };
  const onKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const delta = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1;
    if (hours) setHour(pad((h + delta + 24) % 24));
    else setMinute(pad((m + delta + 60) % 60));
  };
  return <div className="reminder-clock-overlay" onClick={onCancel}>
    <section className="reminder-clock-dialog" role="dialog" aria-modal="true" aria-label="Reminder time" onClick={e=>e.stopPropagation()}>
      <div className="reminder-clock-caption">Reminder time</div>
      <div className="reminder-clock-fields">
        {keyboard ? <>
          <label><input aria-label="Hour (0–23)" inputMode="numeric" maxLength={2} value={hour} onChange={e=>setHour(e.target.value.replace(/[^0-9]/g,''))} autoFocus/><small>Hour</small></label>
          <span>:</span>
          <label><input aria-label="Minute (0–59)" inputMode="numeric" maxLength={2} value={minute} onChange={e=>setMinute(e.target.value.replace(/[^0-9]/g,''))}/><small>Minute</small></label>
        </> : <>
          <button type="button" aria-label="Select hour" aria-pressed={hours} onClick={()=>setPart('hour')}>{pad(h)}</button>
          <span>:</span>
          <button type="button" aria-label="Select minute" aria-pressed={!hours} onClick={()=>setPart('minute')}>{pad(m)}</button>
        </>}
      </div>
      {!keyboard && <svg className="reminder-clock-face" viewBox="0 0 240 240" aria-label={hours?'Select hour on clock':'Select minute on clock'} role="group" tabIndex={0} onKeyDown={onKey} onPointerDown={pick}>
        <circle cx="120" cy="120" r="118" fill="#252528"/>
        <line x1="120" y1="120" x2={hand.x} y2={hand.y} stroke="#d04a70" strokeWidth="2"/>
        <circle cx="120" cy="120" r="3.5" fill="#d04a70"/>
        <circle cx={hand.x} cy={hand.y} r={hours&&radius===65?14:18} fill="#d04a70"/>
        {Array.from({length:hours?24:12},(_,i)=>{
          const value=hours?(i<12?(i||12):i===12?0:i):i*5;
          const p=pos(value,hours?12:60,hours&&i>=12?65:94);
          return <g key={i}><text x={p.x} y={p.y} dominantBaseline="central" textAnchor="middle" fontSize={hours&&i>=12?11:13} fill={value===selected?'#fff':'#b8b8be'}>{hours&&i<12?value:pad(value)}</text></g>;
        })}
        {!hours&&m%5!==0&&<text x={hand.x} y={hand.y} dominantBaseline="central" textAnchor="middle" fontSize="12" fill="#fff">{pad(m)}</text>}
      </svg>}
      {keyboard&&(!valid(hour,23)||!valid(minute,59))&&<p className="reminder-clock-error">Enter a valid time (00:00–23:59).</p>}
      <footer><button type="button" className="reminder-clock-switch" aria-label={keyboard?'Use clock dial':'Use keyboard input'} onClick={()=>setKeyboard(!keyboard)}>{keyboard?<Clock size={18}/>:<Keyboard size={18}/>}</button><button type="button" onClick={onCancel}>Cancel</button><button type="button" disabled={!valid(hour,23)||!valid(minute,59)} onClick={()=>onConfirm(pad(h)+':'+pad(m))}>OK</button></footer>
    </section>
  </div>;
}
