import { cloneElement, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase, initialAuthCallback } from './supabase';
import { fieldClass } from './styles/constants';
import {signUpWithEmail,signInWithEmail,signInWithGoogle,signOut,sendPasswordResetEmail,updateUserPassword,resendVerification,verifyEmailCode,nativeAuthEnvironment} from './auth';
import {validateAuth,authErrorMessage} from './authPolicy.js';
import LoginUpdateBanner from './components/LoginUpdateBanner.jsx';

function AuthenticatedWorkspace({children,user,onLogout}){return cloneElement(children,{key:user.id,user,onLogout});}

export default function AuthGate({children}){
 const [user,setUser]=useState(null);
 const [loading,setLoading]=useState(Boolean(isSupabaseConfigured&&supabase));
 const [mode,setMode]=useState(initialAuthCallback.recovery&&isSupabaseConfigured?'recovering':'login');
 const [username,setUsername]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [message,setMessage]=useState(initialAuthCallback.error?'This link has expired or is invalid. Request a new link.':'');
 const [otp,setOtp]=useState(''); const [busy,setBusy]=useState(false);
 const [visible,setVisible]=useState(false);
 const offline=useRef(false),request=useRef(false),recovery=useRef(initialAuthCallback.recovery||initialAuthCallback.error),recoveryEstablished=useRef(false);
 useEffect(()=>{
  if(!isSupabaseConfigured||!supabase)return;
  let active=true,eventSeen=false;
  const failRecovery=()=>{recovery.current=true;setMode('login');setUser(null);setMessage('This recovery link is invalid or expired. Request a new reset link.');};
  const timer=setTimeout(()=>{if(active){setLoading(false);if(recovery.current&&!recoveryEstablished.current)failRecovery();}},8000);
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(!active||offline.current)return;
   eventSeen=true;
   if(event==='PASSWORD_RECOVERY'&&session?.user){
    recovery.current=true;recoveryEstablished.current=true;setUser(session.user);setMode('reset');setMessage('Enter and confirm your new password.');setLoading(false);clearTimeout(timer);return;
   }
   if(recovery.current&&!recoveryEstablished.current)return;
   if(recovery.current&&event!=='SIGNED_OUT')return;
   if(event==='SIGNED_OUT'){recovery.current=false;recoveryEstablished.current=false;setMode('login');}
   setUser(session?.user??null);setLoading(false);clearTimeout(timer);
  });
  supabase.auth.getSession().then(({data,error})=>{
   if(!active||offline.current||eventSeen||recovery.current)return;
   if(error)setMessage(authErrorMessage(error));
   setUser(data?.session?.user??null);setLoading(false);clearTimeout(timer);
  }).catch(error=>{if(active&&!offline.current&&!eventSeen&&!recovery.current){setMessage(authErrorMessage(error));setLoading(false);clearTimeout(timer);}});
  return()=>{active=false;clearTimeout(timer);subscription?.unsubscribe?.()};
 },[]);
 const resetForm=()=>{setPassword('');setConfirmPassword('');setOtp('');setMessage('');setVisible(false)};
 const changeMode=next=>{if(request.current)return;resetForm();setMode(next)};
 const enterOfflineMode=()=>{if(request.current)return;offline.current=true;recovery.current=false;setUser({id:'local',isLocal:true});setLoading(false);resetForm();setMode('login')};
 const logout=async()=>{
  if(user?.isLocal){offline.current=false;setUser(null);setMode('login');resetForm();return}
  const {error}=await signOut();if(error)throw error;setUser(null);setMode('login');resetForm();
 };
 const execute=async operation=>{
  if(request.current)return;
  request.current=true;setBusy(true);setMessage('');
  // Do not release the request lock while an auth request is still in flight.
  const notice=setTimeout(()=>setMessage('Still contacting the sign-in service. Check your connection.'),15000);
  try{await operation()}catch(error){setMessage(authErrorMessage(error))}finally{clearTimeout(notice);request.current=false;setBusy(false)}
 };
 const clearCallback=()=>{try{const url=new URL(window.location.href);url.searchParams.delete('auth');url.searchParams.delete('type');url.searchParams.delete('code');url.searchParams.delete('error');url.searchParams.delete('error_code');url.searchParams.delete('error_description');url.hash='';window.history.replaceState(null,'',url.href)}catch{/* file origins may not allow URL replacement */}};
 const submit=event=>{event.preventDefault();void execute(async()=>{
  validateAuth(mode,{username,email,password,confirmPassword});
  const addr=email.trim();
  if(mode==='signup'){
   const {data,error}=await signUpWithEmail(username,addr,password);if(error)throw error;
   resetForm();
   if(data?.session&&data?.user)setUser(data.user);
   else {setMode('verify');setMessage('Check your email for a verification code or link. If an account already exists, sign in or reset your password.')}
  }else if(mode==='forgot'){
   const {error}=await sendPasswordResetEmail(addr);if(error)throw error;
   setMode('recover-code');setMessage('If an account exists, a reset code or link has been sent.');
  }else if(mode==='verify'||mode==='recover-code'){
   if(!/^\d{6}$/.test(otp))throw Error('Enter the 6-digit code from your email.');
   const isRecovery=mode==='recover-code';
   if(isRecovery){recovery.current=true;recoveryEstablished.current=false;}
   const {data,error}=await verifyEmailCode(addr,otp,isRecovery?'recovery':'email');
   if(error){if(isRecovery&&!recoveryEstablished.current)recovery.current=false;throw error;}
   if(!data?.session||!data?.user)throw Error('No authenticated session was returned.');
   setOtp('');
   if(isRecovery){recovery.current=true;recoveryEstablished.current=true;setUser(data.user);setMode('reset');setMessage('Enter and confirm your new password.');}
   else {setUser(data.user);resetForm();}
  }else if(mode==='reset'){
   if(!recoveryEstablished.current||!user)throw Error('Open a valid password recovery link first.');
   const {error}=await updateUserPassword(password);if(error)throw error;
   const result=await signOut();if(result.error)throw result.error;
   recovery.current=false;recoveryEstablished.current=false;clearCallback();setUser(null);resetForm();setMode('login');setMessage('Password updated. Please sign in with your new password.');
  }else{
   const {data,error}=await signInWithEmail(addr,password);if(error)throw error;
   if(!data?.session||!data?.user)throw Error('No authenticated session was returned.');
   recovery.current=false;recoveryEstablished.current=false;clearCallback();setUser(data.user);resetForm();
  }
 })};
 const resend=()=>void execute(async()=>{validateAuth('forgot',{email});const {error}=await (mode==='recover-code'?sendPasswordResetEmail(email.trim()):resendVerification(email.trim()));if(error)throw error;setOtp('');setMessage('If verification is required, another email has been requested.');if(mode==='login')setMode('verify')});
 const google=()=>void execute(async()=>{const {data,error}=await signInWithGoogle();if(error)throw error;if(data?.external)setMessage('Continue with Google on the web app in your browser. To use this desktop/mobile app, set an email password through password recovery and sign in here.')});
 const leaveRecovery=()=>void execute(async()=>{if(recoveryEstablished.current){const {error}=await signOut();if(error)throw error}recovery.current=false;recoveryEstablished.current=false;clearCallback();setUser(null);resetForm();setMode('login')});
 if(loading||mode==='recovering')return <div className="min-h-screen grid place-items-center bg-[#0d1528] text-slate-300">Checking your session…</div>;
 if(user&&mode!=='reset')return <AuthenticatedWorkspace user={user} onLogout={logout}>{children}</AuthenticatedWorkspace>;
 const signup=mode==='signup',forgot=mode==='forgot',reset=mode==='reset',verify=mode==='verify',recoverCode=mode==='recover-code',codeMode=verify||recoverCode;
 const subtitle=signup?'Create a calm, focused workspace.':forgot?'We will help you get back in.':reset?'Choose a strong new password.':verify?'Verify your email address.':recoverCode?'Verify your recovery code.':'Plan with clarity. Focus without friction.';
 return <main className="focus-auth-page min-h-screen flex items-center justify-center bg-[#0d1528] text-white p-5 relative">
  <div className="absolute inset-0 opacity-50 bg-[radial-gradient(circle_at_top_right,_#7d43e833,_transparent_32rem),radial-gradient(circle_at_bottom_left,_#ff6d5933,_transparent_30rem)] pointer-events-none"/>
  <section data-auth-mode={mode} className="focus-auth-card w-full max-w-md rounded-3xl border border-white/10 bg-[#15213b]/95 shadow-2xl shadow-black/40 p-6 sm:p-8 relative">
   <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ffb14a] via-[#ff6d59] to-[#7d43e8] grid place-items-center mx-auto mb-5 text-xl font-bold">✓</div>
   <h1 className="focus-auth-title text-3xl font-bold text-center tracking-tight">Focus Pro Personal Edition</h1>
   <p className="text-slate-400 text-center mt-2 mb-7">{subtitle}</p>
   <LoginUpdateBanner blocked={busy||reset}/>
   {!isSupabaseConfigured?<div className="space-y-4"><p className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">Cloud sign-in is not configured in this build. Your planner data can still be saved locally.</p><button type="button" onClick={enterOfflineMode} className="w-full rounded-xl bg-[#ef5350] p-3 font-semibold">Continue offline</button></div>:<>
    <form onSubmit={submit} className="space-y-4">
     {signup&&<input aria-label="Username" required minLength={2} maxLength={40} autoComplete="username" placeholder="Username" value={username} onChange={e=>setUsername(e.target.value)} className={fieldClass} disabled={busy}/>}
     {!reset&&!codeMode&&<input aria-label="Email address" type="email" required autoComplete="email" placeholder="Email address" value={email} onChange={e=>setEmail(e.target.value)} className={fieldClass} disabled={busy}/>}
          {codeMode&&<div className="space-y-3"><p className="text-sm text-slate-300 break-all">{email.trim()}</p><label className="block text-sm text-slate-200 text-left" htmlFor="focus-email-code">Verification code</label><input id="focus-email-code" aria-label="Verification code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required placeholder="000000" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} disabled={busy} className={fieldClass+' text-center tracking-[0.35em] text-xl'}/><p className="text-xs text-slate-400">Use the code from your email, or open the verification link if provided.</p></div>}
     {!forgot&&!codeMode&&<div className="space-y-2"><input aria-label={reset?'New password':'Password'} type={visible?'text':'password'} required minLength={signup||reset?8:1} maxLength={128} autoComplete={signup||reset?'new-password':'current-password'} placeholder={reset?'New password (minimum 8 characters)':'Password'} value={password} onChange={e=>setPassword(e.target.value)} className={fieldClass} disabled={busy}/>
      {(signup||reset)&&<input aria-label="Confirm password" type={visible?'text':'password'} required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Confirm password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className={fieldClass} disabled={busy}/>}
      <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Show password</label></div>}
     <button type="submit" disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-[#ffad4c] via-[#ff6d59] to-[#7d43e8] p-3 font-semibold disabled:opacity-50">{busy?'Please wait…':signup?'Create account':forgot?'Send recovery email':codeMode?'Verify code':reset?'Update password':'Sign in'}</button>
    </form>
    {mode==='login'&&<><button type="button" disabled={busy} onClick={google} className="w-full mt-3 rounded-xl border border-white/15 p-3 disabled:opacity-50">{nativeAuthEnvironment()?'Continue with Google (web browser)':'Continue with Google'}</button><div className="flex flex-wrap items-center justify-between mt-4 text-sm gap-2"><button type="button" disabled={busy} onClick={()=>changeMode('forgot')} className="text-blue-300">Forgot password?</button><button type="button" disabled={busy} onClick={enterOfflineMode} className="text-gray-400">Continue offline</button></div><button type="button" disabled={busy} onClick={resend} className="w-full mt-3 text-xs text-blue-300">Resend verification email</button></>}
    {codeMode&&<button type="button" disabled={busy} onClick={resend} className="w-full rounded-xl border border-white/15 p-3">Resend verification email</button>}
    {mode==='login'||signup?<button type="button" disabled={busy} onClick={()=>changeMode(signup?'login':'signup')} className="w-full mt-5 text-sm text-blue-300">{signup?'Already have an account? Sign in':'New here? Create an account'}</button>:<button type="button" disabled={busy} onClick={reset?leaveRecovery:()=>changeMode('login')} className="w-full mt-5 text-sm text-blue-300">Back to sign in</button>}
    {message&&<p role="status" aria-live="polite" className="mt-5 rounded-lg bg-white/5 p-3 text-center text-sm text-amber-200 break-words">{message}</p>}
   </>}
  </section>
 </main>;
}
