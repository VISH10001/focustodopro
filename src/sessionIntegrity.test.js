import {describe,it,expect} from 'vitest';
import {reportableSessions,mondayOf,captureSessionTask,sessionTiming} from './sessionIntegrity.js';
const row={id:'s1',date:'2026-12-09',durationMins:30};
describe('focus session integrity',()=>{
 it('deduplicates by ID without changing stored records',()=>{const raw=[row,{...row}];expect(reportableSessions(raw,'2026-12-09')).toEqual([row]);expect(raw).toHaveLength(2)});
 it('normalizes numeric legacy durations',()=>expect(reportableSessions([{...row,durationMins:'30'}])[0].durationMins).toBe(30));
 it('rejects invalid, future, infinite and short records',()=>expect(reportableSessions([null,{...row,date:'2026-02-30'},{...row,date:'2026-12-10'},{...row,durationMins:Infinity},{...row,durationMins:14}], '2026-12-09')).toEqual([]));
 it('retains distinct sessions on the same task and date',()=>expect(reportableSessions([row,{...row,id:'s2'}])).toHaveLength(2));
 it('uses Monday across month boundaries',()=>expect(mondayOf('2026-01-01')).toBe('2025-12-29'));
 it('uses Monday for a Sunday',()=>expect(mondayOf('2026-12-13')).toBe('2026-12-07'));
 it('keeps free focus separate from productive',()=>{expect(captureSessionTask(null,[{id:'p',name:'Maths'}]).projectId).toBe('free-focus');expect(captureSessionTask({id:'t',title:'Read',projectId:''},[]).projectId).toBe('proj-na')});
 it('captures original attribution even after task is moved or renamed',()=>{const t={id:'a',title:'Read',projectId:'p'};const snapshot=captureSessionTask(t,[{id:'p',name:'Maths'}]);t.projectId='q';t.title='Changed';expect(snapshot).toMatchObject({taskId:'a',taskTitle:'Read',projectId:'p',projectName:'Maths'})});
 it('records a cross-midnight session on its completion day with original start',()=>{const a=new Date(2026,11,8,23,45).getTime(),b=new Date(2026,11,9,0,15).getTime();expect(sessionTiming(a,b)).toMatchObject({date:'2026-12-09',startHour:23.75,startedTimestamp:new Date(a).toISOString(),endedTimestamp:new Date(b).toISOString()})});
});
