import {useState,useEffect} from 'react';
export const defaults={mode:'dark',preset:'default',accent:'',background:'',foreground:'',surface:'',font:'system',size:16};
export const palettes={
 default:{dark:['#0d1528','#15213b','#f4f4f5','#ef5350'],light:['#f5f7fc','#ffffff','#17243a','#c43d42']},
 graphite:{dark:['#141416','#202024','#f4f4f5','#ef5350'],light:['#f5f5f5','#ffffff','#202024','#b93640']},
 amoled:{dark:['#000000','#111114','#f4f4f5','#ef5350'],light:['#ffffff','#f4f4f5','#111114','#b93640']},
 ocean:{dark:['#071e29','#102e3d','#e5f5ff','#38bdf8'],light:['#eef8fb','#ffffff','#163746','#0369a1']},
 liquidGlass:{dark:['#101b35','#273959','#f6f8ff','#93baff'],light:['#dbe9fa','#f4f8ff','#182840','#205ab3']},
 shiningGlass:{dark:['#1d1730','#3b3052','#faf4ff','#e5afff'],light:['#f2e2fa','#fff5ff','#38234a','#8543a3']},
 transparentGlass:{dark:['#102b32','#23434b','#eaffff','#7be5dc'],light:['#d7f2ed','#f3fffc','#173d39','#08776e']},
 frostedGlass:{dark:['#252d3b','#394657','#f3f7fc','#b6d1ed'],light:['#e2e8f0','#f9fbff','#263445','#38658d']},
 crystalGlass:{dark:['#10213d','#23365d','#f4f8ff','#9ddcfb'],light:['#e2edff','#f8fbff','#203350','#245fa0']},
 pixelDynamic:{dark:['#20251e','#303b2d','#e9f3e2','#bcdfa8'],light:['#eff5e8','#f8fcf3','#273723','#38692f']},
 materialExpressive:{dark:['#251b32','#402e50','#fff0ff','#e1b5ff'],light:['#f7eafb','#fff7ff','#3b244b','#8343a0']},
 aurora:{dark:['#102a38','#23464b','#e9fffa','#90edc9'],light:['#e0f5ee','#f5fffc','#173d36','#08765b']},
 titanium:{dark:['#232329','#34343c','#f6f5f7','#d9c8ae'],light:['#edeae4','#fcfaf7','#38332e','#79613e']},
 midnightPrism:{dark:['#171329','#302548','#f5efff','#b9a0ff'],light:['#ebe4fa','#faf6ff','#34284e','#6745b8']},

};

export const themeNames={default:'Default · Navy',graphite:'Graphite',amoled:'AMOLED Black',ocean:'Ocean',liquidGlass:'Liquid Glass',shiningGlass:'Shining Glass',transparentGlass:'Liquid Translucent',frostedGlass:'Frosted Glass',crystalGlass:'Crystal Glass',pixelDynamic:'Pixel Dynamic',materialExpressive:'Material Expressive',aurora:'Aurora Flow',titanium:'Titanium',midnightPrism:'Midnight Prism'};
export const themeEffects={
 liquidGlass:{glass:true,opacity:76,blur:16,glow:'#679bff',secondary:'#b38dff',shine:18},
 shiningGlass:{glass:true,opacity:78,blur:12,glow:'#e6a0fa',secondary:'#f2b179',shine:32},
 transparentGlass:{glass:true,opacity:60,blur:10,glow:'#48c8bc',secondary:'#6bace0',shine:10},
 frostedGlass:{glass:true,opacity:88,blur:22,glow:'#9eb9d6',secondary:'#a6b8ce',shine:12},
 crystalGlass:{glass:true,opacity:70,blur:15,glow:'#81cffa',secondary:'#8b95fa',shine:24},
 pixelDynamic:{glass:false,glow:'#9fca85',secondary:'#b7c9a6',shine:0},
 materialExpressive:{glass:false,glow:'#ca9bea',secondary:'#efa9b6',shine:0},
 aurora:{glass:true,opacity:82,blur:14,glow:'#58d5a6',secondary:'#6e9fee',shine:14},
 titanium:{glass:false,glow:'#c7b69d',secondary:'#a9a9b5',shine:0},
 midnightPrism:{glass:true,opacity:83,blur:13,glow:'#a88df5',secondary:'#e18cca',shine:20}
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
 return resolveAppearance(settings,systemDark);
}
export function resolveAppearance(settings,systemDark=false){
 const config=normalizeAppearance(settings.appearance,settings.darkMode);
 const mode=config.mode==='system'?(systemDark?'dark':'light'):config.mode;
 const [bg,baseSurface,fg,accent]=palettes[config.preset][mode];
 const background=config.background||bg,foreground=config.foreground||fg,highlight=config.accent||accent;
 const surface=config.surface||(config.background?mix(background,foreground,mode==='light'?.04:.045):baseSurface);
 const baseDefault=mode==='dark'&&config.preset==='default'&&!config.background&&!config.foreground&&!config.surface;
 const vars={'--ap-bg':background,'--ap-surface':surface,'--ap-low':baseDefault?'#10192c':mix(background,surface,.5),'--ap-control':baseDefault?'#202b44':mix(surface,foreground,.065),'--ap-hover':baseDefault?'#293650':mix(surface,foreground,.12),'--ap-high':baseDefault?'#354460':mix(surface,foreground,.20),'--ap-border':baseDefault?'#293650':mix(surface,foreground,.16),'--ap-border-strong':baseDefault?'#3b4965':mix(surface,foreground,.28),'--ap-fg':foreground,'--ap-muted':mix(foreground,background,.32),'--ap-subtle':mix(foreground,background,.45),'--ap-accent':highlight,'--ap-on-accent':luminance(highlight)>.44?'#101010':'#ffffff','--ap-font':fonts[config.font],'--ap-size':config.size+'px','--ap-scale':config.size/16};
 const effect=themeEffects[config.preset];
 const strength=effect?.glass?effect.opacity:100;
 const customBackground=Boolean(config.background);
 Object.assign(vars,{'--ap-glass-opacity':strength+'%','--ap-glass-blur':(effect?.blur||0)+'px','--ap-glow':customBackground?highlight:(effect?.glow||highlight),'--ap-glow-secondary':customBackground?highlight:(effect?.secondary||highlight),'--ap-shine':(effect?.shine||0)+'%','--ap-glass-edge':mode==='light'?'#ffffff':'#c2d9ff','--ap-surface-raised':mix(surface,foreground,.05),'--ap-card':surface});
 return {config,mode,vars,effect,gradient:baseDefault,colors:{background,foreground,surface,accent:highlight},contrast:(Math.max(luminance(background),luminance(foreground))+.05)/(Math.min(luminance(background),luminance(foreground))+.05)};
}
