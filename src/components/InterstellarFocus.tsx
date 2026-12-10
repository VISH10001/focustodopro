import React, { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Play, Pause, X, Minus } from 'lucide-react';
import './InterstellarFocus.css';

const SPECTRA = [[185,215,255,.16],[225,238,255,.28],[255,252,245,.30],[255,232,196,.16],[255,196,142,.10]];
const MAX_Z=1800, FOV=360, random=Math.random;
const SystemBars=registerPlugin('SystemBars');
let barsQueue=Promise.resolve();
function setSpaceBars(hidden:boolean){
  barsQueue=barsQueue.catch(()=>{}).then(async()=>{
    try { if(hidden) await SystemBars.hide(); else await SystemBars.show(); }
    catch(error){console.warn('Space system bars:',error);}
  });
}
function star(fresh=false){
  let roll=random(), spectrum=SPECTRA[2];
  for(const s of SPECTRA){roll-=s[3];if(roll<=0){spectrum=s;break;}}
  const x=(random()-.5)*2400;
  return {x,y:random()<.32?x*-.28+(random()-.5)*420:(random()-.5)*2400,z:fresh?MAX_Z:10+random()*MAX_Z,size:.45+random()**3.1*1.65,brightness:.35+random()*.65,phase:random()*Math.PI*2,twinkle:.6+random()*1.6,rgb:spectrum.slice(0,3).join(',')};
}
function dust(fresh=false){return {x:(random()-.5)*1600,y:(random()-.5)*1200,z:fresh?900:40+random()*900,radius:1.2+random()*2.2,alpha:.02+random()*.045,rgb:random()<.3?'253,224,185':'147,197,253'};}
type Props={title:string; elapsed:number; total:number; running:boolean; idle:boolean; stopwatch:boolean; dialogOpen?:boolean; onToggle:()=>void; onStop:()=>void; onExit:()=>void;};
export default function InterstellarFocus({title,elapsed,total,running,idle,stopwatch,dialogOpen=false,onToggle,onStop,onExit}:Props){
  const android=Capacitor.getPlatform()==='android'&&Capacitor.isNativePlatform();
  const [barsVisible,setBarsVisible]=useState(!android);
  const hideTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const clearHide=()=>{if(hideTimer.current!==null){clearTimeout(hideTimer.current);hideTimer.current=null;}};
  const showSystemBars=()=>{
    if(!android)return;
    clearHide();setBarsVisible(true);
    if(!dialogOpen)hideTimer.current=setTimeout(()=>setBarsVisible(false),4000);
  };
  useEffect(()=>{
    if(!android)return;
    setSpaceBars(!(barsVisible||dialogOpen));
  },[android,barsVisible,dialogOpen]);
  useEffect(()=>{
    if(!android)return;
    if(dialogOpen){clearHide();return;}
    if(barsVisible){clearHide();hideTimer.current=setTimeout(()=>setBarsVisible(false),4000);}
    return clearHide;
  },[android,dialogOpen,barsVisible]);
  useEffect(()=>{
    if(!android)return;
    return()=>{clearHide();setSpaceBars(false);};
  },[android]);
  const space=useRef<HTMLCanvasElement>(null), fx=useRef<HTMLCanvasElement>(null), inner=useRef<HTMLDivElement>(null), pill=useRef<HTMLDivElement>(null), tip=useRef<HTMLDivElement>(null), shock=useRef<HTMLDivElement>(null);
  const percent=stopwatch?null:Math.max(0,Math.min(100,elapsed/Math.max(1,total)*100));
  const live=useRef({percent,running,idle}); live.current={percent,running,idle};
  useEffect(()=>{
    const canvas=space.current, bar=fx.current, track=inner.current, fill=pill.current, spear=tip.current, ripple=shock.current;
    if(!canvas||!bar||!track||!fill||!spear||!ripple)return;
    const ctx=canvas.getContext('2d'), b=bar.getContext('2d'); if(!ctx||!b)return;
    const stars=Array.from({length:1250},()=>star()), cloud=Array.from({length:28},()=>dust());
    let w=0,h=0,bw=0,bh=0,frame=0,last=performance.now(),velocity=.16,surge=.12,boost=0,px=0,py=0,sx=0,sy=0,wasRunning=false;
    let streaks:any[]=[],sparks:any[]=[];
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const resize=()=>{const dpr=Math.min(devicePixelRatio||1,2); const r=canvas.getBoundingClientRect(); w=r.width;h=r.height;bw=track.clientWidth;bh=track.clientHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);bar.width=Math.round(bw*dpr);bar.height=Math.round(bh*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);b.setTransform(dpr,0,0,dpr,0,0);};
    const ro=new ResizeObserver(resize);ro.observe(canvas);ro.observe(track);resize();
    const pointer=(e:PointerEvent)=>{px=(e.clientX/Math.max(1,w)-.5)*2;py=(e.clientY/Math.max(1,h)-.5)*2;};window.addEventListener('pointermove',pointer);
    function emit(x:number,burst=false){
      streaks.push({x:Math.max(0,x-random()*(burst?8:22)),y:bh*(.14+random()*.72),v:(burst?16:10)+random()*(burst?20:12),len:(burst?36:20)+random()*(burst?78:40),a:burst?1:.5+random()*.35,decay:.036+random()*.035,thick:.8+random()*1.2});
      if(burst||random()<.32)sparks.push({x,y:bh*(.18+random()*.64),vx:1+random()*6,vy:(random()-.5)*1.9,a:.85+random()*.15,r:.9+random()*1.3});
    }
    function draw(now:number){
      const dt=Math.min(.05,Math.max(0,(now-last)/1000)), step=dt*60;last=now;
      const {percent,running,idle}=live.current, reduced=motion.matches;
      const width=percent===null?0:8+percent/100*Math.max(0,bw-8);
      if(running&&!wasRunning&&!reduced){boost=.85;velocity=Math.max(velocity,2.6);ripple.classList.remove('fire');void ripple.offsetWidth;ripple.classList.add('fire');for(let i=0;i<18;i++)emit(width,true);}
      if(idle&&!running){streaks=[];sparks=[];boost=0;ripple.classList.remove('fire');}
      wasRunning=running;boost=Math.max(0,boost-dt);
      surge+=((boost>0?.96:running?.36:.12)-surge)*Math.min(1,dt*12);
      velocity+=((running?Math.min(2.8,1.15+surge*1.85):.16)-velocity)*Math.min(1,dt*3.2);
      sx+=(px-sx)*Math.min(1,dt*2.4);sy+=(py-sy)*Math.min(1,dt*2.4);
      const cx=w*.5-(reduced?0:sx*36),cy=h*.48-(reduced?0:sy*26),zStep=reduced?0:velocity*95*dt;
      ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
      if(w>0&&h>0){
        ctx.save();ctx.translate(cx,cy);ctx.rotate(-.26);ctx.scale(1.4,.32);
        const g=ctx.createRadialGradient(0,0,0,0,0,Math.max(w,h)*.62);g.addColorStop(0,'rgba(18,26,46,.14)');g.addColorStop(.45,'rgba(10,14,26,.06)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,Math.max(w,h)*.62,0,Math.PI*2);ctx.fill();ctx.restore();
      }
      for(const s of stars){
        s.z-=zStep;if(s.z<=4){Object.assign(s,star(true));continue;}
        const scale=FOV/s.z,x=cx+s.x*scale,y=cy+s.y*scale;if(x< -80||x>w+80||y< -80||y>h+80)continue;
        const a=Math.min(1,Math.max(0,1-s.z/MAX_Z)**1.15*1.25*s.brightness*(reduced?1:.88+.12*Math.sin(now*.001*s.twinkle+s.phase))),r=Math.min(5,Math.max(.4,s.size*scale*.38));
        if(!reduced&&velocity>.9){const prev=FOV/Math.min(MAX_Z,s.z+zStep*(1.4+Math.max(0,(velocity-.75)/5.5)*3.4));ctx.strokeStyle='rgba('+s.rgb+','+a*.45+')';ctx.lineWidth=Math.min(2,r*1.15);ctx.beginPath();ctx.moveTo(cx+s.x*prev,cy+s.y*prev);ctx.lineTo(x,y);ctx.stroke();}
        ctx.fillStyle='rgba('+s.rgb+','+a+')';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
        if(r>1.3&&a>.72){ctx.fillStyle='rgba('+s.rgb+','+a*.14+')';ctx.beginPath();ctx.arc(x,y,r*2.4,0,Math.PI*2);ctx.fill();}
      }
      for(const d of cloud){d.z-=zStep*1.2;if(d.z<=12)Object.assign(d,dust(true));const k=FOV/d.z;ctx.fillStyle='rgba('+d.rgb+','+Math.max(0,d.alpha*(1-d.z/900))+')';ctx.beginPath();ctx.arc(cx+d.x*k,cy+d.y*k,Math.min(4.5,d.radius*k*.38),0,Math.PI*2);ctx.fill();}
      fill.style.width=percent===null?'0px':width+'px';spear.style.width=Math.min(width,20+surge*54)+'px';spear.style.opacity=String(.68+surge*.32);
      b.clearRect(0,0,bw,bh);
      if(!reduced&&percent!==null&&(running||boost>0)){
        const len=Math.min(bw-width,46+surge*155);
        if(len>2){const g=b.createLinearGradient(width,0,width+len,0);g.addColorStop(0,'rgba(255,255,255,'+surge*.58+')');g.addColorStop(.25,'rgba(125,211,252,'+surge*.4+')');g.addColorStop(1,'rgba(59,130,246,0)');b.fillStyle=g;b.beginPath();b.moveTo(width,bh*.16);b.lineTo(width+len,bh*.43);b.lineTo(width+len,bh*.57);b.lineTo(width,bh*.84);b.closePath();b.fill();}
        if(percent<99.8&&random()<Math.min(1,.55*step))emit(width);
      }
      streaks=streaks.filter(s=>{s.x+=s.v*step;s.a-=s.decay*step;if(s.a<=0||s.x-s.len>bw)return false;const x1=Math.max(0,s.x-s.len),x2=Math.min(bw,s.x);if(x2>x1){const g=b.createLinearGradient(x1,s.y,x2,s.y);g.addColorStop(0,'rgba(59,130,246,0)');g.addColorStop(1,'rgba(235,248,255,'+s.a+')');b.strokeStyle=g;b.lineWidth=s.thick;b.beginPath();b.moveTo(x1,s.y);b.lineTo(x2,s.y);b.stroke();}return true;});
      sparks=sparks.filter(p=>{p.x+=p.vx*step;p.y+=p.vy*step;p.a-=.045*step;if(p.a<=0||p.x>bw)return false;b.fillStyle='rgba(224,242,254,'+p.a+')';b.beginPath();b.arc(p.x,p.y,p.r,0,Math.PI*2);b.fill();return true;});
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);ro.disconnect();window.removeEventListener('pointermove',pointer);};
  },[]);
  const shown=Math.max(0,Math.floor(elapsed));
  return <div className="interstellar-focus" data-interstellar-focus="true" onClick={e=>{
    if(android && !(e.target as HTMLElement).closest('.interstellar-dock')) showSystemBars();
  }}>
    <canvas ref={space} id="spaceCanvas" aria-hidden="true"/>
    <div className="interstellar-vignette" aria-hidden="true"/>
    <div className="interstellar-stage"><section className="interstellar-dock" aria-label="Focus session controls">
      <header><span className="interstellar-title">{title}</span><span className="interstellar-elapsed">{Math.floor(shown/60)}m {String(shown%60).padStart(2,'0')}s elapsed</span></header>
      <div className="interstellar-row">
        <div className={'interstellar-track'+(running?' is-active':'')} role={stopwatch?'status':'progressbar'} aria-label={stopwatch?'Stopwatch elapsed time':'Pomodoro focus session progress'} aria-valuemin={stopwatch?undefined:0} aria-valuemax={stopwatch?undefined:100} aria-valuenow={percent===null?undefined:percent}>
          <div className="interstellar-inner" ref={inner}><div className="interstellar-shock" ref={shock}/><div className="interstellar-pill" ref={pill}><div className="interstellar-tip" ref={tip}/></div><span className="interstellar-percent">{percent===null?'Stopwatch':Math.floor(percent)+'%'}</span><canvas ref={fx} id="barFxCanvas" aria-hidden="true"/></div>
        </div>
        <div className="interstellar-controls" role="group" aria-label="Session actions">
        <button className="interstellar-play" type="button" title={running?'Pause':'Start / Resume'} aria-label={running?'Pause focus session':'Start or resume focus session'} onClick={onToggle}>{running?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</button>
        <button className="interstellar-stop" type="button" title="Stop Pomodoro" aria-label="Stop Pomodoro" disabled={idle} onClick={onStop}><X size={17}/></button>
    <button className="interstellar-exit" type="button" title="Minimize Space View" aria-label="Minimize Space View" onClick={onExit}><Minus size={18}/></button>
        </div>
      </div>
    </section></div>
  </div>;
}
