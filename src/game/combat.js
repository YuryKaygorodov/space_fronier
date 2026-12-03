import{game,player,ships,setShips,pods,particles,missions,setMissions,destroyedAst,astHp}from'./state.js';
import{TAU}from'../core/utils.js';
import{Snd}from'../core/audio.js';
import{GOODS}from'../data/goods.js';
import{toast,log}from'../ui/toast.js';

function astCompName(c){return{iron:'Железо',silicate:'Силикаты',carbon:'Углерод',gold:'Драгметаллы',ice:'Лёд'}[c]||c;}

export function damageShip(s,dmg,owner,cause){
 if(s.invuln>0||s.dead)return;
 if(s.shield>0){
  s.shield-=dmg;s.shieldFlash=1;s.shieldHitT=4;
  if(s.shield<0){s.hull+=s.shield;s.shield=0;}
 }else{
  s.hull-=dmg;
  if(s.isPlayer&&Math.random()<0.12&&dmg>4){
   const k=['engine','weapon','shieldgen'][(Math.random()*3)|0];
   s.sub[k]=Math.max(0.2,s.sub[k]-0.25);
   log('КОРАБЛЬ','Повреждена подсистема: '+{engine:'двигатели',weapon:'оружие',shieldgen:'щитогенератор'}[k]+'!','#ff5f5f');
   toast('⚠ Повреждение: '+{engine:'двигатели',weapon:'оружие',shieldgen:'щитогенератор'}[k],'bad',3);
  }
  spawnParticles(s.x,s.y,5,'#ffb454',0.4,0.03,0.6);
 }
 if(s.isPlayer){game.hurtFlash=Math.min(1,game.hurtFlash+dmg/40);if(game.settings.shake)game.shake=Math.min(12,game.shake+dmg/6);}
 else if(owner==='player'){
  if(s.type!=='pirate'&&game.wanted<99){
   game.wanted+=dmg>15?12:4;game.crimeT=game.time;
   if(game.wanted>=20&&game.wanted-dmg<20)toast('⚠ Вы атаковали мирное судно! Полиция в погоню!','bad',5);
  }
  s.hostile=true;if(s.type==='trader')s.state='flee';
 }
 if(s.hull<=0)destroyShip(s,owner,cause);
}
export function destroyShip(s,owner,cause){
 if(s.dead)return;s.dead=true;s.hull=0;
 spawnExplosion(s.x,s.y,s.isPlayer?3:1.5);
 Snd.explosion(s.isPlayer?2:1);
 if(game.settings.shake&&!s.isPlayer&&Math.hypot(s.x-player.x,s.y-player.y)<200)game.shake=Math.min(14,game.shake+6);
 // дроп
 if(!s.isPlayer&&Math.random()<0.7){
  const g=GOODS[(Math.random()*GOODS.length)|0];
  pods.push({kind:'pod',id:'pod'+Math.random(),x:s.x,y:s.y,vx:s.vx*0.5,vy:s.vy*0.5,good:g.id,qty:1+((Math.random()*4)|0),life:600,radius:0.008,name:'Контейнер'});
 }
 if(s.isPlayer){
  player.dead=true;player.deadT=4;
  log('КОРАБЛЬ','Корабль уничтожен'+(cause?' ('+cause+')':'')+'. Страховка покроет новый корпус.','#ff5f5f');
 }else{
  setShips(ships.filter(x=>x!==s));
  if(owner==='player'){
   log('БОЙ','Уничтожен: '+s.name,'#ffb454');
   toast('Уничтожен: '+s.name,'ok',3);
   if(s.type==='pirate'){
    const bounty=missions.find(m=>m.type==='bounty'&&m.targetName===s.name&&m.status==='active');
    if(bounty){
     bounty.status='done';player.credits+=bounty.reward;
     toast('МИССИЯ ВЫПОЛНЕНА: +'+bounty.reward+' кр','ok',5);Snd.dock();
     log('МИССИЯ','Цель «'+s.name+'» уничтожена. Награда '+bounty.reward+' кр.','#7fe08a');
     setMissions(missions.filter(m=>m!==bounty));
    }
   }
   if(s.type==='trader')game.wanted=Math.min(99,game.wanted+25);
  }
 }
}
export function spawnExplosion(x,y,big){
 spawnParticles(x,y,(30*big)|0,'#ffb454',1.2,0.15,1.2);
 spawnParticles(x,y,(20*big)|0,'#ff5f3f',0.9,0.1,1);
 spawnParticles(x,y,(15*big)|0,'#888',0.5,0.06,2);
 particles.push({x,y,vx:0,vy:0,life:0.5,maxLife:0.5,size:0.3*big,color:'#fff',ring:true});
}
export function spawnParticles(x,y,n,color,spd,size,life){
 for(let i=0;i<n;i++){
  const a=Math.random()*TAU,v=Math.random()*spd;
  particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:life*(0.5+Math.random()*0.5),maxLife:life,size:size*(0.5+Math.random()),color,ring:false});
 }
 if(particles.length>1500)particles.splice(0,particles.length-1500);
}
export function hitAsteroid(a,dmg){
 a.hp-=dmg;astHp.set(a.id,a.hp);
 if(a.hp<=0){
  a.dead=true;destroyedAst.add(a.id);
  spawnExplosion(a.x,a.y,Math.min(1.5,a.size*8));
  Snd.explosion(0.4);
  const goodMap={iron:'metals',silicate:'minerals',carbon:'minerals',gold:'luxuries',ice:'hydrogen'};
  const n=2+((Math.random()*3)|0);
  for(let i=0;i<n;i++)pods.push({kind:'pod',id:'pod'+Math.random(),x:a.x+(Math.random()-0.5)*0.1,y:a.y+(Math.random()-0.5)*0.1,
   vx:(Math.random()-0.5)*0.1,vy:(Math.random()-0.5)*0.1,good:goodMap[a.comp],qty:1+((Math.random()*2)|0),life:400,radius:0.006,name:'Контейнер'});
  log('ДОБЫЧА','Астероид разрушен: выпало '+n+' контейнеров '+astCompName(a.comp),'#8d6e63');
 }
}
