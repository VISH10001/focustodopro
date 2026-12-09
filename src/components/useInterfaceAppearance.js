import {useState,useEffect} from 'react';
export const defaults={mode:'dark',preset:'default',accent:'',background:'',foreground:'',surface:'',font:'system',size:16};
export const palettes={
 default:{dark:['#0d1528','#15213b','#f4f4f5','#ef5350'],light:['#f5f7fc','#ffffff','#17243a','#c43d42']},
 graphite:{dark:['#141416','#202024','#f4f4f5','#ef5350'],light:['#f5f5f5','#ffffff','#202024','#b93640']},
 amoled:{dark:['#000000','#111114','#f4f4f5','#ef5350'],light:['#ffffff','#f4f4f5','#111114','#b93640']},
 ocean:{dark:['#071e29','#102e3d','#e5f5ff','#38bdf8'],light:['#eef8fb','#ffffff','#163746','#0369a1']},
};
const fonts={system:'system-ui, "Segoe UI", sans-serif',sans:'Arial, sans-serif',serif:'Georgia, serif',mono:'Consolas, monospace'};
const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
export function normalizeAppearance(v,legacy){
 const o=v&&typeof v==='object'?v:{};
 return {mode:['system','light','dark'].includes(o.mode)?o.mode:'dark',preset:Object.hasOwn(palettes,o.preset)?o.preset:legacy==='AMOLED Black'?'amoled':'default',
 accent:hex(o.accent)?o.accent:'',background:hex(o.background)?o.background:'',foreground:hex(o.foreground)?o.foreground:'',surface:hex(o.surface)?o.surface:'',
 font:Object.hasOwn(fonts,o.font)?o.font:'system',size:Number.isFinite(o.size)?Math.max(14,Math.min(20,Math.round(o.size))):16};
}
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const luminance=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function useInterfaceAppearance(settings){
 const [systemDark,setSystemDark]=useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches);
 useEffect(()=>{const m=window.matchMedia('(prefers-color-scheme: dark)');const change=e=>setSystemDark(e.matches);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[]);
 const config=normalizeAppearance(settings.appearance,settings.darkMode);
 const mode=config.mode==='system'?(systemDark?'dark':'light'):config.mode;
 const [bg,baseSurface,fg,accent]=palettes[config.preset][mode];
 const background=config.background||bg,foreground=config.foreground||fg,highlight=config.accent||accent;
 const surface=config.surface||(config.background?mix(background,foreground,mode==='light'?.04:.045):baseSurface);
 const baseDefault=mode==='dark'&&config.preset==='default'&&!config.background&&!config.foreground&&!config.surface;
 const vars={'--ap-bg':background,'--ap-surface':surface,'--ap-low':baseDefault?'#10192c':mix(background,surface,.5),'--ap-control':baseDefault?'#202b44':mix(surface,foreground,.065),'--ap-hover':baseDefault?'#293650':mix(surface,foreground,.12),'--ap-high':baseDefault?'#354460':mix(surface,foreground,.20),'--ap-border':baseDefault?'#293650':mix(surface,foreground,.16),'--ap-border-strong':baseDefault?'#3b4965':mix(surface,foreground,.28),'--ap-fg':foreground,'--ap-muted':mix(foreground,background,.32),'--ap-subtle':mix(foreground,background,.45),'--ap-accent':highlight,'--ap-on-accent':luminance(highlight)>.44?'#101010':'#ffffff','--ap-font':fonts[config.font],'--ap-size':config.size+'px','--ap-scale':config.size/16};
 return {config,mode,vars,gradient:baseDefault,colors:{background,foreground,surface,accent:highlight},contrast:(Math.max(luminance(background),luminance(foreground))+.05)/(Math.min(luminance(background),luminance(foreground))+.05)};
}
