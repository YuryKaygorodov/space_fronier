import{player,ui,game}from'./state.js';
import{HAILS}from'../data/factions.js';
import{Snd}from'../core/audio.js';
import{fmtDist}from'../core/utils.js';
import{toast,log}from'../ui/toast.js';

function shipTypeName(t){return{trader:'Торговец',police:'Полиция',pirate:'Пират'}[t]||t;}
function objFactionColor(o){
 if(o.kind==='star')return '#ffd75e';
 if(o.kind==='planet')return '#9fd8ff';
 if(o.kind==='station')return '#ce93d8';
 if(o.kind==='asteroid')return '#8d6e63';
 if(o.kind==='pod')return '#7fe08a';
 if(o.kind==='ship'){if(o.type==='police')return '#ffd54f';if(o.type==='pirate')return game.settings.colorblind?'#ff9040':'#ef5350';return '#4fc3f7';}
 return '#fff';
}

export function hailTarget(){
 const o=ui.target;
 if(!o||!(o.kind==='ship'||o.kind==='station')){toast('Некого вызывать','warn',2);return;}
 const pool=o.kind==='station'?HAILS.station:HAILS[o.type]||HAILS.trader;
 const msg=pool[(Math.random()*pool.length)|0];
 log(o.kind==='station'?'СТАНЦИЯ':shipTypeName(o.type).toUpperCase(),(o.name?o.name+': ':'')+msg,objFactionColor(o));
 toast('['+(o.name||'')+'] '+msg,'',4);Snd.beep();
}
export function scanTarget(){
 const o=ui.target;
 if(!o||o.kind!=='ship'){toast('Цель для сканирования: корабль','warn',2);return;}
 if(player.scanCd>0){toast('Сканер перезаряжается...','warn',2);return;}
 const d=Math.hypot(o.x-player.x,o.y-player.y);
 if(d>80){toast('Слишком далеко для сканирования ('+fmtDist(d)+')','warn',2);return;}
 player.scanCd=5;
 ui.scanned.add(o.id);
 log('СКАНЕР',o.name+' — '+shipTypeName(o.type)+', груз: '+o.cargoManifest,'#7fd4ff');
 toast('Скан: '+o.cargoManifest,'',4);Snd.beep();
 if(o.type==='pirate')o.hostile=true;
}
