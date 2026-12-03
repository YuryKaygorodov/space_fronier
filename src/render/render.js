import { ctx, W, H, dpr, camera, player, sys, game, ui, ships, projectiles, pods, particles, activeAst, destroyedAst, astHp } from '../game/state.js';
import { TAU, AU, clamp, lerp, niceNum, fmt, fmtDist, fmtSpeed, el } from '../core/utils.js';
import { Snd } from '../core/audio.js';
import { planetSprite, stationSprite } from './sprites.js';
import { makeNoise2D } from '../core/noise.js';
import { mulberry32, hashStr } from '../core/rng.js';
import { objFactionColor } from '../ui/targets.js';
import { getHull } from '../shipyard-core/hulls.js';
import { getModule } from '../shipyard-core/catalog.js';
import { drawBeam } from './beam.js';

let autopilot, apTargetPos, gravityAt, getRefFrame, hitAsteroid, leadTarget, fmtPop;
export function setRenderRefs(refs) {
 ({ autopilot, apTargetPos, gravityAt, getRefFrame, hitAsteroid, leadTarget, fmtPop } = refs);
}

// Кеш спрайтов корпусов (nose-up PNG). World-единицы = км → размер в px = (м/1000)*scale.
const shipImgCache = new Map();
function getShipImg(spritePath) {
 if (!spritePath) return null;
 let e = shipImgCache.get(spritePath);
 if (!e) {
  const img = new Image();
  e = { img, ok: false, ratio: 0 };
  img.onload = () => { e.ok = true; e.ratio = img.naturalWidth / Math.max(1, img.naturalHeight); };
  img.onerror = () => { e.ok = false; };
  img.src = '/' + spritePath;
  shipImgCache.set(spritePath, e);
  }
  return e;
}

// Кеш кадров оружия: либо папка 1.png..N.png (framesDir), либо горизонтальный спрайт-лист.
const weaponImgCache = new Map();
function getWeaponFrames(mod) {
  const dir = mod.framesDir;
  const key = dir ? ('dir:' + dir) : ('sheet:' + mod.sprite);
  let e = weaponImgCache.get(key);
  if (!e) {
    if (dir) {
      const base = dir.replace(/\/$/, '');
      const n = Math.max(1, mod.frameCount || 1);
      e = { kind: 'frames', imgs: new Array(n).fill(null), ready: 0 };
      for (let i = 0; i < n; i++) {
        const img = new Image();
        const slot = i;
        img.onload = () => { if (e.imgs[slot]) e.imgs[slot].ok = true; e.ready++; };
        img.onerror = () => { e.ready++; };
        e.imgs[slot] = { img, ok: false };
        img.src = '/' + base + '/' + (i + 1) + '.png';
      }
    } else {
      const img = new Image();
      e = { kind: 'sheet', img, ok: false, natW: 0, natH: 0 };
      img.onload = () => { e.ok = true; e.natW = img.naturalWidth; e.natH = img.naturalHeight; };
      img.onerror = () => { e.ok = false; };
      img.src = '/' + mod.sprite;
    }
    weaponImgCache.set(key, e);
  }
  return e;
}

// Кадр анимации орудия: играет от fireTime на fps через все frameCount, затем idle (0).
function weaponFrameForSlot(s, slot, mod) {
  const N = Math.max(1, mod.frameCount || 1);
  if (N <= 1) return 0;
  const ft = s.weaponFireTime;
  if (!ft) return 0;
  const t0 = ft[slot.id];
  if (t0 == null) return 0;
  const fps = Math.max(1, mod.fps || 30);
  const elapsed = game.time - t0;
  if (elapsed < 0 || elapsed >= N / fps) return 0;
  return Math.min(N - 1, Math.floor(elapsed * fps));
}

// Рисует установленное в оружейных слотах оружие поверх корпуса (внутри rotate(angle)).
// dispScale>1 — когда корпус рисуется fallback-геометрией (с clamp 8..240px), оружие масштабируется
// вместе с ним, иначе при системном зуме пушка уходит в субпиксель и «пропадает». При 1:1 (sprite) = 1.
function drawInstalledWeapons(s, pxW, pxH, dispScale) {
  if (!s.ship || !s.ship.fit || !s.ship.hullId) return;
  const hull = getHull(s.ship.hullId);
  if (!hull || !Array.isArray(hull.slots)) return;
  const sc = camera.scale;
  const f = (dispScale && dispScale > 0) ? dispScale : 1;
  for (const slot of hull.slots) {
    if (slot.type !== 'weapon') continue;
    const mid = s.ship.fit[slot.id];
    if (!mid) continue;
    const mod = getModule(mid);
    if (!mod || !mod.bbox || (!mod.sprite && !mod.framesDir)) continue;
    const fe = getWeaponFrames(mod);
    if (!fe) continue;
    const N = Math.max(1, mod.frameCount || 1);
    const wpxW = ((mod.bbox.w / 1000) * sc) * f;
    const wpxH = ((mod.bbox.h / 1000) * sc) * f;
    // Субпиксель пропускаем только при рендере 1:1 (f<=1); в fallback-режиме (f>1) оружие
    // пропорционально видимому корпусу и рисуется даже меньше 0.4px.
    if (wpxW < 0.4 && wpxH < 0.4 && f <= 1) continue;
    const frame = weaponFrameForSlot(s, slot, mod);
    const slotX = ((slot.pos[0] - 0.5) * pxW) * f;
    const slotY = ((slot.pos[1] - 0.5) * pxH) * f;
    const mp = Array.isArray(mod.mountPoint) ? mod.mountPoint : [0.5, 0.8];
    const mountLocalX = (mp[0] - 0.5) * wpxW;
    const mountLocalY = (mp[1] - 0.5) * wpxH;
    const cx = slotX - mountLocalX;
    const cy = slotY - mountLocalY;
    const dx = cx - wpxW / 2, dy = cy - wpxH / 2;
    if (fe.kind === 'frames') {
      let fr = fe.imgs[frame];
      // Кадр ещё грузится → рисуем любой загруженный (обычно idle 1.png), чтобы пушка не мигала.
      if (!fr || !fr.ok) { fr = fe.imgs.find(im => im && im.ok) || null; }
      if (!fr) continue;
      ctx.drawImage(fr.img, dx, dy, wpxW, wpxH);
    } else {
      if (!fe.ok || !fe.natW) continue;
      const frameW = fe.natW / N;
      ctx.drawImage(fe.img, frame * frameW, 0, frameW, fe.natH, dx, dy, wpxW, wpxH);
    }
  }
}

let bgStars=null;
function makeBgStars(){
 bgStars=[];const r=mulberry32(hashStr('bg'+game.galaxySeed));
 for(let layer=0;layer<3;layer++){
  const n=[140,90,50][layer];
  for(let i=0;i<n;i++)bgStars.push({x:r()*2000,y:r()*2000,layer,s:0.5+r()*1.6,b:0.3+r()*0.7,
   c:r()<0.15?'#aac4ff':r()<0.3?'#ffd9aa':'#ffffff'});
 }
}
function drawBackground(){
 ctx.fillStyle='#020409';ctx.fillRect(0,0,W,H);
 if(!bgStars)makeBgStars();
 const par=[0.05,0.15,0.35];
 for(const s of bgStars){
  const px=((s.x-camera.x*camera.scale*par[s.layer])%2000+2000)%2000;
  const py=((s.y-camera.y*camera.scale*par[s.layer])%2000+2000)%2000;
  const sx=px/2000*W*1.4-W*0.2,sy=py/2000*H*1.4-H*0.2;
  if(sx<-5||sx>W+5||sy<-5||sy>H+5)continue;
  ctx.globalAlpha=s.b*(0.5+0.5*Math.sin(game.time*2+s.x));
  ctx.fillStyle=s.c;ctx.fillRect(sx,sy,s.s,s.s);
 }
 ctx.globalAlpha=1;
}
function drawGrid(){
 if(!game.settings.grid)return;
 const step=niceNum(120/camera.scale);
 ctx.strokeStyle='rgba(63,169,224,0.08)';ctx.lineWidth=1;
 const x0=camera.x-W/2/camera.scale,x1=camera.x+W/2/camera.scale;
 const y0=camera.y-H/2/camera.scale,y1=camera.y+H/2/camera.scale;
 ctx.beginPath();
 for(let x=Math.floor(x0/step)*step;x<x1;x+=step){const p=camera.w2s(x,0);ctx.moveTo(p.x,0);ctx.lineTo(p.x,H);}
 for(let y=Math.floor(y0/step)*step;y<y1;y+=step){const p=camera.w2s(0,y);ctx.moveTo(0,p.y);ctx.lineTo(W,p.y);}
 ctx.stroke();
}
function drawOrbits(){
 if(!game.settings.orbits)return;
 ctx.lineWidth=1;
 const sp=camera.w2s(0,0);
 for(const p of sys.planets){
  const sr=p.orbit*camera.scale;
  if(sr<6)continue;
  if(sp.x<-sr-50||sp.x>W+sr+50||sp.y<-sr-50||sp.y>H+sr+50)continue;
  ctx.strokeStyle=ui.target===p?'rgba(127,212,255,0.4)':'rgba(127,212,255,0.13)';
  ctx.beginPath();ctx.arc(sp.x,sp.y,sr,0,TAU);ctx.stroke();
 }
 if(camera.scale>1e-4)for(const s of sys.stations){
  if(!s.parent)continue;
  const pp=camera.w2s(s.parent.x,s.parent.y);const sr=s.orbit*camera.scale;
  if(sr<5||pp.x<-sr-50||pp.x>W+sr+50||pp.y<-sr-50||pp.y>H+sr+50)continue;
  ctx.strokeStyle='rgba(206,147,216,0.18)';
  ctx.beginPath();ctx.arc(pp.x,pp.y,sr,0,TAU);ctx.stroke();
 }
}
function drawBelts(){
 for(const b of sys.belts){
  const sp=camera.w2s(0,0);
  for(const pt of b.points){
   const ang=pt.a+pt.w*game.time;
   const wx=Math.cos(ang)*pt.r,wy=Math.sin(ang)*pt.r;
   const sx=(wx-camera.x)*camera.scale+W/2,sy=(wy-camera.y)*camera.scale+H/2;
   if(sx<-2||sx>W+2||sy<-2||sy>H+2)continue;
   const s=clamp(pt.s*camera.scale*8,0.6,2.2);
   ctx.fillStyle=pt.sh<0.3?'rgba(141,110,99,0.5)':'rgba(110,100,90,0.4)';
   ctx.fillRect(sx,sy,s,s);
  }
 }
}
function drawStar(){
 const st=sys.star;const p=camera.w2s(st.x,st.y);
 const sr=st.radius*camera.scale;
 const glowR=Math.max(sr*1.8,sr+60,30);
 if(p.x<-glowR||p.x>W+glowR||p.y<-glowR||p.y>H+glowR)return;
 const flick=1+Math.sin(game.time*3)*0.02;
 let g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,glowR*flick);
 g.addColorStop(0,'rgba(255,255,255,0.95)');
 g.addColorStop(clamp(sr/glowR,0.02,0.6),st.color);
 g.addColorStop(1,'rgba(255,180,80,0)');
 ctx.fillStyle=g;
 ctx.beginPath();ctx.arc(p.x,p.y,glowR*flick,0,TAU);ctx.fill();
 if(sr>3){
  g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,sr);
  g.addColorStop(0,'#ffffff');g.addColorStop(0.75,st.color);g.addColorStop(1,st.color+'88');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,sr,0,TAU);ctx.fill();
 }
}
function drawPlanets(){
 for(const p of sys.planets){
  const sp=camera.w2s(p.x,p.y);
  const sr=p.radius*camera.scale;
  const m=sr+80;
  if(sp.x<-m||sp.x>W+m||sp.y<-m||sp.y>H+m)continue;
  if(sr<1.2){
   ctx.fillStyle=p.palette[0][1];
   ctx.fillRect(sp.x-1.5,sp.y-1.5,3,3);
  }else{
   const buckets=[16,32,64,128,256];
   let bs=256;for(const b of buckets)if(sr*2<=b*1.3){bs=b;break;}
   const spr=planetSprite(p,bs);
   if(p.rings&&sr>4){
    ctx.save();ctx.translate(sp.x,sp.y);ctx.rotate(p.ringTilt);
    ctx.strokeStyle='rgba(200,190,170,0.4)';ctx.lineWidth=Math.max(1,sr*0.12);
    ctx.beginPath();ctx.ellipse(0,0,sr*1.7,sr*0.5,0,0,TAU);ctx.stroke();
    ctx.restore();
   }
   ctx.drawImage(spr,sp.x-sr,sp.y-sr,sr*2,sr*2);
   if(sr>6){
    const a=Math.atan2(p.y-0,p.x-0);
    const gx=Math.cos(a),gy=Math.sin(a);
    const g=ctx.createLinearGradient(sp.x-gx*sr,sp.y-gy*sr,sp.x+gx*sr,sp.y+gy*sr);
    g.addColorStop(0,'rgba(2,4,12,0)');g.addColorStop(0.55,'rgba(2,4,12,0.05)');
    g.addColorStop(0.78,'rgba(2,4,12,0.55)');g.addColorStop(1,'rgba(2,4,12,0.88)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(sp.x,sp.y,sr,0,TAU);ctx.fill();
   }
  }
  if(game.settings.labels&&(sr>3||camera.scale<1e-5)){
   ctx.fillStyle='rgba(159,216,255,0.75)';ctx.font='10px JetBrains Mono';ctx.textAlign='center';
   ctx.fillText(p.name,sp.x,sp.y-Math.max(sr,4)-6);
  }
 }
}
function drawStations(){
 for(const s of sys.stations){
  const sp=camera.w2s(s.x,s.y);
  const sr=s.radius*camera.scale;
  if(sp.x<-100||sp.x>W+100||sp.y<-100||sp.y>H+100)continue;
  const drawR=Math.max(sr,4);
  ctx.save();ctx.translate(sp.x,sp.y);ctx.rotate(s.rot);
  const spr=stationSprite(s,64);
  ctx.drawImage(spr,-drawR,-drawR,drawR*2,drawR*2);
  ctx.restore();
  const pulse=0.5+0.5*Math.sin(game.time*4);
  ctx.strokeStyle='rgba(127,224,138,'+(0.25+pulse*0.3)+')';
  ctx.beginPath();ctx.arc(sp.x,sp.y,drawR+4+pulse*3,0,TAU);ctx.stroke();
  if(game.settings.labels){
   ctx.fillStyle='rgba(206,147,216,0.85)';ctx.font='10px JetBrains Mono';ctx.textAlign='center';
   ctx.fillText(s.name,sp.x,sp.y-drawR-8);
  }
 }
}
function drawAsteroids(){
 for(const a of activeAst){
  const sp=camera.w2s(a.x,a.y);
  const sr=a.size*camera.scale;
  if(sp.x<-50||sp.x>W+50||sp.y<-50||sp.y>H+50)continue;
  if(sr<1.5){ctx.fillStyle='#8d6e63';ctx.fillRect(sp.x-1,sp.y-1,2,2);continue;}
  const noise=makeNoise2D((a.seedPt*100)|0);
  ctx.save();ctx.translate(sp.x,sp.y);ctx.rotate(a.rot);
  ctx.beginPath();
  const n=18;
  for(let i=0;i<=n;i++){
   const ang=i/n*TAU;
   const rr=sr*(0.72+0.35*(noise(Math.cos(ang)*1.5+a.seedPt,Math.sin(ang)*1.5)*0.5+0.5));
   const px=Math.cos(ang)*rr,py=Math.sin(ang)*rr;
   if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();
  ctx.fillStyle={iron:'#7a6a5f',silicate:'#8d7b6a',carbon:'#5f5a55',gold:'#a08a5f',ice:'#9ab8cc'}[a.comp];
  ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,0.4)';ctx.lineWidth=1;ctx.stroke();
  if(sr>14){ctx.fillStyle='rgba(0,0,0,0.25)';
   ctx.beginPath();ctx.arc(sr*0.25,sr*0.15,sr*0.2,0,TAU);ctx.fill();
   ctx.beginPath();ctx.arc(-sr*0.2,-sr*0.3,sr*0.13,0,TAU);ctx.fill();}
  ctx.restore();
  if(a.hp<a.size*500){
   ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillRect(sp.x-sr,sp.y-sr-7,sr*2,3);
   ctx.fillStyle='#7fe08a';ctx.fillRect(sp.x-sr,sp.y-sr-7,sr*2*clamp(a.hp/(a.size*500),0,1),3);
  }
 }
}
function drawShipShape(s,sx,sy){
 const wKm=(s.shipW||0)/1000,hKm=(s.shipH||0)/1000;
 const pxW=wKm*camera.scale,pxH=hKm*camera.scale;
 const ie=s.sprite?getShipImg(s.sprite):null;
 const bboxAspect=(s.shipW&&s.shipH)?(s.shipW/s.shipH):0;
 let useSprite=false;
 if(ie&&ie.ok&&bboxAspect>0&&pxW>0.5&&pxH>0.5){
  const r=ie.ratio/bboxAspect; if(r>0.7&&r<1.43)useSprite=true;
 }
 const size=useSprite?Math.max(pxW,pxH):clamp(s.radius*2*camera.scale,s.isPlayer?8:6,240);
 const dispScale=size/Math.max(pxW,pxH,1);
 ctx.save();ctx.translate(sx,sy);ctx.rotate(s.angle);
 if(s.thrVis>0.05&&!s.dead){
  const baseY=useSprite?pxH*0.46:size*0.38;
  const halfW=useSprite?pxW*0.16:size*0.14;
  const fl=(useSprite?Math.max(pxW,pxH):size)*(0.35+s.thrVis*0.7)*(0.8+Math.random()*0.4);
  const g=ctx.createLinearGradient(0,baseY,0,baseY+fl);
  g.addColorStop(0,'rgba(255,220,140,0.9)');g.addColorStop(0.4,'rgba(255,140,60,0.5)');g.addColorStop(1,'rgba(255,80,30,0)');
  ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(-halfW,baseY);ctx.lineTo(halfW,baseY);ctx.lineTo(0,baseY+fl);ctx.closePath();ctx.fill();
 }
 if(useSprite){
  ctx.drawImage(ie.img,-pxW/2,-pxH/2,pxW,pxH);
 }else{
  let hull,edge;
  if(s.isPlayer){hull='#c8d8e8';edge='#7fd4ff';}
  else if(s.type==='police'){hull='#b8c8e0';edge='#ffd54f';}
  else if(s.type==='pirate'){hull='#6a4a4a';edge='#ef5350';}
  else{hull='#8a9aa8';edge='#4fc3f7';}
  ctx.fillStyle=hull;ctx.strokeStyle=edge;ctx.lineWidth=Math.max(1,size*0.05);
  ctx.beginPath();
  if(s.type==='trader'){
   ctx.moveTo(0,-size*0.45);ctx.lineTo(size*0.28,-size*0.1);ctx.lineTo(size*0.34,size*0.4);
   ctx.lineTo(-size*0.34,size*0.4);ctx.lineTo(-size*0.28,-size*0.1);ctx.closePath();
  }else if(s.type==='pirate'){
   ctx.moveTo(0,-size*0.55);ctx.lineTo(size*0.4,size*0.15);ctx.lineTo(size*0.18,size*0.42);
   ctx.lineTo(-size*0.18,size*0.42);ctx.lineTo(-size*0.4,size*0.15);ctx.closePath();
  }else{
   ctx.moveTo(0,-size*0.55);ctx.lineTo(size*0.32,size*0.25);ctx.lineTo(size*0.14,size*0.42);
   ctx.lineTo(-size*0.14,size*0.42);ctx.lineTo(-size*0.32,size*0.25);ctx.closePath();
  }
  ctx.fill();ctx.stroke();
  if(s.type==='police'&&size>10){
   ctx.fillStyle=Math.sin(game.time*8)>0?'#ff5f5f':'#5f9fff';
   ctx.fillRect(-size*0.08,-size*0.2,size*0.16,size*0.1);
  }
  if(size>14){
   ctx.fillStyle='rgba(63,169,224,0.8)';
   ctx.beginPath();ctx.arc(0,-size*0.18,size*0.08,0,TAU);ctx.fill();
  }
 }
  drawInstalledWeapons(s,pxW,pxH,dispScale);
 if(s.shieldFlash>0){
   const sr=useSprite?Math.hypot(pxW,pxH)*0.55:size*0.75;
  ctx.strokeStyle='rgba(140,216,255,'+s.shieldFlash*0.8+')';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(0,0,sr,0,TAU);ctx.stroke();
 }
 ctx.restore();
 if(game.settings.labels&&size>8&&!s.isPlayer){
  ctx.fillStyle=objFactionColor(s);ctx.font='9px JetBrains Mono';ctx.textAlign='center';
  ctx.fillText(s.name,sx,sy-size*0.7-6);
 }
}
function drawShips(){
 for(const s of ships){
  if(s.dead)continue;
  const sp=camera.w2s(s.x,s.y);
  if(sp.x<-60||sp.x>W+60||sp.y<-60||sp.y>H+60)continue;
  drawShipShape(s,sp.x,sp.y);
  if(s.hostile){
   ctx.strokeStyle='rgba(239,83,80,0.6)';ctx.lineWidth=1;
   const r=Math.max(s.radius*camera.scale,8)+4+Math.sin(game.time*6)*2;
   ctx.beginPath();ctx.arc(sp.x,sp.y,r,0,TAU);ctx.stroke();
  }
 }
 if(!player.dead){
  const sp=camera.w2s(player.x,player.y);
  drawShipShape(player,sp.x,sp.y);
  if(player.invuln>0){
   ctx.strokeStyle='rgba(127,224,138,'+(0.3+0.3*Math.sin(game.time*10))+')';
   ctx.beginPath();ctx.arc(sp.x,sp.y,Math.max(player.radius*camera.scale,10)+6,0,TAU);ctx.stroke();
  }
 }
}
function drawProjectiles(){
 for(const pr of projectiles){
  const sp=camera.w2s(pr.x,pr.y);
  if(sp.x<-20||sp.x>W+20||sp.y<-20||sp.y>H+20)continue;
  const v=Math.hypot(pr.vx,pr.vy)||1;
  const len=clamp(v*camera.scale*0.06,3,40);
  const dx=pr.vx/v,dy=pr.vy/v;
  if(pr.kind==='missile'){
   ctx.save();ctx.translate(sp.x,sp.y);ctx.rotate(pr.angle);
   ctx.fillStyle='#ffb454';
   ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3,4);ctx.lineTo(-3,4);ctx.closePath();ctx.fill();
   ctx.restore();
  }else{
   const g=ctx.createLinearGradient(sp.x-dx*len,sp.y-dy*len,sp.x,sp.y);
   const col=pr.owner==='player'?'127,212,255':'255,95,95';
   g.addColorStop(0,'rgba('+col+',0)');g.addColorStop(1,'rgba('+col+',0.95)');
   ctx.strokeStyle=g;ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(sp.x-dx*len,sp.y-dy*len);ctx.lineTo(sp.x,sp.y);ctx.stroke();
  }
 }
 if(player.miningBeam){
  const a=camera.w2s(player.x,player.y),b=camera.w2s(player.miningBeam.x,player.miningBeam.y);
  ctx.strokeStyle='rgba(255,215,94,'+(0.5+Math.random()*0.4)+')';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
}
function drawBeams(){
 if(!player.beamSlots)return;
 for(const id in player.beamSlots){
  const b=player.beamSlots[id];
  const elapsed=game.time-b.start;
  if(elapsed>=b.dur){delete player.beamSlots[id];continue;}
  const fade=clamp(1-elapsed/b.dur,0,1);
  const s=camera.w2s(b.sx,b.sy);
  const h=camera.w2s(b.hx,b.hy);
  drawBeam(ctx,s,h,{coreColor:b.core,glowColor:b.glow,power:b.power,time:game.time,alphaScale:fade});
 }
}
function drawPods(){
  for(const p of pods){
  const sp=camera.w2s(p.x,p.y);
  if(sp.x<-20||sp.x>W+20||sp.y<-20||sp.y>H+20)continue;
  const s=Math.max(3,p.radius*camera.scale*2);
  ctx.fillStyle='#7fe08a';
  ctx.fillRect(sp.x-s/2,sp.y-s/2,s,s);
  ctx.strokeStyle='rgba(127,224,138,'+(0.4+0.4*Math.sin(game.time*5+p.x))+')';
  ctx.beginPath();ctx.arc(sp.x,sp.y,s+3,0,TAU);ctx.stroke();
 }
}
function drawParticles(){
 for(const p of particles){
  const sp=camera.w2s(p.x,p.y);
  if(sp.x<-30||sp.x>W+30||sp.y<-30||sp.y>H+30)continue;
  const al=clamp(p.life/p.maxLife,0,1);
  if(p.ring){
   ctx.strokeStyle='rgba(255,255,255,'+al+')';ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(sp.x,sp.y,(1-al)*80*camera.scale+5,0,TAU);ctx.stroke();
  }else{
   ctx.globalAlpha=al;ctx.fillStyle=p.color;
   const s=Math.max(1,p.size*camera.scale);
   ctx.fillRect(sp.x-s/2,sp.y-s/2,s,s);
   ctx.globalAlpha=1;
  }
 }
}
function drawPrediction(){
 if(!game.settings.prediction||player.dead||player.dockState==='DOCKED'||player.dockState==='DOCKING')return;
 let px=player.x,py=player.y,vx=player.vx,vy=player.vy;
 const h=0.4,steps=160;
 ctx.fillStyle='rgba(127,212,255,0.55)';
 for(let i=0;i<steps;i++){
  const g=gravityAt(px,py);
  vx+=g.ax*h;vy+=g.ay*h;px+=vx*h;py+=vy*h;
  if(Math.hypot(px,py)<sys.star.radius){drawCrashMark(px,py);return;}
  let hit=false;
  for(const p of sys.planets)if(Math.hypot(p.x-px,p.y-py)<p.radius){drawCrashMark(px,py);hit=true;break;}
  if(hit)return;
  if(i%5===0){
   const sp=camera.w2s(px,py);
   if(sp.x>-10&&sp.x<W+10&&sp.y>-10&&sp.y<H+10){
    ctx.globalAlpha=0.6*(1-i/steps);
    ctx.fillRect(sp.x-1.5,sp.y-1.5,3,3);
    ctx.globalAlpha=1;
   }
  }
 }
}
function drawCrashMark(x,y){
 const sp=camera.w2s(x,y);
 ctx.strokeStyle='rgba(255,95,95,0.8)';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(sp.x-6,sp.y-6);ctx.lineTo(sp.x+6,sp.y+6);
 ctx.moveTo(sp.x+6,sp.y-6);ctx.lineTo(sp.x-6,sp.y+6);ctx.stroke();
}
function drawAutopilotLine(){
 if(!autopilot.mode)return;
 const t=apTargetPos();
 const a=camera.w2s(player.x,player.y),b=camera.w2s(t.x,t.y);
 ctx.strokeStyle='rgba(255,180,84,0.4)';ctx.setLineDash([6,6]);ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
}
function drawSelection(){
 const draw=(o,col,dash)=>{
  if(!o||o.dead!==undefined&&o.dead)return;
  const sp=camera.w2s(o.x,o.y);
  const r=Math.max((o.radius||0.01)*camera.scale,8)+5;
  ctx.strokeStyle=col;ctx.lineWidth=1.5;
  if(dash)ctx.setLineDash([5,5]);
  ctx.save();ctx.translate(sp.x,sp.y);ctx.rotate(game.time*0.8);
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
  ctx.restore();ctx.setLineDash([]);
 };
 if(ui.hover&&ui.hover!==ui.target)draw(ui.hover,'rgba(127,212,255,0.35)',false);
 if(ui.target)draw(ui.target,ui.attackMode?'rgba(255,95,95,0.9)':'rgba(255,180,84,0.85)',true);
}
export function radarGeom(){const size=Math.min(190,W*0.22);return{size,cx:W-size/2-14,cy:H-size/2-(document.body.classList.contains('collapsed')?44:178)};}
export function isInRadar(sx,sy){const g=radarGeom();return Math.hypot(sx-g.cx,sy-g.cy)<g.size/2;}
function drawRadar(){
 const g=radarGeom();const R=g.size/2-2;
 ctx.save();
 ctx.globalAlpha=0.85;
 ctx.fillStyle='#001018';ctx.strokeStyle='#2b6288';ctx.lineWidth=1;
 ctx.beginPath();ctx.arc(g.cx,g.cy,R,0,TAU);ctx.fill();ctx.stroke();
 ctx.strokeStyle='rgba(43,98,136,0.4)';
 for(let i=1;i<=3;i++){ctx.beginPath();ctx.arc(g.cx,g.cy,R*i/3,0,TAU);ctx.stroke();}
 ctx.beginPath();ctx.moveTo(g.cx-R,g.cy);ctx.lineTo(g.cx+R,g.cy);ctx.moveTo(g.cx,g.cy-R);ctx.lineTo(g.cx,g.cy+R);ctx.stroke();
 const range=ui.radarMode==='local'?5000:sys.radius*1.05;
 const sweep=(game.time*1.5)%TAU;
 ctx.strokeStyle='rgba(127,212,255,0.35)';
 ctx.beginPath();ctx.moveTo(g.cx,g.cy);ctx.lineTo(g.cx+Math.cos(sweep)*R,g.cy+Math.sin(sweep)*R);ctx.stroke();
 const blip=(wx,wy,col,shape,sz)=>{
  let dx=(wx-player.x)/range*R,dy=(wy-player.y)/range*R;
  const d=Math.hypot(dx,dy);
  if(d>R-3){dx=dx/d*(R-3);dy=dy/d*(R-3);}
  const x=g.cx+dx,y=g.cy+dy;
  ctx.fillStyle=col;
  if(shape==='sq')ctx.fillRect(x-sz,y-sz,sz*2,sz*2);
  else{ctx.beginPath();ctx.arc(x,y,sz,0,TAU);ctx.fill();}
 };
 if(ui.radarMode==='system'){
  blip(0,0,sys.star.color,'c',3);
  for(const p of sys.planets)blip(p.x,p.y,'#9fd8ff','c',2);
  for(const s of sys.stations)blip(s.x,s.y,'#ce93d8','sq',2.5);
 }
 for(const s of ships)blip(s.x,s.y,s.type==='police'?'#ffd54f':s.type==='pirate'?(game.settings.colorblind?'#ff9040':'#ef5350'):'#4fc3f7','c',2.5);
 for(const p of pods)blip(p.x,p.y,'#7fe08a','sq',1.5);
 if(ui.radarMode==='local')for(let i=0;i<Math.min(activeAst.length,60);i++)blip(activeAst[i].x,activeAst[i].y,'rgba(141,110,99,0.7)','c',1.2);
 ctx.fillStyle='#fff';
 ctx.save();ctx.translate(g.cx,g.cy);ctx.rotate(player.angle);
 ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(3,3);ctx.lineTo(-3,3);ctx.closePath();ctx.fill();
 ctx.restore();
 if(ui.target&&ui.target.hull===undefined||ui.target){
  const dx=(ui.target.x-player.x)/range*R,dy=(ui.target.y-player.y)/range*R;
  const d=Math.hypot(dx,dy);
  if(d<R-3){ctx.strokeStyle='#ffb454';ctx.strokeRect(g.cx+dx-4,g.cy+dy-4,8,8);}
 }
 ctx.fillStyle='#7fd4ff';ctx.font='9px JetBrains Mono';ctx.textAlign='center';
 ctx.fillText(ui.radarMode==='local'?'ЛОКАЛЬНЫЙ · 5000 км [R]':'СИСТЕМНЫЙ [R]',g.cx,g.cy+R+11);
 ctx.restore();
}
function drawScaleBar(){
 const y=H-(document.body.classList.contains('collapsed')?44:178)-18;
 const L=niceNum(100/camera.scale);
 const px=L*camera.scale;
 ctx.strokeStyle='rgba(127,212,255,0.7)';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(14,y);ctx.lineTo(14+px,y);
 ctx.moveTo(14,y-4);ctx.lineTo(14,y+4);ctx.moveTo(14+px,y-4);ctx.lineTo(14+px,y+4);ctx.stroke();
 ctx.fillStyle='rgba(127,212,255,0.8)';ctx.font='10px JetBrains Mono';ctx.textAlign='left';
 ctx.fillText(L<1?(L*1000).toFixed(0)+' м':L<1e6?fmt(L)+' км':(L/AU).toFixed(1)+' а.е.',14,y-8);
}
function drawOverlays(){
 if(game.hurtFlash>0){
  ctx.fillStyle='rgba(255,40,40,'+game.hurtFlash*0.35+')';ctx.fillRect(0,0,W,H);
 }
 if(player.fuel<15&&Math.sin(game.time*6)>0&&!player.dead){
  ctx.fillStyle='rgba(255,180,84,0.9)';ctx.font='bold 14px JetBrains Mono';ctx.textAlign='center';
  ctx.fillText('⚠ НИЗКИЙ УРОВЕНЬ ТОПЛИВА — зонд у звезды [вкл. в «Корабль»] или заправка на станции',W/2,80);
 }
 if(game.state==='HYPERSPACE'){
  const t=1-game.hyperT/5;
  ctx.strokeStyle='rgba(160,200,255,'+t*0.8+')';ctx.lineWidth=2;
  for(let i=0;i<40;i++){
   const a=i/40*TAU;const r1=50+t*300*((i*7)%10)/10,r2=r1+80+t*200;
   ctx.beginPath();
   ctx.moveTo(W/2+Math.cos(a)*r1,H/2+Math.sin(a)*r1);
   ctx.lineTo(W/2+Math.cos(a)*r2,H/2+Math.sin(a)*r2);ctx.stroke();
  }
  ctx.fillStyle='rgba(127,212,255,0.9)';ctx.font='bold 16px JetBrains Mono';ctx.textAlign='center';
  ctx.fillText('ГИПЕРПРЫЖОК... '+game.hyperT.toFixed(1),W/2,H/2-40);
 }
 if(player.dead){
  ctx.fillStyle='rgba(0,0,0,0.6)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ff5f5f';ctx.font='bold 22px JetBrains Mono';ctx.textAlign='center';
  ctx.fillText('КОРАБЛЬ УНИЧТОЖЕН',W/2,H/2-10);
  ctx.fillStyle='#bfe8ff';ctx.font='13px JetBrains Mono';
  ctx.fillText('Страховое возмещение через '+player.deadT.toFixed(1)+'с...',W/2,H/2+20);
 }
 if(game.paused){
  ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#7fd4ff';ctx.font='bold 26px JetBrains Mono';ctx.textAlign='center';
  ctx.fillText('ПАУЗА [P]',W/2,H/2);
 }
 if(ui.target&&ui.target.kind==='station'&&player.dockState==='NONE'){
  const st=ui.target;const d=Math.hypot(st.x-player.x,st.y-player.y);
  if(d<120){
   const sp=camera.w2s(st.x,st.y);
   const rv=Math.hypot(st.vx-player.vx,st.vy-player.vy);
   const ok=d<40&&rv<0.5;
   ctx.strokeStyle=ok?'rgba(127,224,138,0.9)':'rgba(255,180,84,0.7)';
   ctx.setLineDash([4,4]);ctx.lineWidth=1.5;
   ctx.beginPath();ctx.arc(sp.x,sp.y,40*camera.scale+8,0,TAU);ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle=ok?'#7fe08a':'#ffb454';ctx.font='10px JetBrains Mono';ctx.textAlign='center';
   ctx.fillText((ok?'ГОТОВО К СТЫКОВКЕ [Y]':'дист '+fmtDist(d)+' · скорость '+fmtSpeed(rv)),sp.x,sp.y+Math.max(st.radius*camera.scale,6)+22);
  }
 }
}
export function render(){
 ctx.setTransform(dpr,0,0,dpr,0,0);
 let shx=0,shy=0;
 if(game.shake>0&&game.settings.shake){shx=(Math.random()-0.5)*game.shake;shy=(Math.random()-0.5)*game.shake;}
 ctx.save();ctx.translate(shx,shy);
 drawBackground();
 drawGrid();
 drawOrbits();
 drawBelts();
 drawStar();
 drawPlanets();
 drawStations();
 drawAsteroids();
 drawPods();
 drawShips();
 drawProjectiles();
 drawBeams();
 drawParticles();
 drawPrediction();
 drawAutopilotLine();
 drawSelection();
 ctx.restore();
 drawRadar();
 drawScaleBar();
 drawOverlays();
}
