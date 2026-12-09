import {useCallback,useEffect,useRef,useState} from 'react';
import {readCloudSnapshot,writeCloudSnapshot} from './cloudSnapshot.js';
import {fingerprint,syncDecision,saveRecovery} from './syncSafety.js';
export function useSafeCloudSync({user,snapshot,validate,apply,hadLocal}){
 const accountId=user?.id;
 const enabled=Boolean(accountId&&!user?.isLocal);
 const baseKey='ftd_cloud_base_v3_'+accountId;
 const latest=useRef(snapshot), initial=useRef(snapshot), active=useRef(false), busy=useRef(false);
 const [state,setState]=useState({status:enabled?'pending':'local',conflict:null});
 useEffect(()=>{latest.current=snapshot},[snapshot]);
 const sync=useCallback(async(choice=null,reviewed=null)=>{
  if(!enabled||!active.current||busy.current)return;
  busy.current=true;
  try{
   const original=latest.current;
   const local=validate(original);
   const localHash=await fingerprint(local);
   const base=localStorage.getItem(baseKey);
   const record=await readCloudSnapshot(accountId);
   if(!active.current||latest.current!==original)return;
   const remote=record?validate(record.snapshot):null;
   const remoteHash=remote?await fingerprint(remote):null;
   const pristine=!hadLocal && localHash===await fingerprint(validate(initial.current));
   if(!active.current||latest.current!==original)return;
   let decision=syncDecision({local:localHash,remote:remoteHash,base,pristine});
   if(choice){
    // A reviewed conflict may have changed since the user last saw it.
    if(decision!=='conflict'||!reviewed||reviewed.localHash!==localHash||reviewed.remoteHash!==remoteHash||reviewed.token!==(record?.token??null)){
     setState({status:'changed',conflict:null});return;
    }
    if(choice==='cloud'&&remote){
     saveRecovery(localStorage,'ftd_conflict_local_recovery_v3_'+accountId,local);
     decision='pull';
    }else if(choice==='local'){
     if(remote)saveRecovery(localStorage,'ftd_conflict_cloud_recovery_v3_'+accountId,remote);
     decision='push';
    }else return;
   }
   if(decision==='conflict'){
    setState({status:'conflict',conflict:{remote,localHash,remoteHash,token:record?.token??null}});return;
   }
   if(decision==='pull'){
    if(!active.current||latest.current!==original)return;
    localStorage.setItem(baseKey,remoteHash);
    apply(remote);
   }else if(decision==='push'){
    if(!active.current||latest.current!==original)return;
    const saved=await writeCloudSnapshot(accountId,local,record?.token??null);
    if(!active.current)return;
    if(!saved){setState({status:'changed',conflict:null});return}
    localStorage.setItem(baseKey,localHash);
   }else localStorage.setItem(baseKey,localHash);
   if(active.current)setState({status:'synced',conflict:null});
  }catch{
   if(active.current)setState(s=>({...s,status:'offline'}));
  }finally{busy.current=false}
 },[enabled,accountId,baseKey,validate,apply,hadLocal]);
 useEffect(()=>{
  active.current=true;
  if(!enabled)return()=>{active.current=false};
  const retry=()=>{void sync()};
  const interval=setInterval(retry,30000);
  window.addEventListener('online',retry);
  return()=>{active.current=false;clearInterval(interval);window.removeEventListener('online',retry)};
 },[enabled,sync]);
 useEffect(()=>{
  if(!enabled)return;
  const timeout=setTimeout(()=>{void sync()},1200);
  return()=>clearTimeout(timeout);
 },[snapshot,enabled,sync]);
 return {...state,retry:()=>sync(),resolve:choice=>sync(choice,state.conflict)};
}
