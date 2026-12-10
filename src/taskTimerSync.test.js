import {describe,it,expect} from 'vitest';
import {isFocusTaskAvailable,taskProgress} from './taskProgress.js';
const task={id:'a',projectId:'p',estimateMinutes:200};
describe('task timer lifecycle',()=>{
 it('rejects deleted tasks',()=>expect(isFocusTaskAvailable('a',[],[])).toBe(false));
 it('rejects completed or archived tasks',()=>{for(const state of [{completed:true},{archived:true}])expect(isFocusTaskAvailable('a',[{...task,...state}],[])).toBe(false)});
 it('rejects archived or completed projects',()=>{for(const state of [{completed:true},{archived:true}])expect(isFocusTaskAvailable('a',[task],[{id:'p',...state}])).toBe(false)});
 it('allows available tasks and productive tasks',()=>{expect(isFocusTaskAvailable('a',[task],[{id:'p'}])).toBe(true);expect(isFocusTaskAvailable('a',[{...task,projectId:''}],[])).toBe(true)});
 it('keeps remaining timer duration independent of global preference',()=>expect(taskProgress(task,1,90).remaining).toBe(110));
});