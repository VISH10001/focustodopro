import { Capacitor } from '@capacitor/core';
import { supabase } from './supabase';
import {authRedirect,WEB_APP} from './authPolicy.js';
function getAuthClient(){if(!supabase)throw Error('Cloud sign-in is not configured for this build.');return supabase.auth;}
export const nativeAuthEnvironment=()=>Capacitor.isNativePlatform()||Boolean(window.electronAPI?.isElectron)||window.location.protocol==='file:';
const redirect=()=>authRedirect(window.location,nativeAuthEnvironment());
export async function signUpWithEmail(username,email,password){
 return getAuthClient().signUp({email,password,options:{data:{username:username.trim()},emailRedirectTo:redirect()}});
}
export async function signInWithEmail(email,password){return getAuthClient().signInWithPassword({email,password});}
export async function resendVerification(email){return getAuthClient().resend({type:'signup',email,options:{emailRedirectTo:redirect()}});}
export async function sendPasswordResetEmail(email){return getAuthClient().resetPasswordForEmail(email,{redirectTo:redirect()+'?auth=recovery'});}
export async function updateUserEmail(email){return getAuthClient().updateUser({email},{emailRedirectTo:redirect()});}
export async function updateUserPassword(password){return getAuthClient().updateUser({password});}
export async function signInWithGoogle(){
 if(nativeAuthEnvironment()){
  if(window.electronAPI?.openWebAuth)await window.electronAPI.openWebAuth();
  else window.open(WEB_APP,'_blank','noopener,noreferrer');
  return {data:{external:true},error:null};
 }
 return getAuthClient().signInWithOAuth({provider:'google',options:{redirectTo:redirect()}});
}
export async function verifyEmailCode(email,token,type='email'){return getAuthClient().verifyOtp({email,token,type});} export async function signOut(){return getAuthClient().signOut({scope:'local'});}
export async function getCurrentUser(){const {data,error}=await getAuthClient().getUser();if(error)throw error;return data.user;}
export function listenToAuthChanges(callback){return getAuthClient().onAuthStateChange(callback);}
