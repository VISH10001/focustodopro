import {Capacitor,registerPlugin} from '@capacitor/core';
import {WEB_APP} from './authPolicy.js';
const FocusShare=registerPlugin('FocusShare');
export const appShareData={title:'Focus Pro Personal Edition',text:'Try Focus Pro Personal Edition - plan your tasks and stay focused.',url:WEB_APP};
export async function shareAppLink(platform=Capacitor.getPlatform(), native=FocusShare, browser=globalThis.navigator){
 if(platform==='android'){await native.shareApp();return 'opened';}
 if(browser?.share){
  try{await browser.share(appShareData);return 'opened';}
  catch(error){if(error?.name==='AbortError')return 'cancelled';throw error;}
 }
 if(browser?.clipboard?.writeText){await browser.clipboard.writeText(appShareData.url);return 'copied';}
 throw Error('Sharing is unavailable on this device.');
}
