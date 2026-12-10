import {describe,it,expect} from 'vitest';
import {futureStartDefault,validFutureStart,projectStartFields} from './projectStart.js';
const now=new Date(2026,11,10,14,25,30);
describe('optional project scheduling',()=>{
 it('starts immediately without a scheduled reminder date',()=>expect(projectStartFields(false,'2026-12-10','09:00',now)).toEqual({createdTimestamp:now.toISOString(),startDate:'',startTime:''}));
 it('rejects past times on the same day',()=>expect(validFutureStart('2026-12-10','09:00',now)).toBe(false));
 it('accepts future time today',()=>expect(validFutureStart('2026-12-10','15:00',now)).toBe(true));
 it('stores a valid future schedule separately from creation time',()=>expect(projectStartFields(true,'2026-12-11','09:00',now)).toEqual({createdTimestamp:now.toISOString(),startDate:'2026-12-11',startTime:'09:00'}));
 it('rejects invalid or absent values',()=>{expect(validFutureStart('2026-02-30','09:00',now)).toBe(false);expect(validFutureStart('2026-12-11','25:00',now)).toBe(false);expect(()=>projectStartFields(true,'','',now)).toThrow()});
 it('defaults to the next future minute including midnight',()=>{expect(futureStartDefault(now)).toEqual({date:'2026-12-10',time:'14:26'});expect(futureStartDefault(new Date(2026,11,10,23,59,59))).toEqual({date:'2026-12-11',time:'00:00'})});
});