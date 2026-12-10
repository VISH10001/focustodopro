import {describe,it,expect} from 'vitest';
import {palettes,themeNames,themeEffects,normalizeAppearance,resolveAppearance} from './useInterfaceAppearance.js';
describe('Appearance theme catalogue',()=>{
 it('retains original four and adds ten new presets',()=>{expect(Object.keys(palettes)).toHaveLength(14);expect(Object.keys(themeEffects)).toHaveLength(10);expect(Object.keys(themeNames)).toEqual(Object.keys(palettes));});
 it.each(Object.keys(palettes))('keeps %s valid with accessible light/dark text',preset=>{
  for(const mode of ['light','dark']){const a=resolveAppearance({appearance:{preset,mode}});expect(a.config.preset).toBe(preset);expect(a.contrast).toBeGreaterThanOrEqual(4.5);expect(a.vars['--ap-surface']).toBe(palettes[preset][mode][1]);}
 });
 it('resolves system mode and glass tokens',()=>{const a=resolveAppearance({appearance:{mode:'system',preset:'liquidGlass'}},true);expect(a.mode).toBe('dark');expect(a.effect.glass).toBe(true);expect(a.vars['--ap-glass-opacity']).toBe('76%');});
 it('honors custom colors and resets invalid presets',()=>{expect(resolveAppearance({appearance:{preset:'aurora',background:'#123456'}}).colors.background).toBe('#123456');expect(normalizeAppearance({preset:'invalid'}).preset).toBe('default')});
});