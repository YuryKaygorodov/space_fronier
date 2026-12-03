import{player,sys,ships,game,projectiles,bountyPending,setBountyPending}from'./state.js';
import{clamp,TAU,angDiff}from'../core/utils.js';
import{mulberry32,hash2}from'../core/rng.js';
import{GOODS,GOODB}from'../data/goods.js';
import{PIRATE_NAMES}from'../data/factions.js';
import{Snd}from'../core/audio.js';
import{gravityAt,forward}from'./physics.js';
import{destroyShip}from'./combat.js';
import{toast,log}from'../ui/toast.js';

const SYL1=['Тау','Ке','Аль','Бе','Га','Дель','Эп','Зе','Эта','Йо','Лям','Мю','Ню','Кси','Оми','Пи','Ро','Сиг','Уп','Фи','Хи','Пси','Оме','Ве','Гама','Эр'];
const SYL2=['ри','ла','но','ва','се','та','ка','ди','он','ум','ия','ея','ос','ус','ей','ур'];
function genName(r){return SYL1[(r()*SYL1.length)|0]+SYL2[(r()*SYL2.length)|0]+(r()<0.4?SYL2[(r()*SYL2.length)|0]:'');}
let shipSeq=0;
export function spawnShip(type,x,y,opts={}){
 const r=mulberry32(hash2(shipSeq++,Date.now()&0xffff,sys.seed));
 const s={kind:'ship',id:'npc'+(shipSeq++),type,x,y,vx:opts.vx||0,vy:opts.vy||0,
  angle:r()*TAU,angVel:0,radius:0.012,dead:false,thrVis:0,shieldFlash:0,shieldHitT:0,
  hull:type==='police'?130:type==='trader'?80:70+((r()*40)|0),
  shield:type==='police'?80:40,maxShield:type==='police'?80:40,
  thrust:type==='police'?0.55:0.4,maxSpeed:type==='police'?14:9,maxTurn:1.3,
  fireCd:0,aiT:0,state:'idle',route:null,target:null,fleeT:0,scanT:r()*60,
  faction:type==='police'?sys.govName:type==='pirate'?'Вне закона':'Независимый',
  hostile:false,name:'',cargoManifest:'',bountyId:null};
 if(type==='trader'){s.name='Торговец «'+genName(r)+'»';const g=GOODS[(r()*8)|0];s.cargoManifest=GOODB[g.id].n+' ×'+(2+((r()*10)|0))+'т';}
 if(type==='police'){s.name='Патруль '+sys.govName;s.cargoManifest='—';}
 if(type==='pirate'){
  s.name='Пират «'+PIRATE_NAMES[(r()*PIRATE_NAMES.length)|0]+'»';
  const g=GOODS[(r()*GOODS.length)|0];s.cargoManifest=GOODB[g.id].n+' ×'+(1+((r()*6)|0))+'т';
  if(bountyPending){s.bountyId=bountyPending.id;s.name=bountyPending.targetName;setBountyPending(null);}
 }
 ships.push(s);return s;
}
export function updateShipPhysics(s,dt){
 const g=gravityAt(s.x,s.y);
 s.vx+=g.ax*dt;s.vy+=g.ay*dt;
 updateShipAI(s,dt);
 s.x+=s.vx*dt;s.y+=s.vy*dt;
 s.fireCd-=dt;s.shieldFlash=Math.max(0,s.shieldFlash-dt*2);s.shieldHitT-=dt;
 if(s.shieldHitT<=0&&s.shield<s.maxShield)s.shield=Math.min(s.maxShield,s.shield+3*dt);
 if(Math.hypot(s.x,s.y)<sys.star.radius){destroyShip(s,null);return;}
 for(const p of sys.planets)if(Math.hypot(p.x-s.x,p.y-s.y)<p.radius+s.radius){destroyShip(s,null);return;}
 const dp=Math.hypot(s.x-player.x,s.y-player.y);
 if(dp>150000&&s.state!=='flee'&&s.target!==player) s.dead=true;
}
export function steerShip(s,tx,ty,dt){
 const dx=tx-s.x,dy=ty-s.y,d=Math.hypot(dx,dy)||1e-9;
 const vDes=Math.min(s.maxSpeed,Math.sqrt(2*s.thrust*d*0.8));
 let dvx=dx/d*vDes-s.vx,dvy=dy/d*vDes-s.vy;
 const m=Math.hypot(dvx,dvy);
 if(m>0.05){const a=Math.min(s.thrust,m*0.9);
  s.vx+=dvx/m*a*dt;s.vy+=dvy/m*a*dt;s.thrVis=clamp(a/s.thrust,0.3,1);
  const want=Math.atan2(dvx,-dvy);
  s.angle+=clamp(angDiff(s.angle,want),-s.maxTurn*dt,s.maxTurn*dt);
 }else s.thrVis*=0.9;
}
function updateShipAI(s,dt){
 s.aiT-=dt;
 const dp=Math.hypot(s.x-player.x,s.y-player.y);
 if(s.type==='trader'){
  if(!s.route){
   const a=sys.stations[(Math.random()*sys.stations.length)|0];
   let b=sys.stations[(Math.random()*sys.stations.length)|0];
   if(b===a)b=sys.stations[(sys.stations.indexOf(a)+1)%sys.stations.length];
   s.route={from:a,to:b};
  }
  const t=s.route.to;
  if(s.state==='flee'){steerShip(s,s.x+(s.x-player.x),s.y+(s.y-player.y),dt);if(dp>8000)s.state='idle';}
  else steerShip(s,t.x,t.y,dt);
  const d=Math.hypot(t.x-s.x,t.y-s.y);
  if(d<50){
   const g=GOODS[(Math.random()*8)|0];
   t.market[g.id].mod=clamp(t.market[g.id].mod*(0.97+Math.random()*0.06),0.45,2.1);
   let b=sys.stations[(Math.random()*sys.stations.length)|0];if(b===t)b=sys.stations[(sys.stations.indexOf(t)+1)%sys.stations.length];
   s.route={from:t,to:b};
  }
 }else if(s.type==='police'){
  s.hostile=game.wanted>=20;
  if(s.hostile&&!player.dead&&player.dockState!=='DOCKED'){combatAI(s,player,dt);return;}
  if(!s.patrol){s.patrol={st:sys.stations[(Math.random()*sys.stations.length)|0],a:Math.random()*TAU,r:300+Math.random()*700};}
  s.patrol.a+=dt*0.02;
  const px=s.patrol.st.x+Math.cos(s.patrol.a)*s.patrol.r,py=s.patrol.st.y+Math.sin(s.patrol.a)*s.patrol.r;
  steerShip(s,px,py,dt);
  s.scanT-=dt;
  if(dp<120&&s.scanT<=0&&player.dockState==='NONE'&&!player.dead){
   s.scanT=150;
   log('ПОЛИЦИЯ','Сканирование вашего судна...','#ffd54f');
   setTimeout(()=>{
    const ill=Object.keys(player.cargo).filter(g=>!GOODB[g.id].legal(sys)&&player.cargo[g]>0);
    if(ill.length&&game.wanted<20){
     game.wanted+=ill.length*15;game.crimeT=game.time;
     log('ПОЛИЦИЯ','Обнаружена контрабанда: '+ill.map(g=>GOODB[g.id].n).join(', ')+'! Вы в розыске.','#ff5f5f');
     toast('⚠ Полиция обнаружила контрабанду! Розыск +'+(ill.length*15),'bad',5);Snd.alarm();
    }else if(game.wanted<20)log('ПОЛИЦИЯ','Сканирование завершено. Нарушений нет.','#ffd54f');
   },2500);
  }
 }else if(s.type==='pirate'){
  if(s.hull<30){s.state='flee';s.hostile=false;}
  if(s.state==='flee'){steerShip(s,s.x*1.02,s.y*1.02,dt);return;}
  if(!s.target||s.target.dead||s.target.hull<=0){
   s.aiT-=dt*3;
   if(s.aiT<=0){
    s.aiT=4;
    const cands=[...ships.filter(x=>x.type==='trader'&&!x.dead&&Math.hypot(x.x-s.x,x.y-s.y)<4000)];
    if(dp<3500&&!player.dead&&player.dockState==='NONE')cands.push(player);
    s.target=cands.length?cands[(Math.random()*cands.length)|0]:null;
    if(s.target===player)s.hostile=true;
   }
   steerShip(s,s.x+Math.cos(s.angle)*10,s.y+Math.sin(s.angle)*10,dt);
   return;
  }
  combatAI(s,s.target,dt);
 }
}
export function combatAI(s,tgt,dt){
 const d=Math.hypot(tgt.x-s.x,tgt.y-s.y);
 const lt=leadTarget(s.x,s.y,tgt.x,tgt.y,tgt.vx,tgt.vy,12);
 const aim=lt||{x:tgt.x,y:tgt.y};
 let tx,ty;
 if(d>90){tx=aim.x;ty=aim.y;}
 else if(d<40){tx=s.x+(s.x-tgt.x);ty=s.y+(s.y-tgt.y);}
 else{const perp=Math.atan2(tgt.y-s.y,tgt.x-s.x)+Math.PI/2;tx=tgt.x+Math.cos(perp)*60;ty=tgt.y+Math.sin(perp)*60;}
 steerShip(s,tx,ty,dt);
 for(const pr of projectiles){
  if(pr.owner===s.id)continue;
  const pd=Math.hypot(pr.x-s.x,pr.y-s.y);
  if(pd<8){const closing=(s.x-pr.x)*pr.vx+(s.y-pr.y)*pr.vy;
   if(closing>0){s.vx+=-pr.vy/Math.hypot(pr.vx,pr.vy)*s.thrust*dt*2;s.vy+=pr.vx/Math.hypot(pr.vx,pr.vy)*s.thrust*dt*2;break;}}
 }
 const want=Math.atan2(aim.x-s.x,-(aim.y-s.y));
 s.angle+=clamp(angDiff(s.angle,want),-s.maxTurn*dt,s.maxTurn*dt);
 if(d<130&&Math.abs(angDiff(s.angle,want))<0.14&&s.fireCd<=0){
  s.fireCd=0.8+Math.random()*0.6;
  const f=forward(s.angle);
  projectiles.push({x:s.x+f.y*0.02,y:s.y-f.x*0.02,vx:f.x*12+s.vx,vy:f.y*12+s.vy,life:11,dmg:7,owner:s.id,kind:'laser',angle:s.angle});
  if(d<3000)Snd.laser();
 }
}
export function leadTarget(sx,sy,tx,ty,tvx,tvy,ps){
 const dx=tx-sx,dy=ty-sy;
 const a=tvx*tvx+tvy*tvy-ps*ps,b=2*(tvx*dx+tvy*dy),c=dx*dx+dy*dy;
 if(Math.abs(a)<1e-9){if(Math.abs(b)<1e-9)return null;const t=-c/b;return t>0?{x:tx+tvx*t,y:ty+tvy*t,t}:null;}
 const disc=b*b-4*a*c;if(disc<0)return null;
 const sq=Math.sqrt(disc);let t=Infinity;
 const t1=(-b+sq)/(2*a),t2=(-b-sq)/(2*a);
 if(t1>0)t=t1;if(t2>0&&t2<t)t=t2;
 if(!isFinite(t))return null;
 return{x:tx+tvx*t,y:ty+tvy*t,t};
}
