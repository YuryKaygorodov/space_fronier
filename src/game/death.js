import{player,sys,game,camera,missions,setMissions}from'./state.js';
import{dockPoint}from'./docking.js';
import{toast,log}from'../ui/toast.js';

export function updateDeath(dt){
 if(!player.dead)return;
 player.deadT-=dt;
 if(player.deadT<=0){
  player.dead=false;player.hull=100;player.shield=player.maxShield;player.fuel=Math.max(50,player.fuel);
  player.cargo={};player.missionCargo=[];
  setMissions(missions.filter(m=>m.type!=='delivery'));
  player.credits=Math.round(player.credits*0.85);
  game.wanted=0;
  const st=sys.mainStation;
  player.dockState='DOCKED';player.dockStation=st;
  const dp=dockPoint(st);player.x=dp.x;player.y=dp.y;player.vx=st.vx;player.vy=st.vy;player.invuln=5;
  camera.x=player.x;camera.y=player.y;
  toast('Страховая компания восстановила корабль. Груз потерян (−15% кредитов).','warn',6);
  log('КОРАБЛЬ','Новый корпус выдан страховой компанией.','#ffb454');
 }
}
