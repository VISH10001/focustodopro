import {useState} from 'react';
import { Monitor, Sun, Moon, Download, Upload, Copy } from 'lucide-react';
import './Appearance.css';
import { defaults, palettes, themeNames, themeEffects, normalizeAppearance } from './useInterfaceAppearance.js';
export default function AppearanceSettings({appearance,setSettings}){
 const {config,mode,colors,contrast}=appearance;
 const [message,setMessage]=useState('');
 const patch=change=>setSettings(prev=>({...prev,darkMode:'Dark',appearance:{...normalizeAppearance(prev.appearance,prev.darkMode),...change}}));
 const reset=()=>setSettings(prev=>({...prev,darkMode:'Dark',appearance:{...defaults}}));
 const exportTheme=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='focus-pro-theme.json';a.click();URL.revokeObjectURL(u)};
 const importTheme=async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>65536)throw Error();const v=JSON.parse(await f.text());if(!v||typeof v!=='object'||Array.isArray(v)||!Object.hasOwn(palettes,v.preset))throw Error();patch(normalizeAppearance(v));setMessage('Theme imported.')}catch{setMessage('Invalid theme file.')}e.target.value=''};
 const copyTheme=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(config,null,2));setMessage('Theme copied.')}catch{setMessage('Clipboard unavailable; use Export theme.')}};
 const row=(title,desc,control)=><div className="ap-row"><div><strong>{title}</strong><p>{desc}</p></div><div className="ap-control">{control}</div></div>;
 const picker=(key,label)=> <label className="ap-color"><input type="color" aria-label={label} value={colors[key]} onChange={e=>patch({[key]:e.target.value})}/><span>{colors[key].toUpperCase()}</span>{config[key]&&<button type="button" aria-label={'Reset '+label} onClick={()=>patch({[key]:''})}>×</button>}</label>;
 return <section className="ap-settings" data-appearance-settings>
 <h3>Appearance</h3><p className="ap-description">Choose the colors and fonts you see in Focus Pro Personal Edition.</p>
 <h4>Visual style</h4>
 {row('Color mode','Use light or dark colors, or follow your system setting.',<div className="ap-modes">{[['system',Monitor,'System'],['light',Sun,'Light'],['dark',Moon,'Dark']].map(([id,Icon,label])=><button type="button" key={id} aria-label={label} aria-pressed={config.mode===id} onClick={()=>patch({mode:id})}><span className={'ap-mini '+id}><i/><b/><b/><b/></span><span><Icon size={13}/> {label}</span></button>)}</div>)}
 {row('Theme','Start with a preset, then customize it.',<div className="ap-theme-tools"><button type="button" title="Export theme" onClick={exportTheme}><Download size={16}/></button><button type="button" title="Copy theme" onClick={copyTheme}><Copy size={16}/></button><label title="Import theme"><Upload size={16}/><input aria-label="Import theme" type="file" accept=".json,application/json" onChange={importTheme}/></label><select aria-label="Theme" value={config.preset} onChange={e=>patch({preset:e.target.value,accent:'',background:'',foreground:'',surface:''})}>{Object.entries(themeNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>)}
 <div className="ap-theme-gallery" aria-label="Theme previews">{Object.entries(themeNames).map(([id,label])=>{const [bg,surface,fg,accent]=palettes[id][mode];const effect=themeEffects[id];return <button type="button" key={id} aria-label={'Select '+label} aria-pressed={config.preset===id} onClick={()=>patch({preset:id,accent:'',background:'',foreground:'',surface:''})}><span className="ap-theme-swatch" style={{background:effect?'radial-gradient(circle at 85% 5%, '+effect.glow+'77, transparent 70%), '+bg:bg,color:fg}}><span className="ap-swatch-panel" style={{background:surface+(effect?.glass?'bd':'ff'),borderColor:fg+'35'}}><i style={{background:accent}}/><b style={{background:fg+'88'}}/><b style={{background:fg+'55'}}/></span></span><span>{label}</span></button>})}</div>
 {row('Accent','Color for highlights and selected controls.',picker('accent','Accent'))}
 {row('Background','Color behind app content.',picker('background','Background'))}
 {row('Foreground','Main text color.',picker('foreground','Foreground'))}
 {contrast<4.5&&<p className="ap-warning">Low text contrast ({contrast.toFixed(1)}:1). Choose more contrasting colors for readability.</p>}
 <details className="ap-advanced"><summary>Advanced</summary>
 {row('Card surface','Color of cards, panels and dialogs.',picker('surface','Card surface'))}
 {row('Font','Typeface used throughout the workspace.',<select aria-label="Font" value={config.font} onChange={e=>patch({font:e.target.value})}><option value="system">System default</option><option value="sans">Arial</option><option value="serif">Georgia</option><option value="mono">Consolas</option></select>)}
 {row('Text size','Adjust interface text size.',<div className="ap-size"><input aria-label="Text size" type="range" min="14" max="20" value={config.size} onChange={e=>patch({size:Number(e.target.value)})}/><span>{config.size}px</span></div>)}
 </details>
 <div className="ap-bottom"><span role="status">{message||'Changes are saved automatically.'}</span><button type="button" onClick={reset}>Reset to default</button></div>
 <p className="ap-description">Current mode: {mode}. Focus wallpapers and Space View retain their independent design.</p>
 </section>;
}
