import { el, clamp, fmtDist } from '../core/utils.js';
import { player, sys, ui, camera, W, H, game } from '../game/state.js';
import { GOODB } from '../data/goods.js';
import { pickAt } from './targets.js';

export function planetTypeName(t) {
  return { hot: 'Раскалённая', rocky: 'Скалистая', terran: 'Землеподобная', ice: 'Ледяная', frozen: 'Замёрзшая', gas_warm: 'Газовый гигант', gas_cold: 'Ледяной гигант' }[t] || t;
}

export function shipTypeName(t) {
  return { trader: 'Торговец', police: 'Полиция', pirate: 'Пират' }[t] || t;
}

export function astCompName(c) {
  return { iron: 'Железо', silicate: 'Силикаты', carbon: 'Углерод', gold: 'Драгметаллы', ice: 'Лёд' }[c] || c;
}

let ttT = 0;
let mouse = { drag: false };

export function setMouseRef(ref) { mouse = ref; }

export function tooltipCheck(sx, sy) {
  const now = performance.now();
  if (now - ttT < 40) return; ttT = now;
  if (mouse.drag || sx > W - 230 && sy > H - 420) {
    el('tooltip').classList.add('hidden'); ui.hover = null; return;
  }
  const o = pickAt(sx, sy); ui.hover = o;
  const tt = el('tooltip');
  if (!o) { tt.classList.add('hidden'); return; }
  let html = '<b>' + (o.name || 'Объект') + '</b><br>';
  if (o.kind === 'planet') {
    html += 'Планета · ' + planetTypeName(o.type) + '<br>Температура: ' + Math.round(o.temp) + ' K<br>Гравитация: ' + o.g.toFixed(1) + ' м/с²<br>Атмосфера: ' + o.atm;
  } else if (o.kind === 'star') {
    html += 'Звезда класса ' + o.cls + ' · ' + Math.round(o.temp) + ' K';
  } else if (o.kind === 'station') {
    html += 'Станция · ' + o.econName + '<br>' + o.govName;
  } else if (o.kind === 'ship') {
    html += shipTypeName(o.type);
    if (ui.scanned.has(o.id) && o.cargoManifest) html += '<br>Груз: ' + o.cargoManifest;
  } else if (o.kind === 'asteroid') {
    html += 'Астероид · ' + astCompName(o.comp) + '<br>Размер: ' + Math.round(o.size * 1000) + ' м';
  } else if (o.kind === 'pod') {
    html += 'Контейнер: ' + GOODB[o.good].n + ' ×' + o.qty;
  }
  html += '<br><span style="opacity:.6">' + fmtDist(Math.hypot(o.x - player.x, o.y - player.y)) + '</span>';
  tt.innerHTML = html;
  tt.style.left = clamp(sx + 16, 0, W - 270) + 'px';
  tt.style.top = clamp(sy + 14, 0, H - 160) + 'px';
  tt.classList.remove('hidden');
}
