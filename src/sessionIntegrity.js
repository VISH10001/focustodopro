// Derived reporting records: keep persisted originals intact.
export const localSessionDay = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function validSessionDay(v) {
 return typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
 Number.isFinite(Date.parse(v+'T00:00:00Z')) && new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
}
export function reportableSessions(records,today) {
 const seen=new Set();
 return (Array.isArray(records)?records:[]).flatMap(s=>{
  if(!s || typeof s!=='object' || !validSessionDay(s.date) || (today&&s.date>today)) return [];
  const mins=Number(s.durationMins);
  if(!Number.isFinite(mins)||mins<15)return [];
  if(s.id && seen.has(s.id))return [];
  if(s.id)seen.add(s.id);
  return [{...s,durationMins:mins}];
 });
}
export function mondayOf(day){
 const d=new Date(day+'T00:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return localSessionDay(d);
}
export function captureSessionTask(task,projects){
 const proj=task&&projects.find(p=>p.id===task.projectId);
 const productive=task&&(!task.projectId||task.projectId==='none'||task.projectId==='proj-na');
 return {taskId:task?.id||'',taskTitle:task?.title||'Focus Session',projectId:proj?.id||(task?(productive?'proj-na':task.projectId):'free-focus'),projectName:proj?.name||(task?(productive?'Productive':'Unknown project'):'Free Focus'),projectColor:proj?.color||'#3b82f6'};
}
export function sessionTiming(startMs,endMs){
 const end=new Date(endMs);
 const start=new Date(Math.min(startMs,endMs));
 return {date:localSessionDay(end),startedTimestamp:start.toISOString(),endedTimestamp:end.toISOString(),startHour:start.getHours()+start.getMinutes()/60};
}
