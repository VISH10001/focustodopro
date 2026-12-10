import {describe,it,expect} from 'vitest';
import {makeFocusNotification,validFocusAction} from './focusNotification.js';
const clock={sessionId:'s1',phase:'running',duration:6600,attribution:{taskId:'t',taskTitle:'Inverter',projectName:'Electrical',projectColor:'#ffdd00'}};
describe('native timer notification data',()=>{
 it('uses recorded task time plus current seconds and project color',()=>expect(makeFocusNotification({clock,status:'running',mode:'countdown',secondsLeft:6600,recorded:90,estimate:200})).toMatchObject({title:'Inverter',color:'#ffdd00',base:5400,estimate:12000,elapsed:0,duration:6600,task:'t'}));
 it('uses actual countdown seconds on pause',()=>expect(makeFocusNotification({clock:{...clock,duration:60},status:'paused',mode:'countdown',secondsLeft:19}).elapsed).toBe(41));
 it('isolates breaks and prevents completing tasks from break',()=>expect(makeFocusNotification({clock:{...clock,phase:'break'},status:'break',mode:'countdown',secondsLeft:60,recorded:90,estimate:200})).toMatchObject({task:'',title:'Break',base:0,session:'s1:break'}));
 it('rejects stale or idle actions',()=>{expect(validFocusAction({session:'s0:running',action:'complete',elapsed:12},clock,'running')).toBe(false);expect(validFocusAction({session:'s1:running',action:'complete',elapsed:12},clock,'idle')).toBe(false);expect(validFocusAction({session:'s1:running',action:'pause',elapsed:12},clock,'running')).toBe(true)});
});