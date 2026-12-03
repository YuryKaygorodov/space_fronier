import { player, sys, game, ui, W, H, ships } from '../game/state.js';
import { el, clamp, fmt, fmtDist, fmtSpeed, fmtTime } from '../core/utils.js';
import { GOODB } from '../data/goods.js';

let _refs = {};
export function setHudRefs(refs) { Object.assign(_refs, refs); }

/* ================= HUD ================= */
let hudT=0;
export function updateHUD(dt){
 hudT+=dt;if(hudT<0.12)return;hudT=0;
 const ref=_refs.getRefFrame(player.x,player.y);
 const rel=Math.hypot(player.vx-(ref?ref.vx:0),player.vy-(ref?ref.vy:0));
 el('hullBar').style.width=clamp(player.hull,0,100)+'%';el('hullBar').className=player.hull<30?'bad':'';
 el('hullTxt').textContent=Math.round(player.hull)+'%';
 el('shieldBar').style.width=clamp(player.shield,0,player.maxShield)/(player.maxShield/100)+'%';
 el('shieldTxt').textContent=Math.round(player.shield);
 el('fuelBar').style.width=clamp(player.fuel,0,100)+'%';el('fuelBar').className=player.fuel<15?'bad':'fu';
 el('fuelTxt').textContent=Math.round(player.fuel)+'%';
 el('speedTxt').textContent=fmtSpeed(rel);
 el('thrTxt').textContent=Math.round(player.thrVis*100)+'%';
 el('cargoTxt').textContent=_refs.cargoMass().toFixed(0)+'/'+player.cargoCap+' т';
 el('credTxt').textContent=fmt(player.credits)+' кр';
 el('mHull').textContent=Math.round(player.hull)+'%';el('mShield').textContent=Math.round(player.shield);
 el('mFuel').textContent=Math.round(player.fuel)+'%';el('mCred').textContent=fmt(player.credits);
 el('mTime').textContent='×'+effectiveTS();
 const ts=el('tscale');ts.textContent='×'+game.timeScale+(effectiveTS()<game.timeScale?' →×'+effectiveTS():'');
 ts.className=effectiveTS()<game.timeScale?'limited':'';
 el('datestr').textContent=fmtDate(game.time);
 el('sysname').textContent='✦ '+sys.name.toUpperCase();
 el('sysmeta').textContent=sys.govName+' · безоп. '+(sys.security*100|0)+'% · нас. '+_refs.fmtPop(sys.population);
 el('wanted').textContent=game.wanted>0?'⚠ РОЗЫСК: '+'★'.repeat(clamp(Math.ceil(game.wanted/20),1,5))+(game.wanted>=20?' — полиция в погоню!':''):'';
 updateTargetBox();
 el('apline').textContent=_refs.autopilot.mode?('⌖ АВТОПИЛОТ: '+_refs.apDesc()+' · ETA '+fmtTime(_refs.apETA())+' [любая клавиша тяги — отмена]'):'';
el('dockline').textContent=player.dockState!=='NONE'&&player.dockState!=='FLIGHT'?('СТЫКОВКА: '+{REQUESTED:'запрос...',CLEARED:'разрешение получено',DOCKING:'манёвр...',DOCKED:'ЗАСТЫКОВАН — '+player.dockStation.name,UNDOCKING:'отстыковка...'}[player.dockState]):'';
  if(_refs.isTradeOpen && _refs.isTradeOpen() && player.dockState==='DOCKED')_refs.renderDrawer();
}
export function updateTargetBox(){
 const o=ui.target;
 const bDock=el('bDock'),bFly=el('bFly'),bOrbit=el('bOrbit'),bAtk=el('bAttack'),bHail=el('bHail'),bScan=el('bScan'),bUnd=el('bUndock');
 if(player.dockState==='DOCKED'){
  el('tname').textContent='⚓ '+player.dockStation.name;
  el('tinfo').innerHTML='ЗАСТЫКОВАН · рынок, ремонт и миссии — вкладки 4-6';
  bUnd.classList.remove('hidden');bDock.classList.add('hidden');
  bFly.disabled=bOrbit.disabled=bAtk.disabled=bHail.disabled=bScan.disabled=true;
  return;
 }
 bUnd.classList.add('hidden');bDock.classList.remove('hidden');
 bFly.disabled=bOrbit.disabled=bAtk.disabled=bHail.disabled=bScan.disabled=false;
 if(!o){el('tname').textContent='— не выбрана —';el('tinfo').innerHTML='<span class="hint">Клик по объекту · Tab — перебор · ПКМ — меню</span>';bDock.disabled=true;bOrbit.disabled=true;bAtk.disabled=true;bHail.disabled=true;bScan.disabled=true;return;}
 const d=Math.hypot(o.x-player.x,o.y-player.y);
 const rv=Math.hypot((o.vx||0)-player.vx,(o.vy||0)-player.vy);
 el('tname').textContent=(o.kind==='ship'&&o.hostile?'⚔ ':'')+ (o.name||'Объект');
 let info=o.kind==='planet'?_refs.planetTypeName(o.type)+' · '+Math.round(o.temp)+' K':o.kind==='station'?o.econName+' · '+o.govName:o.kind==='ship'?_refs.shipTypeName(o.type)+' · корпус '+Math.round(o.hull)+'%':o.kind==='star'?'Звезда '+o.cls:o.kind==='asteroid'?_refs.astCompName(o.comp)+' · '+Math.round(o.size*1000)+' м':o.kind==='pod'?'Контейнер: '+GOODB[o.good].n:'';
 el('tinfo').innerHTML=info+'<br>Дист: <b>'+fmtDist(d)+'</b> · Отн. скорость: <b>'+fmtSpeed(rv)+'</b>'+(o.kind==='ship'&&ui.scanned.has(o.id)&&o.cargoManifest?'<br>Груз: '+o.cargoManifest:'');
 bDock.disabled=!(o.kind==='station'&&d<40&&rv<0.5);
 bOrbit.disabled=!(o.kind==='planet'||o.kind==='star');
 bAtk.disabled=o.kind!=='ship';bHail.disabled=!(o.kind==='ship'||o.kind==='station');bScan.disabled=o.kind!=='ship';
}
export function fmtDate(t){const day=120+Math.floor(t/86400);const hh=String(Math.floor(t%86400/3600)).padStart(2,'0');const mm=String(Math.floor(t%3600/60)).padStart(2,'0');return 'День '+day+' · '+hh+':'+mm+' · 3251 г.';}
export function fmtClock(t){const s=Math.floor(t);return String(Math.floor(s%86400/3600)).padStart(2,'0')+':'+String(Math.floor(s%3600/60)).padStart(2,'0');}
export function effectiveTS(){return Math.min(game.timeScale,allowedTS());}
export function allowedTS(){
 let d=Infinity;
 for(const b of sys.planets){d=Math.min(d,Math.hypot(b.x-player.x,b.y-player.y)-b.radius);}
 d=Math.min(d,Math.hypot(player.x,player.y)-sys.star.radius);
 for(const s of sys.stations)d=Math.min(d,Math.hypot(s.x-player.x,s.y-player.y));
 for(const s of ships)if(s.hostile)d=Math.min(d,Math.hypot(s.x-player.x,s.y-player.y));
 if(d<40)return 1;if(d<400)return 10;if(d<4000)return 60;if(d<40000)return 600;return 3600;
}
