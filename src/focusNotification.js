import {registerPlugin} from '@capacitor/core';
export const FocusTimer=registerPlugin('FocusTimer');
export const notificationSessionKey=clock=>(clock.sessionId||'break')+':'+clock.phase;
export function makeFocusNotification({clock,status,mode,secondsLeft,stopwatch,recorded=0,estimate=0,task,project}){
 const attribution=clock.attribution||{};
 const isBreak=clock.phase==='break';
 const duration=Math.max(1,Math.round(clock.duration||1));
 const elapsed=mode==='stopwatch'&&!isBreak?Math.max(0,Math.floor(stopwatch)):Math.max(0,duration-secondsLeft);
 return {session:notificationSessionKey(clock),task:isBreak?'':attribution.taskId||'',title:isBreak?'Break':task?.title||attribution.taskTitle||'Free Focus',project:project?.name||attribution.projectName||'Free Focus',color:project?.color||attribution.projectColor||'#3b82f6',mode:isBreak?'countdown':mode,status,phase:clock.phase,duration,elapsed,base:isBreak?0:Math.round(recorded*60),estimate:isBreak?duration:Math.max(1,Math.round(estimate*60)||duration)};
}
export function validFocusAction(event,clock,status){
 return Boolean(event&&status!=='idle'&&event.session===notificationSessionKey(clock)&&['pause','resume','complete','elapsed'].includes(event.action)&&Number.isFinite(event.elapsed)&&event.elapsed>=0);
}
