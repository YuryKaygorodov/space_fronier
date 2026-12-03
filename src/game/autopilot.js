import{player}from'./state.js';
import{clamp,angDiff}from'../core/utils.js';
import{Snd}from'../core/audio.js';
import{keys,getRefFrame}from'./physics.js';
import{toast}from'../ui/toast.js';

let _refs={};
export function setAutopilotRefs(refs){_refs=refs;}
export let autopilot={mode:null,target:null,point:null};
function apDesc(){
 if(autopilot.mode==='goto')return 'курс → '+(autopilot.target?autopilot.target.name:'точка');
 if(autopilot.mode==='orbit')return 'орбита '+autopilot.target.name;
 if(autopilot.mode==='dock')return 'стыковка с '+autopilot.target.name;
 return '';
}
export function apTargetPos(){
 if(autopilot.target)return{x:autopilot.target.x,y:autopilot.target.y,vx:autopilot.target.vx||0,vy:autopilot.target.vy||0,r:autopilot.target.radius||0.01};
 if(autopilot.point)return{x:autopilot.point.x,y:autopilot.point.y,vx:0,vy:0,r:0.5};
 return{x:player.x,y:player.y,vx:0,vy:0,r:0.5};
}
function apETA(){
 const t=apTargetPos();const d=Math.hypot(t.x-player.x,t.y-player.y);
 const vmax=Math.sqrt(2*player.thrust*d);
 return d/Math.max(1,vmax)+vmax/player.thrust;
}
export function autopilotAccel(dt){
 const tm=player.thrust*(1+0.15*player.upgrades.engine)*player.sub.engine;
 if(autopilot.mode==='orbit'){
  const b=autopilot.target;const dx=player.x-b.x,dy=player.y-b.y;const r=Math.hypot(dx,dy)||1;
  const vc=Math.sqrt(b.gm/r);
  const sign=(dx*player.vy-dy*player.vx)>=0?1:-1;
  const tvx=-dy/r*vc*sign+(b.vx||0),tvy=dx/r*vc*sign+(b.vy||0);
  let ax=(tvx-player.vx),ay=(tvy-player.vy);const m=Math.hypot(ax,ay);
  if(m<1e-5)return{ax:0,ay:0};
  const a=Math.min(tm,m*0.5);return{ax:ax/m*a,ay:ay/m*a};
 }
 const t=apTargetPos();
 let tx=t.x,ty=t.y;
 const d=Math.hypot(tx-player.x,ty-player.y);
 if(autopilot.target&&d>10){const tt=d/Math.sqrt(2*player.thrust*d+1);tx+=t.vx*tt;ty+=t.vy*tt;}
 const arriveR=autopilot.mode==='dock'?25:(t.r*3+2);
 const vmax=Math.sqrt(2*tm*Math.max(0,d-arriveR*0.5))*0.9;
 const ref=(autopilot.mode==='dock'&&autopilot.target)?autopilot.target:getRefFrame(player.x,player.y);
 const rvx=player.vx-(ref?ref.vx:0),rvy=player.vy-(ref?ref.vy:0);
 let dvx=(tx-player.x)/(d||1)*vmax-rvx,dvy=(ty-player.y)/(d||1)*vmax-rvy;
 if(autopilot.mode==='dock'&&d<arriveR){dvx=t.vx-player.vx;dvy=t.vy-player.vy;}
 const m=Math.hypot(dvx,dvy);
 if(m<0.02){
  if(autopilot.mode==='goto'&&d<arriveR){toast('Прибытие: '+(autopilot.target?autopilot.target.name:'точка'),'ok',3);cancelAutopilot();}
  if(autopilot.mode==='dock'&&d<arriveR){_refs.requestDock(autopilot.target);}
  return{ax:0,ay:0};
 }
 const a=Math.min(tm,m*0.8);
 const ax=dvx/m*a,ay=dvy/m*a;
 const want=Math.atan2(ax,-ay);player.angle+=clamp(angDiff(player.angle,want),-0.3,0.3);
 return{ax,ay};
}
export function apDock(st){autopilot.mode='dock';autopilot.target=st;autopilot.point=null;toast('Автопилот: стыковка с '+st.name,'ok',2);}
export function apOrbit(b){autopilot.mode='orbit';autopilot.target=b;autopilot.point=null;toast('Автопилот: орбита '+b.name,'ok',3);}
export function cancelAutopilot(reason){if(autopilot.mode){autopilot.mode=null;autopilot.target=null;autopilot.point=null;if(reason)toast('Автопилот отключён: '+reason,'warn',2);}}
