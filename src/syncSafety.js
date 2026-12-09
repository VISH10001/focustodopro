import {validSessionDay} from './sessionIntegrity.js';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
export function canonical(v){
 if(Array.isArray(v))return '['+v.map(x=>canonical(x??null)).join(',')+']';
 if(object(v))return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
 return JSON.stringify(v??null);
}
export async function fingerprint(value){
 const bytes=new TextEncoder().encode(canonical(value));
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function records(value,key,check){
 if(!Array.isArray(value))throw Error('Invalid '+key);
 const seen=new Map();
 for(const r of value){
  if(!object(r)||!nonempty(r.id)||!check(r))throw Error('Invalid record in '+key);
  if(seen.has(r.id)&&canonical(seen.get(r.id))!==canonical(r))throw Error('Conflicting duplicate ID in '+key);
  if(!seen.has(r.id))seen.set(r.id,r);
 }
 return [...seen.values()];
}
const task=r=>nonempty(r.title)&&(!('notes' in r)||Array.isArray(r.notes))&&(!('projectId' in r)||r.projectId===null||typeof r.projectId==='string');
const project=r=>nonempty(r.name);
const session=r=>validSessionDay(r.date)&&Number.isFinite(Number(r.durationMins))&&Number(r.durationMins)>0;
const named=r=>nonempty(r.name);
export function validateSnapshot(data,defaults={}){
 if(!object(data))throw Error('Invalid data');
 const optionalObject=k=>{if(data[k]===undefined)return {};if(!object(data[k]))throw Error('Invalid '+k);return data[k]};
 const optionalList=(k,check)=>records(data[k]===undefined?[]:data[k],k,check);
 const deleted=optionalObject('deletedHistory');
 const settings=optionalObject('settings');
 for(const [key,value] of Object.entries(defaults)){
  if(key in settings && (typeof settings[key]!==typeof value||settings[key]===null||(object(value)&&!object(settings[key]))||(typeof value==='number'&&!Number.isFinite(settings[key]))))throw Error('Invalid setting '+key);
 }
 for(const key of ['pomodoroLength','shortBreakLength','longBreakLength','longBreakAfter']){
  if(key in settings&&(!Number.isInteger(settings[key])||settings[key]<1||settings[key]>1440))throw Error('Invalid timer setting');
 }
 return {projects:records(data.projects,'projects',project),tasks:records(data.tasks,'tasks',task),sessions:records(data.sessions,'sessions',session),
 deletedHistory:{projects:records(deleted.projects??[],'deleted projects',project),tasks:records(deleted.tasks??[],'deleted tasks',task)},
 settings:{...defaults,...settings},tags:optionalList('tags',named),folders:optionalList('folders',named),tabGoals:optionalObject('tabGoals'),dateGoals:optionalObject('dateGoals')};
}
export function parseBackup(parsed,defaults){
 if(!object(parsed))throw Error('Invalid backup');
 if('data' in parsed && (parsed.format!=='focus-to-do-backup'||parsed.version!==1))throw Error('Unsupported backup format');
 return validateSnapshot('data' in parsed?parsed.data:parsed,defaults);
}
export const backupEnvelope=data=>({format:'focus-to-do-backup',version:1,exportedAt:new Date().toISOString(),data});
export function saveRecovery(storage,key,data){
 const encoded=JSON.stringify(backupEnvelope(data));
 storage.setItem(key,encoded);
 if(storage.getItem(key)!==encoded)throw Error('Recovery copy verification failed');
}
export function syncDecision({local,remote,base,pristine=false}){
 if(remote===null)return base?'conflict':'push';
 if(local===remote)return 'equal';
 if(base){if(local===base)return 'pull';if(remote===base)return 'push';return 'conflict'}
 return pristine?'pull':'conflict';
}
