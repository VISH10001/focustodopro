import {describe,it,expect} from 'vitest';
import {taskProgress,taskEstimateMinutes,pendingFocusMinutes,recordedTaskMinutes,normalizeTaskEstimate} from './taskProgress.js';
describe('task time progress',()=>{
 const t={id:'inverter',estimateMinutes:200,estPomodoros:1,completed:false};
 const live={status:'paused',phase:'running',mode:'countdown',duration:12000,secondsLeft:6600,taskId:'inverter',sessionId:'s'};
 it('shows 45 percent and 110 minutes after pausing at 90',()=>expect(taskProgress(t,25,0,pendingFocusMinutes(live))).toEqual({estimate:200,elapsed:90,remaining:110,percent:45}));
 it('sums recorded sessions and current elapsed time',()=>expect(taskProgress(t,25,60,30).remaining).toBe(110));
 it('counts per-task sessions only',()=>expect(recordedTaskMinutes([{taskId:'inverter',durationMins:40},{taskId:'other',durationMins:100},{taskId:'inverter',durationMins:50}]).get('inverter')).toBe(90));
 it('never double counts a saved session',()=>expect(pendingFocusMinutes({...live,savedSessionId:'s'})).toBe(0));
 it('excludes paused breaks and idle timers',()=>{expect(pendingFocusMinutes({...live,phase:'break'})).toBe(0);expect(pendingFocusMinutes({...live,status:'idle'})).toBe(0)});
 it('supports stopwatch',()=>expect(pendingFocusMinutes({...live,mode:'stopwatch',stopwatchSeconds:5400})).toBe(90));
 it('keeps exact estimate independent of timer settings',()=>expect(taskEstimateMinutes(t,60)).toBe(200));
 it('supports legacy estimates',()=>expect(taskEstimateMinutes({estPomodoros:3},25)).toBe(75));
 it('caps at full without marking task complete',()=>{expect(taskProgress(t,25,250)).toMatchObject({remaining:0,percent:100});expect(t.completed).toBe(false)});
 it('rejects invalid estimates and durations',()=>{expect(normalizeTaskEstimate(-5,25)).toBe(25);expect(taskProgress(t,25,NaN,-1).remaining).toBe(200)});
});
