import{player,sys,ui}from'./state.js';
import{fmtDist,fmtSpeed}from'../core/utils.js';
import{Snd}from'../core/audio.js';
import{checkDeliveryMissions}from'../world/missions.js';
import{toast,log}from'../ui/toast.js';

let _refs={};
export function setDockingRefs(refs){_refs=refs;}

export function dockPoint(st){const a=st.rot;const r=st.radius*1.7;return{x:st.x+Math.cos(a)*r,y:st.y+Math.sin(a)*r};}
export function requestDock(st){
 if(player.dockState!=='NONE'&&player.dockState!=='FLIGHT')return;
 st=st||(ui.target&&ui.target.kind==='station'?ui.target:null);
 if(!st){
  let bd=40;for(const s of sys.stations){const d=Math.hypot(s.x-player.x,s.y-player.y);if(d<bd){bd=d;st=s;}}
 }
 if(!st){toast('Нет станции в радиусе 40 км','warn',3);return;}
 const d=Math.hypot(st.x-player.x,st.y-player.y);
 const rv=Math.hypot(st.vx-player.vx,st.vy-player.vy);
 if(d>40||rv>0.5){toast('Стыковка невозможна: '+(d>40?'дистанция '+fmtDist(d):'скорость '+fmtSpeed(rv)),'warn',3);return;}
 player.dockState='REQUESTED';player.dockT=3;player.dockStation=st;
 log('СТАНЦИЯ','Запрос стыковки: '+st.name,'#ce93d8');
}
export function updateDocking(dt){
 if(player.dockState==='REQUESTED'){
  player.dockT-=dt;
  const st=player.dockStation;const d=Math.hypot(st.x-player.x,st.y-player.y);
  if(d>60){player.dockState='NONE';toast('Стыковка отменена: цель ушла','warn',3);return;}
  if(player.dockT<=0){player.dockState='CLEARED';player.dockT=1;log('СТАНЦИЯ','Разрешение на стыковку получено','#7fe08a');Snd.dock();}
 }else if(player.dockState==='CLEARED'){
  player.dockT-=dt;if(player.dockT<=0){player.dockState='DOCKING';player.dockT=4;}
  }else if(player.dockState==='DOCKING'){
   player.dockT-=dt;
   if(player.dockT<=0){
    player.dockState='DOCKED';player.invuln=2;
    log('СТАНЦИЯ','Стыковка завершена: '+player.dockStation.name,'#7fe08a');
    toast('ЗАСТЫКОВАН: '+player.dockStation.name,'ok',4);Snd.dock();
    onDocked();
   }
  }else if(player.dockState==='UNDOCKING'){
   player.dockT-=dt;
   if(player.dockT<=0){
    const st=player.dockStation;
    if(st){const dx=player.x-st.x,dy=player.y-st.y,d=Math.hypot(dx,dy)||1;
     player.vx=st.vx+dx/d*0.08;player.vy=st.vy+dy/d*0.08;}
    player.dockState='NONE';player.dockStation=null;player.invuln=3;
    toast('Отстыковка завершена','ok',2);_refs.renderDrawer();
   }
  }
}
export function onDocked(){
 _refs.cancelAutopilot();
 checkDeliveryMissions(player.dockStation,log,toast);
 _refs.saveGame(false);
 if(!_refs.isTradeOpen || !_refs.isTradeOpen())_refs.openTab('trade');else _refs.renderDrawer();
}
export function undock(){
 if(player.dockState!=='DOCKED')return;
 const st=player.dockStation;
 player.dockState='UNDOCKING';player.dockT=2;
 log('СТАНЦИЯ','Отстыковка от '+st.name,'#ce93d8');
}
