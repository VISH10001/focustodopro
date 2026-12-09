// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {renderHook,act,cleanup} from '@testing-library/react';
vi.mock('./cloudSnapshot.js',()=>({readCloudSnapshot:vi.fn(),writeCloudSnapshot:vi.fn()}));
vi.mock('./syncSafety.js',async original=>{const actual=await original();return {...actual,fingerprint:async v=>actual.canonical(v)}});
import {readCloudSnapshot,writeCloudSnapshot} from './cloudSnapshot.js';
import {canonical} from './syncSafety.js';
import {useSafeCloudSync} from './useSafeCloudSync.js';
const snapshot=title=>({tasks:[{id:'t',title}]});
const user={id:'qa-account'},validate=x=>x;
const baseKey='ftd_cloud_base_v3_qa-account';
const remote=(title,token='2026-12-09T00:00:00Z')=>({snapshot:snapshot(title),token});
const mount=(data,hadLocal=true)=>{const apply=vi.fn();const hook=renderHook(({data})=>useSafeCloudSync({user,snapshot:data,validate,apply,hadLocal}),{initialProps:{data}});return {...hook,apply}};
const run=async hook=>{await act(async()=>{await hook.result.current.retry()})};
beforeEach(()=>{const m=new Map();vi.stubGlobal('localStorage',{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),clear:()=>m.clear()});vi.resetAllMocks();writeCloudSnapshot.mockResolvedValue(true)});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('Safe synchronization hook with simulated cloud',()=>{
 it('pulls existing cloud on a genuinely fresh device',async()=>{readCloudSnapshot.mockResolvedValue(remote('remote'));const h=mount(snapshot('initial'),false);await run(h);expect(h.apply).toHaveBeenCalledWith(snapshot('remote'));expect(writeCloudSnapshot).not.toHaveBeenCalled()});
 it('uploads offline edits only after reconnect and unchanged baseline',async()=>{localStorage.setItem(baseKey,canonical(snapshot('base')));readCloudSnapshot.mockRejectedValueOnce(Error('Offline')).mockResolvedValue(remote('base'));const h=mount(snapshot('edited'));await run(h);expect(h.result.current.status).toBe('offline');expect(h.apply).not.toHaveBeenCalled();await run(h);expect(writeCloudSnapshot).toHaveBeenCalledWith(user.id,snapshot('edited'),'2026-12-09T00:00:00Z');expect(h.result.current.status).toBe('synced')});
 it('pauses concurrent edits and keeps both versions',async()=>{localStorage.setItem(baseKey,canonical(snapshot('base')));readCloudSnapshot.mockResolvedValue(remote('other device'));const h=mount(snapshot('my edit'));await run(h);expect(h.result.current.status).toBe('conflict');expect(h.result.current.conflict.remote).toEqual(snapshot('other device'));expect(h.apply).not.toHaveBeenCalled();expect(writeCloudSnapshot).not.toHaveBeenCalled()});
 it('does not silently choose a stale reviewed conflict',async()=>{readCloudSnapshot.mockResolvedValueOnce(remote('first')).mockResolvedValue(remote('newer','2026-12-09T01:00:00Z'));const h=mount(snapshot('local'));await run(h);await act(async()=>{await h.result.current.resolve('local')});expect(h.result.current.status).toBe('changed');expect(writeCloudSnapshot).not.toHaveBeenCalled()});
 it('keeps recovery of local data when explicitly choosing cloud',async()=>{readCloudSnapshot.mockResolvedValue(remote('remote'));const h=mount(snapshot('local'));await run(h);await act(async()=>{await h.result.current.resolve('cloud')});expect(h.apply).toHaveBeenCalledWith(snapshot('remote'));expect(JSON.parse(localStorage.getItem('ftd_conflict_local_recovery_v3_qa-account')).data).toEqual(snapshot('local'))});
 it('keeps recovery of cloud data before an explicit conditional push',async()=>{readCloudSnapshot.mockResolvedValue(remote('remote'));const h=mount(snapshot('local'));await run(h);await act(async()=>{await h.result.current.resolve('local')});expect(JSON.parse(localStorage.getItem('ftd_conflict_cloud_recovery_v3_qa-account')).data).toEqual(snapshot('remote'));expect(writeCloudSnapshot).toHaveBeenCalledWith(user.id,snapshot('local'),'2026-12-09T00:00:00Z')});
 it('retains local data on a racing conditional update',async()=>{localStorage.setItem(baseKey,canonical(snapshot('base')));readCloudSnapshot.mockResolvedValue(remote('base'));writeCloudSnapshot.mockResolvedValue(false);const h=mount(snapshot('local'));await run(h);expect(h.result.current.status).toBe('changed');expect(localStorage.getItem(baseKey)).toBe(canonical(snapshot('base')));expect(h.apply).not.toHaveBeenCalled()});
 it('does not apply a cloud read if local edit happened mid-request',async()=>{let done;readCloudSnapshot.mockReturnValue(new Promise(r=>{done=r}));const h=mount(snapshot('first'),false);let pending;await act(async()=>{pending=h.result.current.retry();await Promise.resolve();await Promise.resolve()});h.rerender({data:snapshot('new local edit')});await act(async()=>{done(remote('remote'));await pending});expect(h.apply).not.toHaveBeenCalled();expect(writeCloudSnapshot).not.toHaveBeenCalled()});
});
