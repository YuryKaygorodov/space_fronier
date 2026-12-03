import { player, sys, game, logArr, missions, camera, setLogArr, setMissions, STARTER_SHIP } from '../game/state.js';
import { clamp } from '../core/utils.js';
import { GOODS } from '../data/goods.js';
import { toast } from '../ui/toast.js';
import { dockPoint } from '../game/docking.js';
import { getHull } from '../shipyard-core/hulls.js';
import { applyShipToReactor } from '../shipyard-core/stats.js';

let _refs = {};
export function setSaveRefs(refs) { Object.assign(_refs, refs); }

export function saveGame(manual){
 try{
  const mods={};for(const s of sys.stations){mods[s.id]={};for(const g of GOODS)mods[s.id][g.id]=s.market[g].mod;}
  const data={v:1,galaxySeed:game.galaxySeed,systemId:game.systemId,parentId:game.parentId,parentDist:game.parentDist,
   visited:game.visited,time:game.time,tsIdx:game.tsIdx,wanted:game.wanted,
    player:{x:player.x,y:player.y,vx:player.vx,vy:player.vy,angle:player.angle,fuel:player.fuel,credits:player.credits,
     cargo:player.cargo,missionCargo:player.missionCargo,cargoCap:player.cargoCap,missiles:player.missiles,
     hull:player.hull,shield:player.shield,upgrades:player.upgrades,sub:player.sub,reactor:player.reactor,ship:player.ship,docked:player.dockState==='DOCKED'?player.dockStation.id:null},
   missions,mods,settings:game.settings,log:logArr.slice(-40)};
  localStorage.setItem('frontier2d_save',JSON.stringify(data));
  if(manual)toast('Игра сохранена','ok',2);
 }catch(e){}
}
export function loadGame(){
 try{
  const raw=localStorage.getItem('frontier2d_save');if(!raw)return false;
  const d=JSON.parse(raw);
  game.galaxySeed=d.galaxySeed;game.systemId=d.systemId;game.parentId=d.parentId;game.parentDist=d.parentDist||0;
  game.visited=d.visited||[];game.time=d.time||0;game.tsIdx=d.tsIdx||0;game.timeScale=game.TS[game.tsIdx];
  game.wanted=d.wanted||0;if(d.settings)Object.assign(game.settings,d.settings);
  _refs.loadSystem();
  const p=d.player;
   Object.assign(player,{x:p.x,y:p.y,vx:p.vx,vy:p.vy,angle:p.angle,fuel:p.fuel,credits:p.credits,
    cargo:p.cargo||{},missionCargo:p.missionCargo||[],cargoCap:p.cargoCap,missiles:p.missiles,
    hull:p.hull,shield:p.shield,upgrades:p.upgrades||{engine:0,cargo:0,shield:0},sub:p.sub||{engine:1,weapon:1,shieldgen:1}});
   if(p.reactor)Object.assign(player.reactor,p.reactor);
   if(p.ship)player.ship=p.ship;
   else if(p.shipLayout){player.ship={...STARTER_SHIP,fit:{...STARTER_SHIP.fit}};}
   applyShipToReactor(player,getHull(player.ship.hullId));
  if(p.docked){const st=sys.stations.find(s=>s.id===p.docked);
   if(st){player.dockState='DOCKED';player.dockStation=st;const dp=dockPoint(st);player.x=dp.x;player.y=dp.y;}}
  else player.dockState='NONE';
  setMissions(d.missions||[]);setLogArr(d.log||[]);
  if(d.mods)for(const s of sys.stations)if(d.mods[s.id])for(const g of GOODS)if(d.mods[s.id][g.id])s.market[g.id].mod=d.mods[s.id][g.id];
  camera.x=player.x;camera.y=player.y;
  return true;
 }catch(e){return false;}
}
