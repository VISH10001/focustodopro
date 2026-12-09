import {describe,it,expect} from 'vitest';
import {takeElapsedSeconds,resumeStatus,nextCountdownCycle} from './focusClock.js';
describe('wall-clock timer',()=>{
 it('catches up after a 2-hour suspension',()=>{const c={anchor:1000};expect(takeElapsedSeconds(c,7201000)).toBe(7200);expect(takeElapsedSeconds(c,7201000)).toBe(0)});
 it('preserves fractional seconds between delayed callbacks',()=>{const c={anchor:0};expect(takeElapsedSeconds(c,1700)).toBe(1);expect(takeElapsedSeconds(c,2000)).toBe(1)});
 it('does not count while paused',()=>{const c={anchor:null};expect(takeElapsedSeconds(c,100000)).toBe(0);c.anchor=100000;expect(takeElapsedSeconds(c,102000)).toBe(2)});
 it('handles a backwards system clock change',()=>{const c={anchor:5000};expect(takeElapsedSeconds(c,1000)).toBe(0);expect(takeElapsedSeconds(c,2000)).toBe(1)});
 it('resumes a paused break as a break',()=>{expect(resumeStatus('running','paused','break')).toBe('break');expect(resumeStatus('running','paused','running')).toBe('running')});
 const settings={pomodoroLength:25,shortBreakLength:5,disableBreak:false,autoStartBreak:false,autoStartNext:false};
 it('does not start focus at break duration',()=>expect(nextCountdownCycle('running',settings)).toEqual({status:'idle',seconds:1500}));
 it('starts an automatic break at break duration',()=>expect(nextCountdownCycle('running',{...settings,autoStartBreak:true})).toEqual({status:'break',seconds:300}));
 it('starts next focus after a break only when enabled',()=>expect(nextCountdownCycle('break',{...settings,autoStartNext:true})).toEqual({status:'running',seconds:1500}));
 it('restarts a focus cycle when breaks disabled and auto-next enabled',()=>expect(nextCountdownCycle('running',{...settings,disableBreak:true,autoStartNext:true})).toEqual({status:'running',seconds:1500}));
});


describe('long-duration suspension regression',()=>{
 for(const hours of [1,2,4,8]){
  it('accounts for '+hours+' hours exactly once',()=>{
   const c={anchor:1000};const now=1000+hours*3600000;
   expect(takeElapsedSeconds(c,now)).toBe(hours*3600);
   expect(takeElapsedSeconds(c,now)).toBe(0);
   expect(takeElapsedSeconds(c,now+1000)).toBe(1);
  });
 }
 it('excludes a four-hour paused interval',()=>{
  const c={anchor:0};expect(takeElapsedSeconds(c,3600000)).toBe(3600);
  c.anchor=null;expect(takeElapsedSeconds(c,18000000)).toBe(0);
  c.anchor=18000000;expect(takeElapsedSeconds(c,21600000)).toBe(3600);
 });
 it('does not produce negative elapsed time after a backward adjustment',()=>{
  const c={anchor:28800000};expect(takeElapsedSeconds(c,14400000)).toBe(0);
  expect(takeElapsedSeconds(c,14401000)).toBe(1);
 });
});
