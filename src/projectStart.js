// Keep creation timestamps separate from optional future schedules.
export function futureStartDefault(now=new Date()){
 const d=new Date(now.getTime()+60000);d.setSeconds(0,0);
 const pad=n=>String(n).padStart(2,'0');
 return {date:[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),time:pad(d.getHours())+':'+pad(d.getMinutes())};
}
export function validFutureStart(date,time,now=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time))return false;
 const [y,m,d]=date.split('-').map(Number),[h,min]=time.split(':').map(Number);
 const start=new Date(y,m-1,d,h,min);
 return start.getFullYear()===y&&start.getMonth()===m-1&&start.getDate()===d&&start.getHours()===h&&start.getMinutes()===min&&start.getTime()>now.getTime();
}
export function projectStartFields(enabled,date,time,now=new Date()){
 if(enabled&&!validFutureStart(date,time,now))throw Error('Choose a future start date and time.');
 return {createdTimestamp:now.toISOString(),startDate:enabled?date:'',startTime:enabled?time:''};
}
