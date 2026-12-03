import { el, clamp, fmt, fmtDist, fmtSpeed, fmtTime, niceNum, TAU, AU } from '../core/utils.js';
import { Snd } from '../core/audio.js';
import { GOODS, GOODB } from '../data/goods.js';
import { player, sys, game, ui, ships, logArr, missions, activeAst, camera, W, H, destroyedAst, astHp, pods, particles, projectiles } from '../game/state.js';
import { generateSystem } from '../world/generation.js';
import { toast, log } from '../ui/toast.js';
import { selectObject, focusObject, cycleTarget, pickAt, objFactionColor } from '../ui/targets.js';
import { planetTypeName, shipTypeName, astCompName } from '../ui/tooltip.js';
import { capPct, heatPct, signature } from '../game/fitting/reactor.js';
import { getHull } from '../shipyard-core/hulls.js';
import { computeShipStats } from '../shipyard-core/stats.js';
import { initWorking, syAction } from '../game/shipyard/editor.js';

const TAB_TITLES={ship:'КОРАБЛЬ',nav:'НАВИГАЦИЯ',weapons:'ОРУЖИЕ',cargo:'ТРЮМ',trade:'ТОРГОВЛЯ',comms:'СВЯЗЬ И ЖУРНАЛ',system:'СИСТЕМА'};

function toggleTab(t){ if(_winToggle){_winToggle(t);return;} if(ui.tab===t)closeDrawer();else openTab(t);}
function openTab(t){ui.tab=t;Snd.click();if(_refs.renderDrawer)_refs.renderDrawer();}
function closeDrawer(){ui.tab=null;}
function handleAction(act,id){
  Snd.click();
  const st=id?sys.stations.find(s=>s.id===id):null;
  switch(act){
   case 'close':closeDrawer();break;
   case 'ts':setTS(+id);break;
   case 'arm':player.armed=!player.armed;break;
   case 'apcancel':_refs.cancelAutopilot();break;
   case 'sas':player.sas=!player.sas;break;
  case 'scoop':player.scoop=!player.scoop;toast('Топливный зонд '+(player.scoop?'ВКЛ':'ВЫКЛ'),'ok',2);break;
  case 'pred':game.settings.prediction=!game.settings.prediction;break;
  case 'power':player.power=id;break;
  case 'undock':_refs.undock();break;
  case 'flyto':{const o=findObj(id);if(o)flyTo(o);break;}
  case 'orbit':{const o=findObj(id);if(o)_refs.apOrbit(o);break;}
  case 'apdock':{if(st)_refs.apDock(st);break;}
   case 'buy':{_refs.buyGood(id,1,log,toast);break;}
   case 'buy10':{_refs.buyGood(id,10,log,toast);break;}
   case 'sell':{_refs.sellGood(id,1,log,toast);break;}
   case 'sell10':{_refs.sellGood(id,10,log,toast);break;}
   case 'jettison':{_refs.jettison(id,toast);break;}
   case 'accept':{_refs.acceptMission(+id,log,toast);break;}
   case 'abandon':{_refs.abandonMission(+id,log);break;}
   case 'repair':{_refs.repairAll(log,toast);break;}
   case 'refuel':{_refs.refuel(log);break;}
   case 'buymissile':{_refs.buyMissile();break;}
   case 'upgrade':{_refs.buyUpgrade(id,toast);break;}
   case 'payfine':{_refs.payFine(log,toast);break;}
    case 'radiators':{player.reactor.radiatorsOpen=!player.reactor.radiatorsOpen;toast('Радиаторы '+(player.reactor.radiatorsOpen?'раскрыты':'убраны'),'ok',2);break;}
   case 'shipyard':{initWorking();if(_winToggle)_winToggle('shipyard');break;}
   case 'sySelect':case 'syInstall':case 'syRemove':case 'syHull':case 'syApply':case 'syCancel':case 'syBpSave':case 'syBpLoad':case 'syBpDel':{syAction(act,id);break;}
   case 'jump':{_refs.startJump(id);break;}
  case 'toggleset':{game.settings[id]=!game.settings[id];break;}
  case 'save':{_refs.saveGame(true);break;}
  case 'load':{if(_refs.loadGame())toast('Игра загружена','ok');break;}
  case 'newgame':{if(confirm('Начать новую игру? Текущий прогресс будет удалён.'))_refs.newGame();break;}
  case 'help':{_refs.toggleHelp();break;}
  case 'zoomsys':{_refs.zoomToSystem();break;}
  }
  if(_refs.renderDrawer)_refs.renderDrawer();
 }

function findObj(id){
 if(id==='star')return sys.star;
 return sys.planets.find(p=>p.id===id)||sys.stations.find(s=>s.id===id)||ships.find(s=>s.id===id);
}

function renderDrawer(){
  if(_refs.renderDrawer){_refs.renderDrawer();return;}
 }

const btn=(act,label,id='',dis=false,cls='')=>`<button data-act="${act}" data-id="${id}" ${dis?'disabled':''} class="${cls}">${label}</button>`;

function drawerShip(){
 const docked=player.dockState==='DOCKED';
 const u=player.upgrades;
 const r=player.reactor;
 const hp=heatPct(r), cp=capPct(r), sig=signature(r);
 return `
 <div class="sec-h">ПОЛЁТНЫЕ СИСТЕМЫ</div>
 <div class="row">${btn('sas','САС / Стабилизация ['+(player.sas?'ВКЛ':'ВЫКЛ')+']')} <span class="hint">гасит скорость относительно ближайшего тела [X]</span></div>
 <div class="row">${btn('scoop','Топливный зонд ['+(player.scoop?'ВКЛ':'ВЫКЛ')+']')} <span class="hint">заправка у звезды (осторожно: радиация!)</span></div>
 <div class="row">${btn('pred','Прогноз траектории ['+(game.settings.prediction?'ВКЛ':'ВЫКЛ')+']')} <span class="hint">[V]</span></div>
 ${docked?`<div class="row">${btn('undock','ОТСТЫКОВАТЬСЯ','','','danger')}</div>`:''}
 <div class="sec-h">ЭНЕРГЕТИКА И ТЕПЛО</div>
 <div class="row">Аккумулятор <div class="bar" style="flex:1"><i style="width:${(cp*100).toFixed(0)}%;background:linear-gradient(90deg,#2a7fb0,#8fd8ff)"></i></div> <span class="val">${Math.round(r.capCur)}/${r.capMax}</span></div>
 <div class="row">Тепло <div class="bar" style="flex:1"><i style="width:${(hp*100).toFixed(0)}%;background:linear-gradient(90deg,#5eba6a,#e8c84a,#ff4a2a)"></i></div> <span class="val">${Math.round(hp*100)}%${r.overheat?' ⚠':''}</span></div>
 <div class="row">${btn('radiators','Радиаторы ['+(r.radiatorsOpen?'РАСКРЫТЫ':'УБРАНЫ')+']')} <span class="hint">раскрытые быстрее охлаждают, но повышают сигнатуру [C]</span></div>
 <div class="hint">Реактор ${r.output} МДж/с · Сигнатура обнаружения ≈ ${Math.round(sig)} м${r.overheat?' · ПЕРЕГРЕВ: оружие заблокировано':''}</div>
 <div class="sec-h">РАСПРЕДЕЛЕНИЕ ЭНЕРГИИ</div>
 <div class="row">${btn('power','СБАЛАНС.','balanced','',player.power==='balanced'?'on':'')}${btn('power','ДВИГАТЕЛИ','engines','',player.power==='engines'?'on':'')}${btn('power','ЩИТЫ','shields','',player.power==='shields'?'on':'')}
 <span class="hint">${{balanced:'всё равномерно',engines:'+25% тяга, −30% щиты',shields:'+50% реген. щита, −20% тяга'}[player.power]}</span></div>
 <div class="sec-h">ХАРАКТЕРИСТИКИ «КЕСТРЕЛЬ»</div>
 <div class="row">Тяга: ${(player.thrust*(1+0.15*u.engine)*(player.power==='engines'?1.25:player.power==='shields'?0.8:1)).toFixed(2)} км/с² · Разворот: ${player.maxTurn.toFixed(1)} рад/с · Трюм: ${player.cargoCap} т</div>
 <div class="row">Подсистемы: Двигатель ${(player.sub.engine*100)|0}% · Оружие ${(player.sub.weapon*100)|0}% · Щитоген. ${(player.sub.shieldgen*100)|0}%</div>
 <div class="sec-h">МОДЕРНИЗАЦИЯ ${docked?'':'<span class="hint">(только на станции)</span>'}</div>
 <div class="row">Двигатель ур.${u.engine}/3 ${u.engine<3?btn('upgrade','+'+(800*(u.engine+1))+' кр','engine',!docked||player.credits<800*(u.engine+1)):'<span class="hint">МАКС</span>'}</div>
 <div class="row">Трюм ур.${u.cargo}/3 (+8т) ${u.cargo<3?btn('upgrade','+'+(1200*(u.cargo+1))+' кр','cargo',!docked||player.credits<1200*(u.cargo+1)):'<span class="hint">МАКС</span>'}</div>
 <div class="row">Щиты ур.${u.shield}/3 (+25) ${u.shield<3?btn('upgrade','+'+(1000*(u.shield+1))+' кр','shield',!docked||player.credits<1000*(u.shield+1)):'<span class="hint">МАКС</span>'}</div>
  <div class="sec-h">КОНСТРУКЦИЯ ${docked?'':'<span class="hint">(верфь на станции)</span>'}</div>
  ${renderShipSummary(docked)}`;
}

function renderShipSummary(docked){
  const hull=getHull(player.ship.hullId);
  if(!hull)return '<div class="hint">Корпус не найден</div>';
  const res=computeShipStats(hull,player.ship.fit);
  const s=res.stats;
  const fmtPct=(v)=>(v*100).toFixed(0)+'%';
  const ttx=[
    ['Масса', s.mass.toFixed(0)+' т'],
    ['Корпус', s.hullHP.toFixed(0)],
    ['Груз', s.cargoCap+' т'],
    ['Топливо', s.maxFuel.toFixed(0)],
    ['Тяга (осн)', s.thrust.toFixed(2)],
    ['Тяга (рев)', s.revThrust.toFixed(2)],
    ['Тяга (лат)', s.latThrust.toFixed(2)],
    ['Энергия', s.powerOut+'/'+s.powerUse],
    ['Аккум.', s.capMax.toFixed(0)],
    ['Теплоотвод', s.heatDiss.toFixed(1)],
    ['CPU', s.cpuMade+'/'+s.cpuUsed],
    ['Экипаж', s.crewCap+'/'+s.crewUse],
    ['Структура', s.structUse+'/'+s.structBudget],
    ['Щит', s.shield.toFixed(0)],
    ['Сигнатура', s.sigBase.toFixed(0)],
  ];
  let h=`<div class="hint">${hull.name} · tier ${hull.techTier} · ${hull.desc}</div>`;
  h+=`<div class="row" style="flex-wrap:wrap;gap:2px 10px">${ttx.map(([k,v])=>`<span class="hint">${k}:<b style="color:var(--acc)">${v}</b></span>`).join('')}</div>`;
  if(!res.ok)h+=`<div class="row" style="color:var(--bad)">${res.errors.map(e=>'⚠ '+e).join('<br>')}</div>`;
  if(docked)h+=`<div class="row">${btn('shipyard','ОТКРЫТЬ ВЕРФЬ','','','')}</div>`;
  return h;
}

function drawerNav(){
 const ap=_refs.autopilot;
 let h='<div class="sec-h">АВТОПИЛОТ</div>';
 h+=`<div class="row">${ap.mode?'Активен: '+_refs.apDesc()+' '+btn('apcancel','ОТМЕНА','','','danger'):'Не активен — выберите цель ниже или кликните ПКМ по карте'}</div>`;
 h+='<div class="sec-h">ТЕЛА СИСТЕМЫ</div>';
 h+=`<div class="row"><b style="color:${sys.star.color}">★ ${sys.name} ${sys.star.cls}</b><span class="sp"></span>${fmtDist(Math.hypot(player.x,player.y))}</div>`;
 for(const p of sys.planets){
  const d=Math.hypot(p.x-player.x,p.y-player.y);
  h+=`<div class="row">${p.name} <span class="hint">${planetTypeName(p.type)}</span><span class="sp"></span>${fmtDist(d)} ${btn('flyto','Лететь',p.id)} ${btn('orbit','Орбита',p.id)}</div>`;
 }
 h+='<div class="sec-h">СТАНЦИИ</div>';
 for(const s of sys.stations){
  const d=Math.hypot(s.x-player.x,s.y-player.y);
  h+=`<div class="row">${s.name} <span class="hint">${s.econName}</span><span class="sp"></span>${fmtDist(d)} ${btn('flyto','Лететь',s.id)} ${btn('apdock','Стыковка',s.id)}</div>`;
 }
 h+='<div class="sec-h">ГИПЕРПРЫЖОК <span class="hint">(топливо: '+Math.round(player.fuel)+'%)</span></div>';
 if(game.state==='HYPERSPACE')h+='<div class="row" style="color:var(--warn)">ЗАРЯДКА ГИПЕРПРИВОДА... '+game.hyperT.toFixed(1)+'с</div>';
 for(const n of game.neighbors){
  const cost=Math.round(n.dist*4.5);
  h+=`<div class="row">${n.id.split('>').pop().toUpperCase()} <span class="hint">${n.dist.toFixed(1)} св.лет</span><span class="sp"></span>−${cost}% топлива ${btn('jump','ПРЫЖОК',n.id,player.fuel<cost||game.state!=='FLIGHT')}</div>`;
 }
 h+=`<div class="row">${btn('zoomsys','Показать всю систему')}</div>`;
 return h;
}

function drawerWeapons(){
 return `
 <div class="sec-h">ГРУППЫ ОГНЯ</div>
 <div class="row">Импульсный лазер [J — огонь] <span class="sp"></span> ${player.armed?btn('arm','ВЗВЕДЕНО','','','on'):btn('arm','ПРЕДОХРАНИТЕЛЬ')}</div>
 <div class="row">Ракеты ×${player.missiles} [K — пуск по цели] <span class="hint">самонаведение, нужен захват цели</span></div>
 <div class="row">Горный лазер [M] <span class="sp"></span> ${player.mining?'<span style="color:var(--ok)">ВКЛ</span>':'<span class="hint">выкл</span>'} <span class="hint">разрушает астероиды в 3 км по курсу</span></div>
  <div class="sec-h">ЭНЕРГИЯ И ТЕПЛО</div>
  <div class="row">Аккумулятор <div class="bar" style="flex:1"><i id="enBar" style="width:${(capPct(player.reactor)*100).toFixed(0)}%;background:linear-gradient(90deg,#2a7fb0,#8fd8ff)"></i></div> <span class="val">${Math.round(player.reactor.capCur)}</span></div>
  <div class="row">Тепло <div class="bar" style="flex:1"><i style="width:${(heatPct(player.reactor)*100).toFixed(0)}%;background:linear-gradient(90deg,#5eba6a,#e8c84a,#ff4a2a)"></i></div> <span class="val">${Math.round(heatPct(player.reactor)*100)}%</span></div>
  <div class="hint">Лазер: 3.5 эн/выстрел · Ракета: 5 эн · Горный лазер: 6 эн/с. Перегрев блокирует оружие. Радиаторы — вкладка «Корабль» [C].</div>
 <div class="sec-h">СОВЕТ</div><div class="hint">ИИ противников использует упреждение (lead targeting). Уклоняйтесь рывками перпендикулярно курсу [Q/E].</div>`;
}

function drawerCargo(){
 let h=`<div class="row">Загрузка: ${_refs.cargoMass().toFixed(1)}/${player.cargoCap} т</div>`;
 h+='<div class="sec-h">ГРУЗЫ</div>';
 let any=false;
 for(const [g,q] of Object.entries(player.cargo)){
  if(q<=0)continue;any=true;const gd=GOODB[g];const ill=!gd.legal(sys);
  h+=`<div class="row">${gd.n} ×${q} (${(gd.mass*q).toFixed(1)}т) <span class="tag ${ill?'ill':'leg'}">${ill?'КОНТРАБАНДА':'легально'}</span><span class="sp"></span>${btn('jettison','Выбросить',g)}</div>`;
 }
 for(const mc of player.missionCargo){
  h+=`<div class="row">📦 Посылка → ${mc.destName} (${mc.qty}т) <span class="tag leg">МИССИЯ</span><span class="sp"></span>${btn('jettison','Выбросить (провал)','m'+mc.id)}</div>`;
 }
 if(!any&&!player.missionCargo.length)h+='<div class="hint">Трюм пуст. Купите товары на станции (вкладка «Торговля» при стыковке).</div>';
 return h;
}

function drawerTrade(){
 const st=player.dockStation;
 if(player.dockState!=='DOCKED'||!st)return '<div class="hint">Торговля доступна только при стыковке. Подлетите к станции и нажмите [Y] или «Стыковка».</div>';
 let h=`<div class="row"><b>${st.name}</b> · ${st.econName} · ${st.govName} <span class="sp"></span>Кредиты: <b style="color:var(--warn)">${fmt(player.credits)} кр</b></div>`;
 h+='<div class="sec-h">РЫНОК <span class="hint">(дефицит = выгодно продавать)</span></div>';
 for(const g of GOODS){
  const m=st.market[g.id];const price=g.base*m.mod;const buy=price*1.06,sell=price*0.94;
  const ill=!g.legal(sys);const have=player.cargo[g.id]||0;
  const demand=m.mod>1.15?'<span style="color:var(--ok)">дефицит</span>':m.mod<0.85?'<span style="color:var(--bad)">избыток</span>':'норма';
  h+=`<div class="row">${g.n} ${ill?'<span class="tag ill">ЗАПРЕЩЕНО</span>':''}<span class="sp"></span>
   покупка ${buy.toFixed(1)} ${btn('buy','+1',g.id,player.credits<buy||_refs.cargoMass()+g.mass>player.cargoCap)}${btn('buy10','+10',g.id,player.credits<buy*10||_refs.cargoMass()+g.mass*10>player.cargoCap)}
   продажа ${sell.toFixed(1)} ${btn('sell','−1',g.id,have<1)}${btn('sell10','−10',g.id,have<10)}
   <span style="width:70px;text-align:right">${demand}</span></div>`;
 }
 h+='<div class="sec-h">ОБСЛУЖИВАНИЕ</div>';
 h+=`<div class="row">${btn('refuel','Заправить ('+_refs.refuelCost().toFixed(0)+' кр)',_refs.refuelCost()>player.credits||player.fuel>99?'x':'')} ${btn('buymissile','Ракета +1 (150 кр)','',player.credits<150)} ${btn('repair','Ремонт и перезарядка ('+_refs.repairCost().toFixed(0)+' кр)','',player.credits<_refs.repairCost()||_refs.repairCost()<=0)}</div>`;
 h+=`<div class="row">${btn('shipyard','🔧 ВЕРФЬ — переоборудование','','','')}</div>`;
 return h;
}

function drawerComms(){
 let h='<div class="sec-h">МИССИИ</div>';
 const avail=_refs.getStationMissions(player.dockStation);
 if(player.dockState==='DOCKED'&&avail.length){
  for(const m of avail){
   h+=`<div class="row">${m.icon} <b>${m.title}</b><span class="sp"></span>${m.desc} <span style="color:var(--warn)">${m.reward} кр</span> ${btn('accept','ПРИНЯТЬ',m.idx)}</div>`;
  }
 }else h+='<div class="hint">Контракты доступны на доске объявлений станции при стыковке.</div>';
 if(missions.length){
  h+='<div class="sec-h">АКТИВНЫЕ КОНТРАКТЫ</div>';
  for(const m of missions){
   h+=`<div class="row">${m.icon} ${m.title}: ${m.desc} <span class="hint">осталось ${fmtTime(m.deadline-game.time)}</span><span class="sp"></span>${btn('abandon','ОТКАЗАТЬСЯ',m.id)}</div>`;
  }
 }
 if(game.wanted>0)h+=`<div class="row" style="color:var(--bad)">⚠ РОЗЫСК: ${game.wanted} ${player.dockState==='DOCKED'?btn('payfine','ОПЛАТИТЬ ШТРАФ ('+(game.wanted*50)+' кр)','',player.credits<game.wanted*50):'<span class="hint">— оплатите штраф на станции</span>'}</div>`;
 h+='<div class="sec-h">ЖУРНАЛ СВЯЗИ</div>';
 for(let i=logArr.length-1;i>=Math.max(0,logArr.length-40);i--){
  const l=logArr[i];h+=`<div class="row" style="color:${l.color}"><span class="hint">[${fmtClock(l.t)}]</span> [${l.tag}] ${l.msg}</div>`;
 }
 return h;
}

function drawerSystem(){
 const s=game.settings;
 return `
 <div class="sec-h">СИСТЕМА ${sys.name.toUpperCase()}</div>
 <div class="row">Правительство: ${sys.govName} · Безопасность: ${(sys.security*100)|0}% · Население: ${_refs.fmtPop(sys.population)}</div>
 <div class="row">Звезда: ${sys.star.cls} (${Math.round(sys.star.temp)} K) · Планет: ${sys.planets.length} · Пояса: ${sys.belts.length} · Станций: ${sys.stations.length}</div>
 <div class="sec-h">ВРЕМЯ</div>
 <div class="row">Сжатие: ${game.TS.map((t,i)=>btn('ts','×'+t,i,false,t===game.timeScale?'on':'')).join('')} <span class="hint">авто-ограничение у объектов</span></div>
 <div class="sec-h">НАСТРОЙКИ КАРТЫ</div>
 <div class="row">${btn('toggleset','Орбиты ['+(s.orbits?'ВКЛ':'ВЫКЛ')+']','orbits')} ${btn('toggleset','Подписи ['+(s.labels?'ВКЛ':'ВЫКЛ')+']','labels')} ${btn('toggleset','Сетка ['+(s.grid?'ВКЛ':'ВЫКЛ')+']','grid')} ${btn('toggleset','Тряска ['+(s.shake?'ВКЛ':'ВЫКЛ')+']','shake')} ${btn('toggleset','Звук ['+(s.sound?'ВКЛ':'ВЫКЛ')+']','sound')}</div>
 <div class="sec-h">ИГРА</div>
 <div class="row">${btn('save','СОХРАНИТЬ')} ${btn('load','ЗАГРУЗИТЬ')} ${btn('newgame','НОВАЯ ИГРА','','','danger')} ${btn('help','СПРАВКА [F1]')}</div>
  <div class="hint">Автосохранение: при стыковке, прыжке и каждые 3 минуты.</div>`;
}

function flyTo(o){const ap=_refs.autopilot;ap.mode='goto';ap.target=o;ap.point=null;toast('Автопилот: '+o.name,'ok',2);}
function showPlanetInfo(p){openTab('nav');toast(p.name+': '+planetTypeName(p.type)+', '+Math.round(p.temp)+' K, g='+p.g.toFixed(1)+' м/с², атмосфера: '+p.atm,'',6);}
function showStarInfo(){toast(sys.name+' '+sys.star.cls+': '+Math.round(sys.star.temp)+' K, масса '+(sys.star.mass/1.989e30).toFixed(2)+' M☉','',6);}
function showStationInfo(s){toast(s.name+': '+s.econName+', '+s.govName+', население '+_refs.fmtPop(s.population),'',6);}

function effectiveTS(){return Math.min(game.timeScale,allowedTS());}
function allowedTS(){
 let d=Infinity;
 for(const b of sys.planets){d=Math.min(d,Math.hypot(b.x-player.x,b.y-player.y)-b.radius);}
 d=Math.min(d,Math.hypot(player.x,player.y)-sys.star.radius);
 for(const s of sys.stations)d=Math.min(d,Math.hypot(s.x-player.x,s.y-player.y));
 for(const s of ships)if(s.hostile)d=Math.min(d,Math.hypot(s.x-player.x,s.y-player.y));
 if(d<40)return 1;if(d<400)return 10;if(d<4000)return 60;if(d<40000)return 600;return 3600;
}
function setTS(i){game.tsIdx=clamp(i,0,game.TS.length-1);game.timeScale=game.TS[game.tsIdx];Snd.click();}

function fmtClock(t){const s=Math.floor(t);return String(Math.floor(s%86400/3600)).padStart(2,'0')+':'+String(Math.floor(s%3600/60)).padStart(2,'0');}

let _refs={};
let _winToggle = null;
function setTabsRefs(refs){_refs=refs;}
function setWindowToggle(fn){_winToggle=fn;}

function initTabs(){
  // drawer-close no longer exists, handled by window controls
  document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{if(_winToggle)_winToggle(b.dataset.tab);});
  el('bFly').onclick=()=>{if(ui.target)flyTo(ui.target);};
  el('bOrbit').onclick=()=>{if(ui.target)_refs.apOrbit(ui.target);};
  el('bDock').onclick=()=>_refs.requestDock();
  el('bUndock').onclick=()=>_refs.undock();
  el('bAttack').onclick=()=>{if(ui.target){ui.attackMode=true;toast('Режим атаки: '+ui.target.name,'bad',3);}};
  el('bHail').onclick=()=>_refs.hailTarget();
  el('bScan').onclick=()=>_refs.scanTarget();
  el('bInfo').onclick=()=>{const o=ui.target;if(!o)return;if(o.kind==='planet')showPlanetInfo(o);else if(o.kind==='star')showStarInfo();else if(o.kind==='station')showStationInfo(o);else focusObject(o);};
  el('bp-collapse').onclick=()=>{document.body.classList.toggle('collapsed');el('bp-collapse').textContent=document.body.classList.contains('collapsed')?'▴':'▾';_refs.resize();};
}

export { TAB_TITLES, toggleTab, openTab, closeDrawer, handleAction, findObj, renderDrawer, flyTo, showPlanetInfo, showStarInfo, showStationInfo, effectiveTS, allowedTS, setTS, initTabs, setTabsRefs, setWindowToggle, drawerShip, drawerNav, drawerWeapons, drawerCargo, drawerTrade, drawerComms, drawerSystem };
