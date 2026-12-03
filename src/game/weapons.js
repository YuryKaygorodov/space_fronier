import{player,game,projectiles,ui,activeAst,ships}from'./state.js';
import{Snd}from'../core/audio.js';
import{hitAsteroid,spawnParticles,damageShip}from'./combat.js';
import{keys,forward}from'./physics.js';
import{toast,log}from'../ui/toast.js';
import{drawCap,pushHeat}from'./fitting/reactor.js';
import{getHull}from'../shipyard-core/hulls.js';
import{getModule}from'../shipyard-core/catalog.js';

let fireCd=0;

// Мировые координаты первого дула оружия в слоте (с учётом позиции слота,
// mountPoint/muzzlePoints и угла корабля). Корабль — носом вверх: нос local -y.
function muzzleWorld(slot,mod){
 const hull=getHull(player.ship.hullId);
 if(!hull||!mod||!mod.bbox)return null;
 const muz=(Array.isArray(mod.muzzlePoints)&&mod.muzzlePoints.length)?mod.muzzlePoints[0]:[0.5,0.1];
 const mp=Array.isArray(mod.mountPoint)?mod.mountPoint:[0.5,0.8];
 const slotXm=(slot.pos[0]-0.5)*hull.bbox.w;
 const slotYm=(slot.pos[1]-0.5)*hull.bbox.h;
 const offXm=(muz[0]-mp[0])*mod.bbox.w;
 const offYm=(muz[1]-mp[1])*mod.bbox.h;
 const lx=slotXm+offXm, ly=slotYm+offYm;
 const a=player.angle,cs=Math.cos(a),sn=Math.sin(a);
 const dx=(lx*cs-ly*sn)/1000;
 const dy=(lx*sn+ly*cs)/1000;
 return{x:player.x+dx,y:player.y+dy};
}

function eachWeaponSlot(fn){
 const hull=getHull(player.ship.hullId);
 if(!hull)return;
 for(const slot of hull.slots){
  if(slot.type!=='weapon')continue;
  const mid=player.ship.fit&&player.ship.fit[slot.id];
  if(!mid)continue;
  const mod=getModule(mid);
  if(!mod)continue;
  fn(slot,mod);
 }
}

// Отметить начало анимации выстрела на слоте (для покадрового рендера).
function recordFire(slotId){
 if(!player.weaponFireTime)player.weaponFireTime={};
 player.weaponFireTime[slotId]=game.time;
}

// Рейкаст луча вдоль dir от src: первая цель (корабль/астероид) в пределах range.
function raycastBeam(src,dir,range){
 let best=null;
 const consider=(x,y,r,kind,ref)=>{
  const dpx=x-src.x,dpy=y-src.y;
  const proj=dpx*dir.x+dpy*dir.y;
  if(proj<0||proj>range)return;
  const perp=Math.hypot(dpx-proj*dir.x,dpy-proj*dir.y);
  if(perp<=r+0.03&&(!best||proj<best.proj))best={proj,point:{x:src.x+dir.x*proj,y:src.y+dir.y*proj},target:{kind,ref}};
 };
 for(const s of ships){if(s.dead||s===player)continue;consider(s.x,s.y,s.radius||0.01,'ship',s);}
 for(const a of activeAst){if(a.dead)continue;consider(a.x,a.y,a.size||0.05,'asteroid',a);}
 return best;
}

// Эмит спецэффекта в окне [effectStartFrame..effectEndFrame]:
// hitscan-урон по первой цели + визуал луча на время окна.
function emitBeam(slot,mod,f){
 const src=muzzleWorld(slot,mod);if(!src)return;
 const range=mod.range||800;
 const dmg=(mod.effects&&mod.effects.dmg)||10;
 const fps=Math.max(1,mod.fps||30);
 const sF = mod.effectStartFrame ?? 0;
 const eF = mod.effectEndFrame != null ? mod.effectEndFrame : Math.max(0, (mod.frameCount || 1) - 1);
 const dur=Math.max(1/fps,(eF-sF+1)/fps);
 const hit=raycastBeam(src,f,range);
 if(hit&&hit.target){
  const t=hit.target;
  if(t.kind==='ship')damageShip(t.ref,dmg,'player','боевой луч');
  else if(t.kind==='asteroid')hitAsteroid(t.ref,dmg*0.5);
 }
 const hp=hit?hit.point:{x:src.x+f.x*range,y:src.y+f.y*range};
 if(!player.beamSlots)player.beamSlots={};
 player.beamSlots[slot.id]={sx:src.x,sy:src.y,hx:hp.x,hy:hp.y,start:game.time,dur,core:mod.beamCore||'#ffffff',glow:mod.beamColor||'#ff8a18',power:1.0};
 spawnParticles(hp.x,hp.y,4,mod.beamColor||'#ff8a18',0.3,0.02,0.4);
}

function beamAnimating(slot,mod){
 const ft=player.weaponFireTime&&player.weaponFireTime[slot.id];
 if(ft==null)return false;
 const fps=Math.max(1,mod.fps||30), N=Math.max(1,mod.frameCount||1);
 return (game.time-ft)<(N/fps);
}

function startBeamCharge(slot,mod){
 if(!player.weaponFireTime)player.weaponFireTime={};
 player.weaponFireTime[slot.id]=game.time;
 if(player.weaponFxApplied)delete player.weaponFxApplied[slot.id];
}

// Продвинуть анимацию зарядных (beam) орудий и эмитить эффект при достижении effectStartFrame.
function updateBeamWeapons(f){
 eachWeaponSlot((slot,mod)=>{
  if(!mod.beam)return;
  const ft=player.weaponFireTime&&player.weaponFireTime[slot.id];
  if(ft==null)return;
  const fps=Math.max(1,mod.fps||30), N=Math.max(1,mod.frameCount||1);
  const total=N/fps;
  const elapsed=game.time-ft;
  if(elapsed>=total){
   delete player.weaponFireTime[slot.id];
   if(player.weaponFxApplied)delete player.weaponFxApplied[slot.id];
   return;
  }
  const curFrame=Math.floor(elapsed*fps);
  const applied=player.weaponFxApplied&&player.weaponFxApplied[slot.id];
  const sF=mod.effectStartFrame??0;
  if(!applied&&curFrame>=sF){
   emitBeam(slot,mod,f);
   if(!player.weaponFxApplied)player.weaponFxApplied={};
   player.weaponFxApplied[slot.id]=true;
  }
 });
}

export function playerCombat(dt){
 fireCd-=dt;player.scanCd-=dt;
 if(player.dead||player.dockState==='DOCKED'||player.dockState==='DOCKING')return;
 const f=forward(player.angle);

 // зарядные/beam орудия: крутят анимацию всегда, эмит в окне эффекта
 updateBeamWeapons(f);

 // быстрое оружие (общий fireCd): снаряды из дул
 if(keys.KeyJ&&player.armed&&fireCd<=0&&drawCap(player.reactor,3.5)){
  fireCd=0.28*(player.sub.weapon<1?1.8:1)*(player.power==='weapons'?0.8:1);
  pushHeat(player.reactor,2);
  let fired=false;
  eachWeaponSlot((slot,mod)=>{
   if(mod.cat==='missilelauncher'||mod.cat==='mininglaser'||mod.beam)return;
   const mw=muzzleWorld(slot,mod);if(!mw)return;
   const dmg=(mod.effects&&mod.effects.dmg)||7;
   const kind=mod.cat==='cannon'?'bolt':'laser';
   projectiles.push({x:mw.x,y:mw.y,vx:f.x*12+player.vx,vy:f.y*12+player.vy,life:12,dmg,owner:'player',kind,angle:player.angle});
   recordFire(slot.id);
   fired=true;
  });
  if(!fired){
   projectiles.push({x:player.x+f.x*0.02,y:player.y+f.y*0.02,vx:f.x*12+player.vx,vy:f.y*12+player.vy,life:12,dmg:7,owner:'player',kind:'laser',angle:player.angle});
  }
  Snd.laser();if(game.settings.shake)game.shake=Math.min(3,game.shake+0.6);
 }

 // зарядные/beam орудия: старт прохода (один на выстрел, пока не доиграет — не повторяется)
 if(keys.KeyJ&&player.armed){
  eachWeaponSlot((slot,mod)=>{
   if(!mod.beam)return;
   if(beamAnimating(slot,mod))return;
   if(!drawCap(player.reactor,6))return;
   pushHeat(player.reactor,3);
   startBeamCharge(slot,mod);
  });
 }

 // горный лазер
 if(player.mining&&player.reactor.capCur>1){
  let best=null,bd=3;
  for(const a of activeAst){
   if(a.dead)continue;
   const d=Math.hypot(a.x-player.x,a.y-player.y);
   if(d<bd){const dot=(f.x*(a.x-player.x)+f.y*(a.y-player.y))/d;if(dot>0.94){bd=d;best=a;}}
  }
  if(best){
   player.reactor.capCur=Math.max(0,player.reactor.capCur-6*dt);player.miningBeam={x:best.x,y:best.y};
   pushHeat(player.reactor,1.5*dt);
   hitAsteroid(best,25*dt);
   if(Math.random()<0.3)spawnParticles(best.x,best.y,1,'#ffd75e',0.2,0.015,0.3);
  }else player.miningBeam=null;
 }else player.miningBeam=null;
}

export function fireMissile(){
 if(player.dead||player.dockState==='DOCKED')return;
 if(player.missiles<=0){toast('Ракеты закончились','warn',2);return;}
 if(!ui.target||ui.target.kind!=='ship'){toast('Нужна цель-корабль','warn',2);return;}
 if(player.reactor.capCur<5){toast('Недостаточно энергии','warn',2);return;}
 player.missiles--;drawCap(player.reactor,5);
 const f=forward(player.angle);
 let ox=player.x,oy=player.y,rackSlot=null;
 eachWeaponSlot((slot,mod)=>{
  if(mod.cat!=='missilelauncher')return;
  const mw=muzzleWorld(slot,mod);if(mw){ox=mw.x;oy=mw.y;rackSlot=slot.id;}
 });
 projectiles.push({x:ox,y:oy,vx:f.x*2+player.vx,vy:f.y*2+player.vy,life:50,dmg:38,owner:'player',kind:'missile',target:ui.target,angle:player.angle});
 if(rackSlot)recordFire(rackSlot);
 Snd.missile();
 log('БОЙ','Ракета выпущена по '+ui.target.name,'#ffb454');
}
