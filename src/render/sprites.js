import { cacheGet, cacheSet } from '../game/state.js';
import { TAU, clamp } from '../core/utils.js';
import { mulberry32 } from '../core/rng.js';
import { makeNoise2D } from '../core/noise.js';

export function planetSprite(p,size){
 const key='p:'+p.id+':'+size;
 const c=cacheGet(key);if(c)return c;
 const cv=document.createElement('canvas');cv.width=cv.height=size;
 const g=cv.getContext('2d');
 const R=size/2-1,cx=size/2;
 const img=g.createImageData(size,size);const d=img.data;
 const noise=makeNoise2D((p.seedOff*1000)|0);
 const pal=p.palette[0];
 const gas=p.type==='gas_warm'||p.type==='gas_cold';
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(x-cx)/R,dy=(y-cx)/R;const r2=dx*dx+dy*dy;
  if(r2>1)continue;
  const i=(y*size+x)*4;let col;
  if(gas){
   const band=Math.sin(dy*9+p.seedOff)+noise(dx*1.5,dy*4)*1.2;
   const idx=clamp(Math.floor((band+2)/4*pal.length),0,pal.length-1);
   col=pal[idx];
   const spot=noise(dx*3+7,dy*3);
   if(spot>0.72&&Math.abs(dy)<0.5)col=p.palette[1][0];
  }else{
   const n=noise(dx*2.2+p.seedOff,dy*2.2)*0.65+noise(dx*5,dy*5)*0.35;
   if(p.type==='terran'){
    if(n>0.08)col=n>0.4?pal[3]:pal[2];else col=n>-0.1?pal[1]:pal[0];
    if(Math.abs(dy)>0.82-n*0.1)col='#eef7fc';
   }else if(p.type==='hot'){
    col=n>0.45?'#ff8c42':pal[clamp(Math.floor((n+1)/2*3),0,2)];
   }else{
    col=pal[clamp(Math.floor((n+1)/2*pal.length),0,pal.length-1)];
   }
  }
  const rgb=hex2rgb(col);
  const shade=gas?1:0.75+0.25*Math.sqrt(1-r2);
  d[i]=rgb[0]*shade;d[i+1]=rgb[1]*shade;d[i+2]=rgb[2]*shade;d[i+3]=255;
 }
 g.putImageData(img,0,0);
 if(!gas){
  const rr=mulberry32((p.seedOff*777)|0);
  const nc=4+((rr()*10)|0);
  for(let k=0;k<nc;k++){
   const a=rr()*TAU,cr=rr()*0.75,px=cx+Math.cos(a)*cr*R,py=cx+Math.sin(a)*cr*R,rs=(0.03+rr()*0.09)*R;
   g.fillStyle='rgba(0,0,0,0.22)';g.beginPath();g.arc(px,py,rs,0,TAU);g.fill();
   g.strokeStyle='rgba(255,255,255,0.12)';g.lineWidth=1;g.beginPath();g.arc(px,py,rs,Math.PI*0.9,Math.PI*1.7);g.stroke();
  }
  if(p.type==='terran'){
   g.fillStyle='rgba(255,255,255,0.35)';
   for(let k=0;k<7;k++){const a=rr()*TAU,cr=rr()*0.8;
    g.beginPath();g.ellipse(cx+Math.cos(a)*cr*R,cx+Math.sin(a)*cr*R,(0.1+rr()*0.2)*R,(0.04+rr()*0.08)*R,a,0,TAU);g.fill();}
  }
 }
 if(p.atm!=='нет'){
  g.strokeStyle=p.type==='terran'?'rgba(120,180,255,0.5)':p.type==='hot'?'rgba(255,160,80,0.35)':'rgba(180,220,255,0.3)';
  g.lineWidth=Math.max(1.5,size*0.02);
  g.beginPath();g.arc(cx,cx,R-1,0,TAU);g.stroke();
 }
 cacheSet(key,cv);return cv;
}
function hex2rgb(h){const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255];}
export function stationSprite(st,size){
 const key='s:'+st.id+':'+size;
 const c=cacheGet(key);if(c)return c;
 const cv=document.createElement('canvas');cv.width=cv.height=size;
 const g=cv.getContext('2d');const cx=size/2,R=size/2-3;
 g.strokeStyle='#8fa8c0';g.lineWidth=R*0.14;
 g.beginPath();g.arc(cx,cx,R*0.72,0,TAU);g.stroke();
 g.strokeStyle='#5a7590';g.lineWidth=R*0.08;
 for(let i=0;i<4;i++){const a=i*Math.PI/2;
  g.beginPath();g.moveTo(cx+Math.cos(a)*R*0.2,cx+Math.sin(a)*R*0.2);g.lineTo(cx+Math.cos(a)*R*0.72,cx+Math.sin(a)*R*0.72);g.stroke();}
 g.fillStyle='#c0d4e8';g.beginPath();g.arc(cx,cx,R*0.22,0,TAU);g.fill();
 g.fillStyle='#3fa9e0';g.beginPath();g.arc(cx,cx,R*0.1,0,TAU);g.fill();
 g.fillStyle='#2a4a60';
 g.fillRect(cx-R*0.95,cx-R*0.06,R*0.3,R*0.12);g.fillRect(cx+R*0.65,cx-R*0.06,R*0.3,R*0.12);
 g.fillStyle='#ffd54f';
 for(let i=0;i<6;i++){const a=i/6*TAU;g.beginPath();g.arc(cx+Math.cos(a)*R*0.72,cx+Math.sin(a)*R*0.72,R*0.05,0,TAU);g.fill();}
 cacheSet(key,cv);return cv;
}
