import {futureStartDefault,validFutureStart} from './projectStart.js';
const timePattern=/^([01]\d|2[0-3]):[0-5]\d$/;
export function weekdayOptions(now=new Date(),time='',week=0){
 const monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-((monday.getDay()+6)%7)+7*week);
 const today=new Date(now);today.setHours(0,0,0,0);
 return Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);const [h,m]=timePattern.test(time)?time.split(':').map(Number):[23,59];const end=new Date(d);end.setHours(h,m,0,0);return {day:d.getDay(),short:d.toLocaleString('default',{weekday:'short'}),date:d.toLocaleString('default',{day:'numeric',month:'short'}),past:d<today||end<=now};});
}
export function reminderValidation(target,time,now=new Date()){
 if(!target||target.reminderType==='none'||!target.reminderType)return '';
 if(!timePattern.test(time))return 'Please choose a valid reminder time.';
 const schedule=target.reminderSchedule||'always';
 if(schedule==='date'&&!validFutureStart(target.reminderDate||'',time,now))return 'Please choose a future date and time.';
 if(schedule==='weekdays'&&!(target.reminderWeekdays||[]).some(n=>Number.isInteger(n)&&n>=0&&n<=6))return 'Please select at least one weekday.';
 return '';
}
export function nextReminderLabel(target,time,now=new Date()){
 if(reminderValidation(target,time,now)||!target?.reminderType||target.reminderType==='none')return '';
 if(target.reminderSchedule==='date')return '';
 const [h,m]=time.split(':').map(Number);
 for(let i=0;i<=7;i++){const d=new Date(now);d.setDate(d.getDate()+i);d.setHours(h,m,0,0);if(d<=now)continue;if(target.reminderSchedule==='weekdays'&&!target.reminderWeekdays.includes(d.getDay()))continue;return d.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}
 return '';
}
export function projectScheduleError(date,time,now=new Date()){
 if(!date||!time)return 'Please choose a start date and time.';
 return validFutureStart(date,time,now)?'':'Please choose a future date and time. The selected time has already passed or is invalid.';
}
