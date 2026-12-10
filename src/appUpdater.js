import {Capacitor,registerPlugin} from '@capacitor/core';
import {validateAndroidUpdate,validateWebUpdate} from './updatePolicy.js';
const AppUpdater=registerPlugin('AppUpdater');
export const UPDATE_MANIFEST_URL='https://focustodopro.vercel.app/updates/update.json';
async function fetchJSON(url){
 const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Update server returned HTTP '+response.status);
 return response.json();
}
export async function checkForAppUpdate(){
 if(Capacitor.isNativePlatform()){
  const [appInfo,update]=await Promise.all([AppUpdater.getAppInfo(),fetchJSON(UPDATE_MANIFEST_URL+'?t='+Date.now())]);
  const checked=validateAndroidUpdate(update,appInfo);
  if(checked)await AppUpdater.notifyAvailable({versionCode:Number(checked.versionCode),versionName:checked.versionName}).catch(()=>{});
  return checked;
 }
 if(window.electronAPI?.checkForUpdates)return await window.electronAPI.checkForUpdates();
 if(import.meta.env.PROD&&['http:','https:'].includes(location.protocol)){
  const update=await fetchJSON('/version.json?t='+Date.now());
  return validateWebUpdate(update,{buildId:import.meta.env.VITE_BUILD_ID,versionName:import.meta.env.VITE_APP_VERSION});
 }
 return null;
}
let installInProgress=false;
export async function downloadAndInstallUpdate(update){
 if(installInProgress)throw Error('An update is already running.');
 installInProgress=true;
 try{
  if(Capacitor.isNativePlatform()){
   const checked=validateAndroidUpdate(update,await AppUpdater.getAppInfo());
   if(!checked)throw Error('This version is not newer than the installed app.');
   return await AppUpdater.downloadAndInstall({url:checked.apkUrl,sha256:checked.sha256});
  }
  if(window.electronAPI?.downloadAndInstallUpdate)return await window.electronAPI.downloadAndInstallUpdate();
  if(update?.kind==='web'){
   const newer=await checkForAppUpdate();
   if(!newer)throw Error('The web release is already current.');
   try{const reg=await navigator.serviceWorker?.getRegistration();await reg?.update()}catch{/* network navigation remains the primary update path */}
   location.reload();return {reloading:true};
  }
  throw Error('This platform does not support this installer.');
 }finally{installInProgress=false}
}
export function addUpdateDownloadListener(callback){
 if(Capacitor.isNativePlatform())return AppUpdater.addListener('downloadProgress',callback);
 if(window.electronAPI?.onUpdateDownloadProgress)return window.electronAPI.onUpdateDownloadProgress(callback);
 return {remove:()=>{}};
}
