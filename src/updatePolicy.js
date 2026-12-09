export function validateAndroidUpdate(update,appInfo){
 if(!Number.isInteger(Number(update?.versionCode))||Number(update.versionCode)<1||!Number.isInteger(Number(appInfo?.versionCode))||!update.versionName||!update.apkUrl||!/^[a-f0-9]{64}$/i.test(update.sha256||''))throw Error('Invalid update information received from server.');
 const url=new URL(update.apkUrl);
 if(url.protocol!=='https:'||url.username||url.password||!['focustodopro.vercel.app','github.com'].includes(url.hostname))throw Error('Untrusted APK download URL.');
 if(Number(update.versionCode)<=Number(appInfo.versionCode))return null;
 return {...update,kind:'android',currentVersion:appInfo.versionName,currentVersionCode:Number(appInfo.versionCode)};
}
export function validateWebUpdate(update,current){
 if(typeof update?.buildId!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(update.buildId)||typeof update.versionName!=='string')throw Error('Invalid web release information.');
 if(update.buildId===current.buildId)return null;
 return {kind:'web',buildId:update.buildId,versionName:update.versionName,currentVersion:current.versionName,releaseNotes:'A new web deployment is available. Reload to use it.'};
}
