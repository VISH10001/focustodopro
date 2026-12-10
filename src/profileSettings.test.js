import {describe,it,expect} from 'vitest';
import {normalizeProfileSettings as normalize} from './profileSettings.js';
const a={id:'a',email:'alice@example.test',user_metadata:{username:'Alice'}};
const b={id:'b',email:'bob@example.test',user_metadata:{username:'Bob'}};
describe('account-specific profiles',()=>{
 it('uses signup metadata for fresh users',()=>{expect(normalize({username:'',email:''},a).username).toBe('Alice');expect(normalize({},b).username).toBe('Bob')});
 it('repairs polluted legacy defaults and preserves planner preferences',()=>{expect(normalize({username:'LegacyUser',email:'legacy@example.test',avatarUrl:'old',pomodoroLength:40},a)).toMatchObject({username:'Alice',email:a.email,avatarUrl:'',pomodoroLength:40,profileOwnerId:'a'})});
 it('preserves a custom name owned by the current account',()=>expect(normalize({username:'Custom',email:a.email,profileOwnerId:'a',avatarUrl:'photo'},a)).toMatchObject({username:'Custom',avatarUrl:'photo'}));
 it('does not import another account profile',()=>expect(normalize({username:'Alice',email:a.email,profileOwnerId:'a',avatarUrl:'photo'},b)).toMatchObject({username:'Bob',email:b.email,avatarUrl:''}));
 it('uses email fallback for older accounts without metadata',()=>expect(normalize({}, {id:'c',email:'charlie@example.test'}).username).toBe('charlie'));
 it('keeps actual owner legacy name',()=>expect(normalize({username:'LegacyUser',email:'legacy@example.test'},{id:'owner',email:'legacy@example.test'}).username).toBe('LegacyUser'));
 it('does not expose old email offline',()=>expect(normalize({username:'LegacyUser',email:'legacy@example.test'},{id:'local',isLocal:true})).toMatchObject({username:'Offline user',email:''}));
});
