import {localSessionDay,validSessionDay} from './sessionIntegrity.js';
export const CATCH_UP_MS=60*60*1000;
const validTime=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function collectReminders(tasks=[],projects=[]){
 const result=[];
 for(const [type,items] of [['task',tasks],['project',projects]]){
  for(const item of items){
   if(!item?.id||item.completed||item.archived||item.inactive)continue;
   const project=type==='project';
   const time=item.reminderTime||(project?item.startTime:'');
   const kind=item.reminderType||(project&&item.startDate?'notification':'none');
   if(!validTime(time)||!['alarm','notification'].includes(kind))continue;
   const schedule=project&&item.startDate?'date':item.reminderSchedule||(!project&&item.dueDate?'date':'always');
   const date=item.reminderDate||(project?item.startDate:item.dueDate)||'';
   const weekdays=Array.isArray(item.reminderWeekdays)?[...new Set(item.reminderWeekdays.filter(n=>Number.isInteger(n)&&n>=0&&n<=6))]:[];
   if(!['always','weekdays','date'].includes(schedule)||(schedule==='date'&&!validSessionDay(date))||(schedule==='weekdays'&&!weekdays.length))continue;
   const title=project?'Project Reminder':'Task Reminder';
   const body=project?(schedule==='date'?'Scheduled Project: ':"Today's Project: ")+item.name+'.':'Reminder: '+item.title;
   result.push({id:type+':'+item.id,itemId:item.id,type,time,schedule,date,weekdays,title,body,isAlarm:kind==='alarm',createdAt:item.createdTimestamp||'',legacyKey:item.reminderTriggeredFor||''});
  }
 }
 return result;
}
export function dueReminders(reminders,now=new Date(),ledger={}){
 const found=[];
 const end=now.getTime();
 const first=new Date(end-CATCH_UP_MS);
 for(const item of reminders){
  for(const day of [first,now]){
   const date=localSessionDay(day);
   if(item.schedule==='date'&&item.date!==date)continue;
   if(item.schedule==='weekdays'&&!item.weekdays.includes(day.getDay()))continue;
   const [h,m]=item.time.split(':').map(Number);
   const when=new Date(day.getFullYear(),day.getMonth(),day.getDate(),h,m);
   const stamp=when.getTime(),key=item.id+'|'+date+':'+item.time;
   if(stamp>end||end-stamp>CATCH_UP_MS||ledger[key]||found.some(x=>x.key===key))continue;
   // A newly created reminder for the current minute is valid; older slots are not.
   const created=Date.parse(item.createdAt);
   if(Number.isFinite(created)&&stamp+60000<=created)continue;
   if(item.legacyKey===date+':'+item.time)continue;
   found.push({...item,key,scheduledAt:stamp,late:end-stamp>=60000});
  }
 }
 return found.sort((a,b)=>a.scheduledAt-b.scheduledAt);
}
export function readReminderLedger(storage,key){
 try{const data=JSON.parse(storage.getItem(key)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}catch{return {}}
}
export function claimReminder(storage,key,ledger,event,now=Date.now()){
 if(ledger[event.key])return false;
 // Re-read immediately: another tab may already have claimed this occurrence.
 const saved=readReminderLedger(storage,key);
 if(saved[event.key]){ledger[event.key]=saved[event.key];return false}
 const recent=Object.fromEntries(Object.entries({...saved,...ledger}).filter(([,stamp])=>Number.isFinite(stamp)&&stamp>=now-35*86400000));
 recent[event.key]=now;
 try{storage.setItem(key,JSON.stringify(recent))}catch{/* still deduplicate in this open process */}
 Object.assign(ledger,recent);
 return true;
}
