export const WEB_APP='https://focustodopro.vercel.app/';
export function authRedirect(location, native=false){
 const url=new URL(location.href);
 return native||!['http:','https:'].includes(url.protocol)?WEB_APP:url.origin+'/';
}
export function authCallback(location){
 const url=new URL(location.href),hash=new URLSearchParams(url.hash.slice(1));
 const error=hash.get('error_code')||url.searchParams.get('error_code')||hash.get('error')||url.searchParams.get('error');
 return {recovery:hash.get('type')==='recovery'||url.searchParams.get('type')==='recovery'||url.searchParams.get('auth')==='recovery',error:Boolean(error)};
}
export function validateAuth(mode,{username='',email='',password='',confirmPassword=''}){
 if(mode!=='reset'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw Error('Enter a valid email address.');
 if(mode==='signup'&&(username.trim().length<2||username.trim().length>40))throw Error('Username must contain 2 to 40 characters.');
 if(mode==='signup'||mode==='reset'){
  if(password.length<8||password.length>128)throw Error('Use a password with 8 to 128 characters.');
  if(password!==confirmPassword)throw Error('Passwords do not match.');
 }else if(mode==='login'&&!password)throw Error('Enter your password.');
}
export function authErrorMessage(error){
 const code=error?.code||'';
 if(code==='invalid_credentials')return 'Email or password is incorrect.';
 if(code==='email_not_confirmed')return 'Verify your email before signing in. You can request another verification email.';
 if(['over_email_send_rate_limit','over_request_rate_limit'].includes(code)||error?.status===429)return 'Too many attempts. Please try again later.';
 if(['otp_expired','flow_state_expired','flow_state_not_found'].includes(code))return 'This link has expired or is invalid. Request a new link.';
 if(code==='same_password')return 'Choose a different password.';
 if(code==='weak_password')return 'Choose a stronger password.';
 if(code==='user_already_exists')return 'If this email is registered, sign in or request a password reset.';
 if(error?.name==='AuthRetryableFetchError'||error instanceof TypeError)return 'Could not reach the sign-in service. Check your connection and retry.';
 return error?.message||'Authentication failed. Please try again.';
}
