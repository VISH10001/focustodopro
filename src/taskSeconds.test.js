import {describe,it,expect} from 'vitest';
import {pendingFocusMinutes,taskProgress,recordedTaskMinutes,remainingTimeLabel,taskCountdownSeconds} from './taskProgress.js';
const t={id:'task',estimateMinutes:1};
const live={status:'running',phase:'running',mode:'countdown',duration:60,secondsLeft:19,taskId:'task',sessionId:'s'};
describe('second precision task progress',()=>{
 it('fills 68.33% with 19 seconds left',()=>{const p=taskProgress(t,25,0,pendingFocusMinutes(live));expect(p.percent).toBeCloseTo(68.333);expect(remainingTimeLabel(p.remaining)).toBe('19s left')});
 it('freezes exact paused progress',()=>expect(pendingFocusMinutes({...live,status:'paused'})).toBeCloseTo(41/60));
 it('keeps short saved sessions and deduplicates them',()=>{const s={id:'s',taskId:'task',durationMins:41/60,durationSeconds:41,date:'2026-12-10'};expect(recordedTaskMinutes([s,s],'2026-12-10').get('task')).toBeCloseTo(41/60)});
 it('starts remaining countdown at exact seconds',()=>expect(taskCountdownSeconds(t,25,41/60)).toBe(19));
 it('adds subsequent short sessions to reach full',()=>expect(taskProgress(t,25,41/60,19/60).percent).toBe(100));
 it('does not count saved active session twice',()=>expect(pendingFocusMinutes({...live,savedSessionId:'s'})).toBe(0));
 it('shows a full minute and seconds when necessary',()=>expect(remainingTimeLabel(110+19/60)).toBe('110m 19s left'));
});