import React from 'react';
import { ArrowLeft, X, Lock, Clock, Calendar, History } from 'lucide-react';
import { buildProjectHistory, sessionStart } from './projectHistoryModel.js';
import './ProjectHistory.css';

const dateText=(v:any)=>v?new Date(v+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'Not recorded';
const timeText=(v:any)=>v?v.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'Time not recorded';
const duration=(n:number)=>{const m=Math.round(n);return Math.floor(m/60)+'h '+m%60+'m';};
const days=(n:number|null)=>n===null?'Not recorded':n+' '+(n===1?'day':'days');
type Props={project:any;tasks:any[];sessions:any[];deletedHistory:any;today:string;onClose:()=>void};
export default function ProjectHistory({project,tasks,sessions,deletedHistory,today,onClose}:Props){
 const h=buildProjectHistory(project,tasks,sessions,deletedHistory,today);
 const stat=(label:string,value:React.ReactNode,sub?:string)=><div className="ph-stat" key={label}><span>{label}</span><strong>{value}</strong>{sub&&<small>{sub}</small>}</div>;
 const statusLabel=(s:string)=>s==='recorded'?'Focus recorded before tick':s==='uncertain'?'Timing not verifiable':'No recorded focus before tick';
 React.useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[onClose]);
 return <div className="ph-page" data-project-history role="dialog" aria-modal="true" aria-label={project.name+' project history'}>
  <header className="ph-header"><button type="button" onClick={onClose} aria-label="Back to projects" autoFocus><ArrowLeft size={17}/> Back</button><div className="ph-heading"><History size={18}/><span>Project History</span></div><button type="button" onClick={onClose} aria-label="Close project history"><X size={19}/></button></header>
  <main className="ph-body">
   <div className="ph-hero"><div><div className="ph-kicker">PROJECT RECORD</div><h2><i style={{background:project.color||'#60a5fa'}}/>{project.name}</h2><p>Past activity, completion marks and recorded focus time.</p></div><span className="ph-lock"><Lock size={14}/> Read only</span></div>
   <section aria-label="Project timeline"><h3><Calendar size={17}/> Project timeline</h3><div className="ph-grid ph-timeline">
   {stat('Created on',dateText(h.creation.day),timeText(h.creation.time)+(h.creation.source==='From creation ID'?' · from creation ID':''))}
   {stat('Scheduled start',dateText(project.startDate),project.startDate?(project.startTime||'Time not set'):'No schedule set')}
   {stat('First recorded focus',h.first?dateText(h.first.date):'Not recorded',h.first?(sessionStart(h.first)?sessionStart(h.first)+' · estimated start':'Time not recorded'):'No linked saved sessions')}
   {stat('Project age',days(h.age),h.sinceFirst===null?'Actual start not recorded':days(h.sinceFirst)+' since first recorded focus')}
   </div></section>
   <section aria-label="Past task totals"><h3><Clock size={17}/> Past marked-complete tasks</h3><div className="ph-grid">
   {stat('Total ticked',h.rows.length)}
   {stat('Focus recorded before tick',h.recorded)}
   {stat('No recorded focus before tick',h.unrecorded)}
   {stat('Timing not verifiable',h.uncertain)}
   {stat('Saved focus time',duration(h.minutes),'Past ticked tasks only')}
   {stat('Days worked',h.days,'Distinct dates with saved focus')}
   </div><p className="ph-note">A completion tick is not proof that a task was actually finished. Counts use saved focus records, not estimated Pomodoro counts. Sessions below 15 minutes are not saved by the existing timer.</p></section>
   <section aria-label="Historical task list"><div className="ph-section-title"><h3><History size={17}/> Task history</h3><span>Before {dateText(today)}</span></div>
    {h.rows.length===0?<div className="ph-empty">No eligible past marked-complete tasks yet.<small>Today, future, unticked and deleted tasks are excluded.</small></div>:
    <div className="ph-list">{h.rows.map(r=><article className="ph-task" key={r.id} data-history-task={r.id}>
      <div className="ph-task-top"><strong>{r.title}</strong><span className={'ph-status '+r.status}>{statusLabel(r.status)}</span></div>
      <div className="ph-task-grid">
       <div><small>Created</small><span>{dateText(r.created.day)}</span><small>{timeText(r.created.time)}</small></div>
       <div><small>Marked complete</small><span>{dateText(r.completedDay)}</span><small>{timeText(r.completedTime)}</small></div>
       <div><small>Saved focus</small><span>{duration(r.minutes)}</span><small>{days(r.days)} worked</small></div>
       <div><small>Calendar time to tick</small><span>{days(r.elapsedDays)}</span><small>Due: {r.scheduled?dateText(r.scheduled):'Not set'}</small></div>
      </div>
      <details><summary>Session records ({r.work.length})</summary>{r.work.length?<div className="ph-session-list">{r.work.map((s:any,i:number)=><div key={s.id||i}><span>{dateText(s.date)}</span><span>{sessionStart(s)||'Unknown time'}{sessionStart(s)?' · estimated start':''}</span><strong>{duration(Number(s.durationMins))}</strong></div>)}</div>:<p className="ph-note">No saved focus session for this task in the selected past period.</p>}</details>
     </article>)}</div>}
   </section>
   <p className="ph-note">History reflects the currently saved project and task records, with exact project/task IDs. Deleted records are excluded; no data can be edited or removed here. Older records may lack exact timestamps. This is a read-only report, not a tamper-proof audit log.</p>
  </main>
 </div>;
}
