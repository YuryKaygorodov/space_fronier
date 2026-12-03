import { player, sys, game, ui, camera, ships, projectiles, pods, particles, logArr, missions, destroyedAst, astHp, setSys, setShips, setProjectiles, setPods, setParticles, setLogArr, setMissions, setBountyPending, activeAst, setActiveAst, spriteCache, STARTER_SHIP } from '../game/state.js';
import { clamp, TAU, AU } from '../core/utils.js';
import { Snd } from '../core/audio.js';
import { generateSystem, getNeighbors } from '../world/generation.js';
import { cancelAutopilot } from '../game/autopilot.js';
import { toast, log } from '../ui/toast.js';
import { dockPoint } from '../game/docking.js';
import { createReactor } from '../game/fitting/reactor.js';
import { getHull } from '../shipyard-core/hulls.js';
import { applyShipToReactor } from '../shipyard-core/stats.js';

let _refs = {};
export function setHyperjumpRefs(refs) { Object.assign(_refs, refs); }

export function startJump(id){
 if(game.state!=='FLIGHT'||player.dockState!=='NONE')return;
 const n=game.neighbors.find(x=>x.id===id);if(!n)return;
 const cost=Math.round(n.dist*4.5);
 if(player.fuel<cost){toast('Недостаточно топлива','warn',3);return;}
 player.fuel-=cost;
 game.hyperTarget=n;game.hyperT=5;game.state='HYPERSPACE';
 cancelAutopilot();
 log('КОРАБЛЬ','Гиперпрыжок: '+n.id.split('>').pop().toUpperCase()+' ('+n.dist.toFixed(1)+' св.лет)','#7fd4ff');
 toast('ЗАРЯДКА ГИПЕРПРИВОДА — 5 сек...','warn',5);Snd.alarm();
 _refs.saveGame(false);
}
export function updateHyperspace(dt){
 if(game.state!=='HYPERSPACE')return;
 game.hyperT-=dt;
 if(game.hyperT<=0){
  const n=game.hyperTarget;
  game.parentId=game.systemId;game.parentDist=n.dist;
  game.systemId=n.id;
  if(!game.visited.includes(game.systemId))game.visited.push(game.systemId);
  loadSystem();
  const a=Math.random()*TAU,r=sys.radius*0.7;
  player.x=Math.cos(a)*r;player.y=Math.sin(a)*r;player.vx=0;player.vy=0;
  game.state='FLIGHT';game.hyperTarget=null;
  toast('ПРИБЫТИЕ: '+sys.name.toUpperCase(),'ok',5);Snd.dock();
  log('КОРАБЛЬ','Прибытие в систему '+sys.name,'#7fd4ff');
  _refs.saveGame(false);
 }
}
export function newGame(){
 localStorage.removeItem('frontier2d_save');
 game.galaxySeed=(Math.random()*0xffffffff)|0;
 game.systemId='ORIGIN-'+((Math.random()*900+100)|0);
 game.parentId=null;game.parentDist=0;game.visited=[game.systemId];
 game.time=0;game.wanted=0;game.tsIdx=0;game.timeScale=1;
 loadSystem();
  Object.assign(player,{x:0,y:0,vx:0,vy:0,angle:0,angVel:0,hull:100,shield:100,fuel:100,credits:5000,
   cargo:{},missionCargo:[],cargoCap:20,missiles:4,upgrades:{engine:0,cargo:0,shield:0},
   sub:{engine:1,weapon:1,shieldgen:1},dead:false,dockState:'NONE',dockStation:null,energy:100});
  player.reactor=createReactor();
  player.ship={...STARTER_SHIP,fit:{...STARTER_SHIP.fit}};
  applyShipToReactor(player,getHull(player.ship.hullId));
 const st=sys.mainStation;player.dockState='DOCKED';player.dockStation=st;
 const dp=dockPoint(st);player.x=dp.x;player.y=dp.y;player.vx=st.vx;player.vy=st.vy;
 setShips([]);setProjectiles([]);setPods([]);setParticles([]);setMissions([]);setLogArr([]);
 destroyedAst.clear();astHp.clear();
 camera.x=player.x;camera.y=player.y;camera.scale=camera.minScale*1.02;
 log('КОРАБЛЬ','Новая галактика. Добро пожаловать, капитан!','#7fe08a');
 toast('Новая игра: система '+sys.name,'ok',4);
 _refs.saveGame(false);
}
export function loadSystem(){
 setSys(generateSystem(game.systemId,game.galaxySeed));
 game.neighbors=getNeighbors(game.systemId,game.galaxySeed,game.parentId,game.parentDist);
 setShips([]);setProjectiles([]);setPods([]);setParticles([]);setActiveAst([]);
 destroyedAst.clear();astHp.clear();spriteCache.clear();
 ui.target=null;ui.scanned.clear();
 _refs.computeZoomLimits();
}
