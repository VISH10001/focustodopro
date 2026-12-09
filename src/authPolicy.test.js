import {describe,it,expect} from 'vitest';
import {authRedirect,authCallback,validateAuth,authErrorMessage,WEB_APP} from './authPolicy.js';
describe('Authentication policy',()=>{
 it('routes packaged desktop email links to HTTPS',()=>expect(authRedirect({href:'file:///app/index.html'})).toBe(WEB_APP));
 it('routes native mobile links to HTTPS rather than localhost',()=>expect(authRedirect({href:'https://localhost/'},true)).toBe(WEB_APP));
 it('preserves legitimate web origin',()=>expect(authRedirect({href:'https://example.com/login'})).toBe('https://example.com/'));
 it('detects recovery and expired links',()=>{expect(authCallback({href:'https://example.com/?auth=recovery#type=recovery'}).recovery).toBe(true);expect(authCallback({href:'https://example.com/#error_code=otp_expired'}).error).toBe(true)});
 it('rejects invalid email and short username',()=>{expect(()=>validateAuth('login',{email:'bad',password:'abc'})).toThrow();expect(()=>validateAuth('signup',{email:'qa@example.test',username:'a',password:'abc12345',confirmPassword:'abc12345'})).toThrow()});
 it('validates confirmation and password length for signup and recovery',()=>{expect(()=>validateAuth('reset',{password:'abc',confirmPassword:'abc'})).toThrow();expect(()=>validateAuth('reset',{password:'abc12345',confirmPassword:'abc12346'})).toThrow();expect(()=>validateAuth('reset',{password:'abc12345',confirmPassword:'abc12345'})).not.toThrow()});
 it('does not block legitimate legacy passwords at sign-in',()=>expect(()=>validateAuth('login',{email:'qa@example.test',password:'123456'})).not.toThrow());
 it('maps invalid credentials, verification and throttling to clear feedback',()=>{expect(authErrorMessage({code:'invalid_credentials'})).toMatch(/incorrect/);expect(authErrorMessage({code:'email_not_confirmed'})).toMatch(/Verify/);expect(authErrorMessage({status:429})).toMatch(/Too many/)});
});
