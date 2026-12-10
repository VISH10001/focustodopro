import {useEffect,useRef,useState} from 'react';
import {checkForAppUpdate,downloadAndInstallUpdate,addUpdateDownloadListener} from '../appUpdater.js';
export default function LoginUpdateBanner({blocked=false}){
 const [update,setUpdate]=useState(null),[dismissed,setDismissed]=useState(''),[progress,setProgress]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const checking=useRef(false),installing=useRef(false),alive=useRef(false);
 const check=async(manual=false)=>{
  if(checking.current||installing.current||!navigator.onLine)return;
  checking.current=true;
  try{const result=await checkForAppUpdate();if(alive.current){setUpdate(result);if(manual){setDismissed('');setMessage(result?'Update available.':'No newer version found for this platform.')}}}
  catch(error){if(alive.current&&manual)setMessage(error?.message||'Update check failed. Retry when online.')}
  finally{checking.current=false}
 };
 useEffect(()=>{
  alive.current=true;
  let sub;const refresh=()=>void check();
  refresh();const timer=setInterval(refresh,15*60*1000);
  window.addEventListener('online',refresh);window.addEventListener('focus',refresh);
  Promise.resolve(addUpdateDownloadListener(e=>{if(alive.current&&installing.current)setProgress(Math.max(0,Math.min(100,Number(e.progress)||0)))})).then(h=>{if(alive.current)sub=h;else h?.remove?.()}).catch(()=>{});
  return()=>{alive.current=false;clearInterval(timer);window.removeEventListener('online',refresh);window.removeEventListener('focus',refresh);sub?.remove?.()};
 },[]);
 const id=update?.buildId||update?.versionName;
 const install=async()=>{
  if(installing.current||blocked||!update)return;
  installing.current=true;setBusy(true);setProgress(0);setMessage('');
  try{
   const result=await downloadAndInstallUpdate(update);
   if(result?.permissionRequired)setMessage('Allow installation in Android Settings, then retry.');
   else if(result?.manual)setMessage('Release page opened. Download the correct package and install manually.');
   else if(result?.started)setMessage('Update verified. Restarting to install…');
   else if(result?.downloaded)setMessage('Update verified. Follow the system installer.');
   else if(!result?.reloading)throw Error('No installer was started.');
  }catch(error){setMessage(error?.message||'Update failed. Please retry.')}
  finally{installing.current=false;setBusy(false)}
 };
 return <div className="mb-4 space-y-2" data-login-update>
 {update&&dismissed!==id&&<div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-2">
 <p className="text-sm font-bold text-blue-200">Focus Pro Personal Edition {update.versionName} available</p>
 <p className="text-xs text-blue-200">{update.releaseNotes||'A newer application build is ready.'}</p>
 {busy&&<><progress value={progress} max={100} className="w-full"/><p className="text-xs">{progress}%</p></>}
 <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||blocked} onClick={install} className="flex-1 rounded-lg bg-blue-600 py-2 px-3 text-xs disabled:opacity-50">{busy?'Updating…':update.kind==='web'?'Reload to update':update.kind==='manual'?'Open release page':'Update Now'}</button><button type="button" disabled={busy} onClick={()=>setDismissed(id)} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Remind Later</button></div>
 </div>}
 <button type="button" disabled={busy||blocked} onClick={()=>check(true)} className="text-xs text-blue-300">Check for updates</button>
 {message&&<p role="status" className="text-xs text-slate-200">{message}</p>}
 </div>;
}
