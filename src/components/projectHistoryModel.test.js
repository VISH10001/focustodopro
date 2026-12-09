import {describe,it,expect} from 'vitest';
import {buildProjectHistory} from './projectHistoryModel.js';
const project={id:'p',createdAt:'2026-12-01'};
const task={id:'t',projectId:'p',title:'Study',createdAt:'2026-12-01',completed:true,completedDate:'2026-12-07',completedTimestamp:'2026-12-07T12:00:00Z'};
const session={id:'s',projectId:'p',taskId:'t',date:'2026-12-07',durationMins:25,endedTimestamp:'2026-12-07T11:00:00Z'};
const history=(tasks=[task],sessions=[session],deleted={})=>buildProjectHistory(project,tasks,sessions,deleted,'2026-12-09');
describe('project history integrity',()=>{
 it('deduplicates saved sessions',()=>expect(history([task],[session,session]).minutes).toBe(25));
 it('excludes deleted tasks',()=>expect(history([task],[session],{tasks:[task]}).rows).toHaveLength(0));
 it('excludes current and future tasks',()=>expect(history([{...task,completedDate:'2026-12-09'},{...task,completedDate:'2026-12-10'}]).rows).toHaveLength(0));
 it('never infers focus from tick counters',()=>expect(history([{...task,completedPomodoros:9}],[]).rows[0].status).toBe('unrecorded'));
 it('labels unknown same-day ordering',()=>expect(history([task],[{...session,endedTimestamp:null}]).rows[0].status).toBe('uncertain'));
 it('rejects invalid durations and unrelated sessions',()=>expect(history([task],[{...session,durationMins:-1},{...session,projectId:'other'}]).minutes).toBe(0));
 it('does not mutate input records',()=>{const before=JSON.stringify([task,session]);history();expect(JSON.stringify([task,session])).toBe(before)});
});
