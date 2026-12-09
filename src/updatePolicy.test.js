import {describe,it,expect} from 'vitest';
import {validateAndroidUpdate,validateWebUpdate} from './updatePolicy.js';
const current={versionCode:5,versionName:'1.0.3'};
const next={versionCode:6,versionName:'1.0.4',apkUrl:'https://focustodopro.vercel.app/updates/focustodopro.apk',sha256:'a'.repeat(64)};
describe('Update metadata safety',()=>{
 it('accepts newer Android release',()=>expect(validateAndroidUpdate(next,current)).toMatchObject({kind:'android',currentVersion:'1.0.3'}));
 it('ignores equal and older versions',()=>{expect(validateAndroidUpdate({...next,versionCode:5},current)).toBeNull();expect(validateAndroidUpdate({...next,versionCode:4},current)).toBeNull()});
 it('rejects missing checksum or invalid version',()=>{expect(()=>validateAndroidUpdate({...next,sha256:'bad'},current)).toThrow();expect(()=>validateAndroidUpdate({...next,versionCode:1.5},current)).toThrow()});
 it('rejects insecure and untrusted APK origins',()=>{expect(()=>validateAndroidUpdate({...next,apkUrl:'http://focustodopro.vercel.app/a.apk'},current)).toThrow();expect(()=>validateAndroidUpdate({...next,apkUrl:'https://example.com/a.apk'},current)).toThrow()});
 it('detects a new web build even if marketing version stays the same',()=>expect(validateWebUpdate({versionName:'1.0.3',buildId:'new-build'},{versionName:'1.0.3',buildId:'old-build'})).toMatchObject({kind:'web',buildId:'new-build'}));
 it('ignores current web build and rejects malformed manifests',()=>{expect(validateWebUpdate({versionName:'1.0.3',buildId:'same'},{versionName:'1.0.3',buildId:'same'})).toBeNull();expect(()=>validateWebUpdate({},{})).toThrow()});
});
