import {describe,it,expect,vi} from 'vitest';
vi.mock('./supabase',()=>({supabase:null}));
import {readCloudSnapshot,writeCloudSnapshot} from './cloudSnapshot.js';
function client(result){
 const q={select:vi.fn(()=>q),eq:vi.fn(()=>q),maybeSingle:vi.fn(async()=>result),insert:vi.fn(()=>q),update:vi.fn(()=>q)};
 return {from:vi.fn(()=>q),q};
}
describe('Cloud conditional-write adapter (mock database)',()=>{
 it('scopes reads to account ID',async()=>{const c=client({data:{data:{tasks:[]},updated_at:'2026-12-09T00:00:00Z'}});expect(await readCloudSnapshot('qa',c)).toEqual({snapshot:{tasks:[]},token:'2026-12-09T00:00:00Z'});expect(c.q.eq).toHaveBeenCalledWith('user_id','qa')});
 it('creates a row without blind upsert',async()=>{const c=client({data:{updated_at:'now'}});expect(await writeCloudSnapshot('qa',{},null,c)).toBe(true);expect(c.q.insert).toHaveBeenCalledOnce();expect(c.q.update).not.toHaveBeenCalled()});
 it('rejects a racing insert',async()=>{const c=client({error:{code:'23505'}});expect(await writeCloudSnapshot('qa',{},null,c)).toBe(false)});
 it('conditions update on both user and observed token',async()=>{const c=client({data:{updated_at:'now'}});const token='2026-12-09T00:00:00Z';expect(await writeCloudSnapshot('qa',{},token,c)).toBe(true);expect(c.q.eq.mock.calls).toEqual([['user_id','qa'],['updated_at',token]])});
 it('returns conflict for stale token',async()=>expect(await writeCloudSnapshot('qa',{},'2026-12-09T00:00:00Z',client({data:null}))).toBe(false));
 it('propagates network failure rather than overwriting',async()=>expect(readCloudSnapshot('qa',client({error:Error('Offline')}))).rejects.toThrow('Offline'));
});
