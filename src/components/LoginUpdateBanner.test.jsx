// @vitest-environment jsdom
import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';
const mock=vi.hoisted(()=>({check:vi.fn(),install:vi.fn(),listener:null,remove:vi.fn()}));
vi.mock('../appUpdater.js',()=>({checkForAppUpdate:mock.check,downloadAndInstallUpdate:mock.install,addUpdateDownloadListener:callback=>{mock.listener=callback;return {remove:mock.remove}}}));
import LoginUpdateBanner from './LoginUpdateBanner.jsx';
const update={versionName:'1.0.4',currentVersion:'1.0.3',kind:'windows',releaseNotes:'QA release'};
beforeEach(()=>{vi.stubGlobal('React',React);vi.resetAllMocks();mock.check.mockResolvedValue(update)});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
describe('Pre-login future update workflow',()=>{
 it('automatically detects newer version before sign-in',async()=>{render(<LoginUpdateBanner/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');expect(mock.check).toHaveBeenCalledOnce()});
 it('can dismiss and recheck a release',async()=>{render(<LoginUpdateBanner/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');fireEvent.click(screen.getByText('Remind Later'));expect(screen.queryByText('Focus Pro Personal Edition 1.0.4 available')).toBeNull();fireEvent.click(screen.getByText('Check for updates'));await screen.findByText('Focus Pro Personal Edition 1.0.4 available')});
 it('rechecks on reconnect',async()=>{mock.check.mockResolvedValueOnce(null);render(<LoginUpdateBanner/>);await act(async()=>{});expect(screen.queryByText('Focus Pro Personal Edition 1.0.4 available')).toBeNull();await act(async()=>window.dispatchEvent(new Event('online')));await screen.findByText('Focus Pro Personal Edition 1.0.4 available')});
 it('shows progress and retries download failure',async()=>{let reject;mock.install.mockReturnValueOnce(new Promise((_,r)=>{reject=r})).mockResolvedValueOnce({started:true});render(<LoginUpdateBanner/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');fireEvent.click(screen.getByText('Update Now'));await act(async()=>mock.listener({progress:42}));expect(screen.getByText('42%')).toBeTruthy();await act(async()=>reject(Error('Network interrupted')));await screen.findByText('Network interrupted');fireEvent.click(screen.getByText('Update Now'));await screen.findByText(/Restarting to install/);expect(mock.install).toHaveBeenCalledTimes(2)});
 it('handles Android installation permission explicitly',async()=>{mock.check.mockResolvedValue({...update,kind:'android'});mock.install.mockResolvedValue({permissionRequired:true});render(<LoginUpdateBanner/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');fireEvent.click(screen.getByText('Update Now'));await screen.findByText(/Allow installation in Android Settings/)});
 it('blocks update install during password recovery or authentication',async()=>{render(<LoginUpdateBanner blocked/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');expect(screen.getByText('Update Now').disabled).toBe(true)});
 it('reports unsupported installation instead of fake success',async()=>{mock.install.mockResolvedValue(null);render(<LoginUpdateBanner/>);await screen.findByText('Focus Pro Personal Edition 1.0.4 available');fireEvent.click(screen.getByText('Update Now'));await screen.findByText('No installer was started.')});
});
