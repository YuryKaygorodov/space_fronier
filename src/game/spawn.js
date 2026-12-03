import{sys,ships,game,player}from'./state.js';
import{TAU}from'../core/utils.js';
import{spawnShip}from'./npc.js';

let spawnT=0;
export function updateSpawning(dt){
 spawnT-=dt;if(spawnT>0)return;spawnT=4;
 const maxShips=5+Math.round(sys.security*3);
 if(ships.length>=maxShips)return;
 let type;const roll=Math.random();
 if(game.wanted>=20&&roll<0.5)type='police';
 else if(roll<0.5)type='trader';
 else if(roll<0.5+0.35*(1-sys.security))type='pirate';
 else if(sys.security>0.4)type='police';
 else type='trader';
 // точка спавна: у станции или у пояса, подальше от игрока
 let x,y,vx=0,vy=0;
 for(let tries=0;tries<8;tries++){
  if(Math.random()<0.6){
   const st=sys.stations[(Math.random()*sys.stations.length)|0];
   const a=Math.random()*TAU,r=1000+Math.random()*4000;
   x=st.x+Math.cos(a)*r;y=st.y+Math.sin(a)*r;
  }else{
   const b=sys.belts.length?sys.belts[(Math.random()*sys.belts.length)|0]:null;
   if(!b){x=(Math.random()-0.5)*2e6;y=(Math.random()-0.5)*2e6;}
   else{const a=Math.random()*TAU,r=b.r0+(Math.random()-0.5)*b.spread*2;x=Math.cos(a)*r;y=Math.sin(a)*r;
    const w=Math.sqrt(sys.star.gm/(r*r*r));vx=-Math.sin(a)*r*w;vy=Math.cos(a)*r*w;}
  }
  if(Math.hypot(x-player.x,y-player.y)>4000)break;
 }
 spawnShip(type,x,y,{vx,vy});
}
