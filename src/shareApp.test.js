import {describe,it,expect,vi} from 'vitest';
import {shareAppLink,appShareData} from './shareApp.js';
describe('share app',()=>{
 it('opens native Android sharing',async()=>{const native={shareApp:vi.fn().mockResolvedValue()};expect(await shareAppLink('android',native,{})).toBe('opened');expect(native.shareApp).toHaveBeenCalledOnce()});
 it('shares public website only',async()=>{const browser={share:vi.fn().mockResolvedValue()};await shareAppLink('web',{},browser);expect(browser.share).toHaveBeenCalledWith(appShareData);expect(appShareData.url).toBe('https://focustodopro.vercel.app/')});
 it('copies the public URL if web share is missing',async()=>{const browser={clipboard:{writeText:vi.fn().mockResolvedValue()}};expect(await shareAppLink('web',{},browser)).toBe('copied');expect(browser.clipboard.writeText).toHaveBeenCalledWith(appShareData.url)});
 it('treats cancellation normally',async()=>{const browser={share:vi.fn().mockRejectedValue({name:'AbortError'})};expect(await shareAppLink('web',{},browser)).toBe('cancelled')});
 it('reports native failures',async()=>{await expect(shareAppLink('android',{shareApp:vi.fn().mockRejectedValue(Error('failed'))},{})).rejects.toThrow('failed')});
});
