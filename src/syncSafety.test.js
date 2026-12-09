import {describe,it,expect} from 'vitest';
import {canonical,validateSnapshot,parseBackup,backupEnvelope,saveRecovery,syncDecision} from './syncSafety.js';
const snapshot=()=>({projects:[{id:'p',name:'QA'}],tasks:[{id:'t',title:'QA task',projectId:'p',notes:[]}],sessions:[{id:'s',date:'2026-12-09',durationMins:30}],deletedHistory:{projects:[],tasks:[]},settings:{pomodoroLength:25},tags:[],folders:[],tabGoals:{},dateGoals:{}});
describe('Backup validation and recovery',()=>{
 it('round trips all planner collections',()=>{const s=snapshot();expect(parseBackup(backupEnvelope(s))).toEqual(s)});
 it('accepts complete legacy bare snapshots',()=>expect(parseBackup(snapshot())).toEqual(snapshot()));
 it('rejects partial data rather than silently emptying tasks',()=>expect(()=>parseBackup({projects:[]})).toThrow());
 it('rejects malformed tasks and unsupported formats',()=>{expect(()=>parseBackup({...snapshot(),tasks:[null]})).toThrow();expect(()=>parseBackup({...backupEnvelope(snapshot()),version:2})).toThrow()});
 it('deduplicates identical records but rejects conflicting IDs',()=>{const s=snapshot();expect(validateSnapshot({...s,sessions:[s.sessions[0],s.sessions[0]]}).sessions).toHaveLength(1);expect(()=>validateSnapshot({...s,sessions:[s.sessions[0],{...s.sessions[0],durationMins:90}]})).toThrow()});
 it('rejects invalid durations, dates and timer settings',()=>{const s=snapshot();expect(()=>validateSnapshot({...s,sessions:[{...s.sessions[0],durationMins:-1}]})).toThrow();expect(()=>validateSnapshot({...s,sessions:[{...s.sessions[0],date:'2026-02-30'}]})).toThrow();expect(()=>validateSnapshot({...s,settings:{pomodoroLength:0}})).toThrow()});
 it('ignores object key order when comparing snapshots',()=>expect(canonical({a:1,b:2})).toBe(canonical({b:2,a:1})));
 it('writes and verifies a recovery copy before replacement',()=>{const m=new Map();saveRecovery({setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)},'qa',snapshot());expect(parseBackup(JSON.parse(m.get('qa')))).toEqual(snapshot())});
 it('fails closed on storage quota or lost writes',()=>{expect(()=>saveRecovery({setItem(){throw Error('Quota')},getItem(){return null}},'qa',snapshot())).toThrow();expect(()=>saveRecovery({setItem(){},getItem(){return null}},'qa',snapshot())).toThrow()});
});
describe('Cloud conflict decisions',()=>{
 it.each([
  ['first device creates cloud copy',{local:'L',remote:null,base:null},'push'],
  ['new device pulls existing data',{local:'L',remote:'R',base:null,pristine:true},'pull'],
  ['unknown baseline preserves divergent local data',{local:'L',remote:'R',base:null},'conflict'],
  ['same data is acknowledged',{local:'R',remote:'R',base:null},'equal'],
  ['offline edit uploads only if server unchanged',{local:'L',remote:'B',base:'B'},'push'],
  ['remote edit pulls only if local unchanged',{local:'B',remote:'R',base:'B'},'pull'],
  ['concurrent edits pause automatic writes',{local:'L',remote:'R',base:'B'},'conflict'],
  ['remote deletion does not recreate cloud record automatically',{local:'B',remote:null,base:'B'},'conflict'],
 ])('%s',(_name,input,expected)=>expect(syncDecision(input)).toBe(expected));
});
