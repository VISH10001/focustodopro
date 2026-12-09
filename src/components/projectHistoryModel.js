// Read-only derived history. Never infer work from estimated or completed Pomodoro counters.
const dayRE=/^\d{4}-\d{2}-\d{2}$/;
const validDay=x=>typeof x==='string'&&dayRE.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
export const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dayDiff=(a,b)=>validDay(a)&&validDay(b)?Math.max(0,Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)):null;
const timestamp=x=>typeof x==='string'&&x.includes('T')&&Number.isFinite(Date.parse(x))?new Date(x):null;
export function createdStamp(item,prefix){
 const explicit=timestamp(item.createdTimestamp)||timestamp(item.createdAt);
 if(explicit)return {day:localDay(explicit),time:explicit,source:'Recorded'};
 const m=new RegExp('^'+prefix+'-(\\d{13})$').exec(String(item.id||''));
 if(m){const date=new Date(Number(m[1]));if(Number.isFinite(date.getTime())&&date.getFullYear()>=2000&&date.getFullYear()<=2100)return {day:localDay(date),time:date,source:'From creation ID'};}
 return {day:validDay(item.createdAt)?item.createdAt:null,time:null,source:'Date only'};
}
export function sessionStart(s){
 if(!validDay(s.date)||s.startHour===null||s.startHour===''||s.startHour===undefined||!Number.isFinite(Number(s.startHour)))return null;
 const mins=Math.round(Number(s.startHour)*60);
 if(mins<0||mins>=1440)return null;
 return String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
const duration=s=>Number(s.durationMins);
export function buildProjectHistory(project,tasks,sessions,deleted,today){
 const deletedIds=new Set((deleted?.tasks||[]).map(t=>t.id));
 const own=tasks.filter(t=>t.projectId===project.id&&!deletedIds.has(t.id)&&!t.deletedAt);
 const ownIds=new Set(own.map(t=>t.id));
 const seen=new Set();
 const logs=sessions.filter(s=>{
   if(s.projectId!==project.id||!s.taskId||!ownIds.has(s.taskId)||!validDay(s.date)||s.date>today||!Number.isFinite(duration(s))||duration(s)<=0)return false;
   if(s.id&&seen.has(s.id))return false;
   if(s.id)seen.add(s.id);
   return true;
 }).sort((a,b)=>a.date.localeCompare(b.date)||Number(a.startHour||0)-Number(b.startHour||0));
 const byTask=new Map();
 for(const s of logs){if(!byTask.has(s.taskId))byTask.set(s.taskId,[]);byTask.get(s.taskId).push(s);}
 const rows=own.filter(t=>{
   const created=createdStamp(t,'t');
   return t.completed===true&&validDay(t.completedDate)&&t.completedDate<today&&(!validDay(t.dueDate)||t.dueDate<today)&&(!created.day||created.day<today);
 }).map(t=>{
   const created=createdStamp(t,'t');
   const completed=timestamp(t.completedTimestamp);
   const work=(byTask.get(t.id)||[]).filter(s=>s.date<today);
   const before=work.filter(s=>{
     if(s.date<t.completedDate)return true;
     if(s.date>t.completedDate)return false;
     const end=timestamp(s.endedTimestamp);
     if(completed&&end)return end<=completed;
     return false; // legacy same-day ordering is unknown
   });
   const uncertain=work.some(s=>s.date===t.completedDate&&(!completed||!timestamp(s.endedTimestamp)));
   return {id:t.id,title:t.title,created,completedDay:t.completedDate,completedTime:completed,scheduled:validDay(t.dueDate)?t.dueDate:null,
     minutes:work.reduce((a,s)=>a+duration(s),0),days:new Set(work.map(s=>s.date)).size,elapsedDays:dayDiff(created.day,t.completedDate),
     beforeMinutes:before.reduce((a,s)=>a+duration(s),0),status:before.length?'recorded':uncertain?'uncertain':'unrecorded',work};
 }).sort((a,b)=>b.completedDay.localeCompare(a.completedDay)||(b.completedTime?.getTime()||0)-(a.completedTime?.getTime()||0)||a.title.localeCompare(b.title));
 const pastLogs=logs.filter(s=>s.date<today);
 const first=logs[0]||null;
 const creation=createdStamp(project,'proj');
 return {creation,first,age:dayDiff(creation.day,today),sinceFirst:dayDiff(first?.date,today),rows,
   recorded:rows.filter(t=>t.status==='recorded').length,unrecorded:rows.filter(t=>t.status==='unrecorded').length,uncertain:rows.filter(t=>t.status==='uncertain').length,
   minutes:rows.reduce((a,r)=>a+r.minutes,0),days:new Set(rows.flatMap(r=>r.work.map(s=>s.date))).size,
   projectPastMinutes:pastLogs.reduce((a,s)=>a+duration(s),0)};
}
