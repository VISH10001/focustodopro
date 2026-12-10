// Task estimates are independent of changing focus timer settings for new tasks.
import {validSessionDay} from './sessionIntegrity.js';
const positive=n=>Number.isFinite(Number(n))&&Number(n)>0;
export const normalizeTaskEstimate=(value,fallback=25)=>Math.max(1,Math.min(10080,Math.round(positive(value)?Number(value):positive(fallback)?Number(fallback):25)));
export function taskEstimateMinutes(task,focusMinutes=25){
 return positive(task?.estimateMinutes)?Math.min(10080,Number(task.estimateMinutes)):normalizeTaskEstimate((positive(task?.estPomodoros)?Number(task.estPomodoros):1)*normalizeTaskEstimate(focusMinutes));
}
export function recordedTaskMinutes(sessions,today){
 const totals=new Map(),seen=new Set();
 for(const s of sessions||[]){
  if(!s?.taskId||!positive(s.durationMins)||(today&&(!validSessionDay(s.date)||s.date>today))||(s.id&&seen.has(s.id)))continue;
  if(s.id)seen.add(s.id);
  const seconds=positive(s.durationSeconds)?Math.round(Number(s.durationSeconds)):Math.round(Number(s.durationMins)*60);
  totals.set(s.taskId,(totals.get(s.taskId)||0)+seconds/60);
 }
 return totals;
}
export function pendingFocusMinutes({status,phase,mode,duration,secondsLeft,stopwatchSeconds,sessionId,savedSessionId,taskId}){
 if(!taskId||!['running','paused'].includes(status)||phase!=='running'||(sessionId&&sessionId===savedSessionId))return 0;
 const elapsed=mode==='stopwatch'?Number(stopwatchSeconds):Number(duration)-Number(secondsLeft);
 return Number.isFinite(elapsed)?Math.max(0,Math.floor(elapsed)/60):0;
}
export function taskProgress(task,focusMinutes,recorded=0,pending=0){
 const estimate=taskEstimateMinutes(task,focusMinutes);
 const elapsedSeconds=Math.max(0,Math.round(((positive(recorded)?Number(recorded):0)+(positive(pending)?Number(pending):0))*60));
 const estimateSeconds=Math.round(estimate*60);
 return {estimate,elapsed:elapsedSeconds/60,remaining:Math.max(0,estimateSeconds-elapsedSeconds)/60,percent:Math.min(100,elapsedSeconds/estimateSeconds*100)};
}

// A task-bound session cannot outlive a deleted/completed/archived task or project.
export function isFocusTaskAvailable(id,tasks,projects){
 const t=tasks.find(t=>t.id===id);
 if(!t||t.completed||t.archived)return false;
 const p=projects.find(p=>p.id===t.projectId);
 return !p||(!p.archived&&!p.completed);
}

export function remainingTimeLabel(minutes){
 const seconds=Math.max(0,Math.round(minutes*60));
 if(seconds<60)return seconds+'s left';
 const mins=Math.floor(seconds/60), rest=seconds%60;
 return rest?mins+'m '+rest+'s left':mins+'m left';
}
export function taskCountdownSeconds(task,focusMinutes,recorded){
 if(!task)return focusMinutes*60;
 const remaining=Math.round(taskProgress(task,focusMinutes,recorded).remaining*60);
 return remaining>0?Math.min(480*60,remaining):focusMinutes*60;
}
