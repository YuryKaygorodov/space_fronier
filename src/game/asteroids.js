import{sys,activeAst,setActiveAst,player,destroyedAst,astHp,game}from'./state.js';
import{TAU}from'../core/utils.js';
import{dist2}from'./physics.js';

export function updateAsteroids(){
 setActiveAst([]);
 const pr=Math.hypot(player.x,player.y);
 const pa=Math.atan2(player.y,player.x);
 for(const b of sys.belts){
  if(Math.abs(pr-b.r0)>b.spread+3000)continue;
  for(let i=0;i<b.asteroids.length;i++){
   const a=b.asteroids[i];
   const ang=a.a+a.wm*game.time;
   let ad=Math.abs(ang-pa);ad=Math.min(ad,TAU-ad);
   if(ad>0.06&&Math.hypot(a.r-pr)>2500)continue;
   const key=b.id+':'+i;
   if(destroyedAst.has(key))continue;
   const x=Math.cos(ang)*a.r,y=Math.sin(ang)*a.r;
   if(dist2(x,y,player.x,player.y)>2500*2500)continue;
   const hp=astHp.get(key);
   activeAst.push({kind:'asteroid',id:key,x,y,vx:-Math.sin(ang)*a.r*b.w,vy:Math.cos(ang)*a.r*b.w,
    size:a.size,radius:a.size,comp:a.comp,rot:a.a+a.rotSpd*game.time,seedPt:a.seedPt,
    hp:hp===undefined?a.size*500:hp,name:'Астероид'});
   if(activeAst.length>140)return;
  }
 }
}
