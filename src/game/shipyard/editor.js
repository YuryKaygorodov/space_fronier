import { player, computeZoomLimits } from '../../game/state.js';
import { getHull, listHulls } from '../../shipyard-core/hulls.js';
import { MODULES, getModule, effective, canFit, slotTypeLabel, CAT_LABELS } from '../../shipyard-core/catalog.js';
import { computeShipStats, applyShipToReactor } from '../../shipyard-core/stats.js';
import { toast, log } from '../../ui/toast.js';

let working = null;
let selectedSlotId = null;
let refs = { open: null, close: null, refresh: null, saveGame: null };

const BP_KEY = 'frontier2d_blueprints';
function readBP() { try { return JSON.parse(localStorage.getItem(BP_KEY) || '{}'); } catch (e) { return {}; } }
function writeBP(obj) { try { localStorage.setItem(BP_KEY, JSON.stringify(obj)); } catch (e) {} }
function listBlueprints() { return Object.keys(readBP()); }

export function setShipyardRefs(r) { Object.assign(refs, r); }

export function initWorking() {
  working = {
    hullId: player.ship.hullId,
    fit: { ...player.ship.fit },
    credits: player.credits,
  };
  selectedSlotId = null;
}

export function isShipyardActive() { return !!working; }

const btn = (act, label, id = '', dis = false, cls = '') =>
  `<button data-act="${act}" data-id="${id}" ${dis ? 'disabled' : ''} class="${cls}">${label}</button>`;

const TYPE_COLOR = { weapon: '#ffb454', external: '#7fd4ff', internal: '#7fe08a', software: '#c79bff' };

function fxSummary(mod) {
  const f = mod.effects || {};
  const parts = [];
  if (f.thrust) parts.push('тяга ' + f.thrust);
  if (f.power) parts.push('энергия ' + f.power);
  if (f.cap) parts.push('аккум ' + f.cap);
  if (f.dissip) parts.push('теплоотвод ' + f.dissip);
  if (f.cargo) parts.push('груз ' + f.cargo);
  if (f.fuel) parts.push('топливо ' + f.fuel);
  if (f.cpu) parts.push('CPU ' + f.cpu);
  if (f.crew) parts.push('экипаж ' + f.crew);
  if (f.hullHP) parts.push('корпус ' + f.hullHP);
  if (f.shield) parts.push('щит ' + f.shield);
  if (f.sensor) parts.push('сенсор ' + f.sensor);
  if (f.dmg) parts.push('урон ' + f.dmg);
  return parts.join(' · ') || '—';
}

function reqSummary(mod) {
  const r = mod.req || {};
  const parts = [];
  if (r.power) parts.push('пит ' + r.power);
  if (r.cpu) parts.push('CPU ' + r.cpu);
  if (r.crew) parts.push('экипаж ' + r.crew);
  if (r.structure) parts.push('структура ' + r.structure);
  return parts.length ? 'требует: ' + parts.join(', ') : '';
}

function slotConstraints(slot) {
  const c = [slotTypeLabel(slot.type)];
  if (slot.cat) c.push((CAT_LABELS[slot.cat] || slot.cat));
  if (slot.facing) c.push(slot.facing);
  if (slot.size) c.push(slot.size);
  if (slot.variant) c.push(slot.variant);
  return c.join(' · ');
}

function renderShipView(hull) {
  const markers = hull.slots.map(s => {
    const installed = working.fit[s.id];
    const col = TYPE_COLOR[s.type] || '#7fd4ff';
    const sel = selectedSlotId === s.id;
    const ring = sel ? `box-shadow:0 0 0 3px var(--bgp),0 0 0 5px ${col};` : '';
    const bg = installed ? col : 'rgba(0,0,0,.55)';
    return `<button data-act="sySelect" data-id="${s.id}" title="${s.id}: ${slotConstraints(s)}${installed ? ' · ' + getModule(installed).name : ''}" style="position:absolute;left:${(s.pos[0] * 100).toFixed(2)}%;top:${(s.pos[1] * 100).toFixed(2)}%;transform:translate(-50%,-50%);width:16px;height:16px;padding:0;border-radius:50%;border:2px solid ${col};background:${bg};cursor:pointer;${ring}"></button>`;
  }).join('');
  return `<div style="position:relative;border:1px solid var(--line);background:rgba(0,0,0,.35);aspect-ratio:${hull.bbox.w}/${hull.bbox.h};margin:4px 0 8px">
    <img src="/${hull.sprite}" alt="" style="display:block;width:100%;height:auto;pointer-events:none" onerror="this.style.display='none'">
    ${markers}
  </div>`;
}

function renderTTX(res) {
  const s = res.stats;
  const cell = (label, val, bad = false) =>
    `<span style="display:inline-block;min-width:74px;margin:1px 0;color:${bad ? 'var(--bad)' : 'var(--hint)'}">${label}:<b style="color:${bad ? 'var(--bad)' : 'var(--acc)'};margin-left:3px">${val}</b></span>`;
  const cpubad = s.cpuTotal < 0, pwr = s.powerOut < s.powerUse, crew = s.crewCap < s.crewUse, stru = s.structUse > s.structBudget;
  return `<div style="display:flex;flex-wrap:wrap;gap:2px 6px;padding:5px 7px;border:1px solid var(--line);background:rgba(0,0,0,.25);font-size:11px">
    ${cell('Масса', s.mass.toFixed(0) + 'т')}
    ${cell('Корпус', s.hullHP.toFixed(0))}
    ${cell('Груз', s.cargoCap + 'т')}
    ${cell('Топливо', s.maxFuel.toFixed(0))}
    ${cell('Тяга', s.thrust.toFixed(2))}
    ${cell('Рев', s.revThrust.toFixed(2))}
    ${cell('Лат', s.latThrust.toFixed(2))}
    ${cell('Энергия', s.powerOut + '/' + s.powerUse, pwr)}
    ${cell('Аккум', s.capMax.toFixed(0))}
    ${cell('Тепло', s.heatDiss.toFixed(1))}
    ${cell('CPU', s.cpuMade + '/' + s.cpuUsed, cpubad)}
    ${cell('Экипаж', s.crewCap + '/' + s.crewUse, crew)}
    ${cell('Структура', s.structUse + '/' + s.structBudget, stru)}
    ${cell('Щит', s.shield.toFixed(0))}
    ${cell('Сигнатура', s.sigBase.toFixed(0))}
  </div>
  ${res.ok ? '' : `<div style="color:var(--bad);margin-top:4px;font-size:11px">${res.errors.map(e => '⚠ ' + e).join('<br>')}</div>`}`;
}

function renderSlotGroups(hull) {
  const types = ['weapon', 'external', 'internal', 'software'];
  const titles = { weapon: 'ОРУЖЕЙНЫЕ', external: 'ВНЕШНИЕ', internal: 'ВНУТРЕННИЕ', software: 'ПРОГРАММНЫЕ' };
  let out = '';
  for (const t of types) {
    const slots = hull.slots.filter(s => s.type === t);
    if (!slots.length) continue;
    out += `<div class="sec-h" style="margin-top:6px">${titles[t]} <span class="hint">(${slots.length})</span></div>`;
    for (const s of slots) {
      const installed = working.fit[s.id];
      const sel = selectedSlotId === s.id;
      const bstyle = sel ? 'border-left:2px solid var(--acc);background:rgba(13,51,80,.55);padding-left:6px' : 'border-left:2px solid transparent;padding-left:8px';
      out += `<button class="row" data-act="sySelect" data-id="${s.id}" style="display:flex;width:100%;${bstyle};background:${sel ? 'rgba(13,51,80,.55)' : 'transparent'};border:0;border-left:2px solid ${sel ? 'var(--acc)' : 'transparent'};color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center">
        <b style="display:inline-block;width:26px;color:var(--acc)">${s.id}</b>
        <span class="hint" style="flex:1">${slotConstraints(s)}</span>
        ${installed ? `<span style="color:var(--ok)">${getModule(installed).name}</span>` : '<span class="hint">— пусто —</span>'}
      </button>`;
    }
  }
  return out;
}

function renderSlotPanel(hull, res) {
  if (!selectedSlotId) return '<div class="hint">Выберите слот на корабле или в списке, чтобы увидеть совместимые модули.</div>';
  const slot = hull.slots.find(s => s.id === selectedSlotId);
  if (!slot) return '<div class="hint">Слот не найден.</div>';
  const installed = working.fit[slot.id];
  const t = hull.techTier;
  let out = `<div class="sec-h">СЛОТ ${slot.id}</div>`;
  out += `<div class="hint">${slotConstraints(slot)}</div>`;
  if (installed) {
    const im = getModule(installed);
    const e = effective(im, t);
    out += `<div class="row" style="color:var(--ok)"><b>${im.name}</b> (T${im.techTier}) <span class="sp"></span> ${btn('syRemove', 'Снять (' + Math.round(e.cost * 0.5) + ')', slot.id, false, 'danger')}</div>`;
    out += `<div class="hint">${fxSummary(e)}${reqSummary(e) ? ' · ' + reqSummary(e) : ''}</div>`;
  }
  out += `<div class="sec-h" style="margin-top:4px">СОВМЕСТИМЫЕ МОДУЛИ</div>`;
  const compat = MODULES.filter(m => m.slotType === slot.type);
  if (!compat.length) out += '<div class="hint">Нет модулей этого типа.</div>';
  for (const m of compat) {
    const fits = canFit(m, slot, hull);
    const e = effective(m, t);
    const afford = working.credits >= e.cost;
    const here = installed === m.id;
    const dis = !fits || !afford || here;
    const col = fits ? 'var(--acc)' : 'var(--hint)';
    const tag = here ? '<span class="hint">уст.</span>' : (!fits ? '<span class="hint">не подходит</span>' : (!afford ? '<span class="hint">мало кредитов</span>' : ''));
    out += `<div class="row" style="align-items:center;opacity:${fits ? 1 : 0.5}">
      <div style="flex:1">
        <div><b style="color:${col}">${m.name}</b> <span class="hint">T${m.techTier} · ${e.mass.toFixed(1)}т · ${e.cost}кр</span></div>
        <div class="hint" style="margin-top:-1px">${fxSummary(e)}${reqSummary(e) ? ' · ' + reqSummary(e) : ''} — ${m.desc}</div>
      </div>
      ${btn('syInstall', here ? '—' : 'Уст.', slot.id + ':' + m.id, dis)}
      <span style="width:78px;text-align:right;font-size:10px">${tag}</span>
    </div>`;
  }
  return out;
}

function renderBlueprints() {
  const names = listBlueprints();
  let out = '<div class="sec-h" style="margin-top:6px">ЧЕРТЕЖИ</div>';
  out += `<div class="row">${btn('syBpSave', 'Сохранить сборку как...')}</div>`;
  if (!names.length) out += '<div class="hint">Нет сохранённых чертежей.</div>';
  for (const n of names) {
    const bp = readBP()[n];
    out += `<div class="row"><b style="color:var(--acc)">${n}</b> <span class="hint">${bp?.hullId || '?'}</span><span class="sp"></span>${btn('syBpLoad', 'Загрузить', n)} ${btn('syBpDel', 'Удалить', n, false, 'danger')}</div>`;
  }
  return out;
}

export function renderShipyard() {
  if (!working) initWorking();
  const hull = getHull(working.hullId);
  if (!hull) return '<div class="hint">Корпус не найден.</div>';
  const res = computeShipStats(hull, working.fit);
  const hullList = listHulls().map(h =>
    `<button data-act="syHull" data-id="${h.id}" class="${h.id === working.hullId ? 'on' : ''}" ${h.id === working.hullId ? 'disabled' : ''}>${h.name}</button>`
  ).join(' ');
  return `
  <div class="row" style="align-items:center">
    <b style="color:var(--acc)">${hull.name}</b> <span class="hint">tier ${hull.techTier}</span>
    <span class="sp"></span>
    <span class="hint">кредиты: <b style="color:var(--warn)">${Math.round(working.credits)}</b></span>
  </div>
  <div class="row" style="font-size:11px">Корпус: ${hullList}</div>
  ${renderShipView(hull)}
  ${renderTTX(res)}
  <div class="row" style="margin-top:6px;gap:6px">
    ${btn('syApply', 'ПРИМЕНИТЬ', '', !res.ok, 'on')}
    ${btn('syCancel', 'Отмена')}
  </div>
  ${renderBlueprints()}
  ${renderSlotPanel(hull, res)}
  ${renderSlotGroups(hull)}
  <div class="hint" style="margin-top:6px">${hull.desc}</div>`;
}

function switchHull(hullId) {
  const newHull = getHull(hullId);
  if (!newHull) return;
  const oldFit = working.fit;
  const newFit = {};
  for (const slot of newHull.slots) {
    const mid = oldFit[slot.id];
    if (mid) {
      const mod = getModule(mid);
      if (mod && canFit(mod, slot, newHull)) newFit[slot.id] = mid;
    }
  }
  working.hullId = hullId;
  working.fit = newFit;
  selectedSlotId = null;
  toast('Корпус: ' + newHull.name, 'ok', 2);
}

export function syAction(act, id) {
  if (!working) initWorking();
  const hull = getHull(working.hullId);
  switch (act) {
    case 'sySelect':
      selectedSlotId = (selectedSlotId === id) ? null : id;
      break;
    case 'syInstall': {
      if (!hull) break;
      const sep = id.indexOf(':');
      const slotId = id.slice(0, sep), modId = id.slice(sep + 1);
      const slot = hull.slots.find(s => s.id === slotId);
      const mod = getModule(modId);
      if (!slot || !mod) break;
      if (!canFit(mod, slot, hull)) { toast('Модуль не подходит в слот ' + slotId, 'warn', 3); break; }
      const cost = effective(mod, hull.techTier).cost;
      if (working.credits < cost) { toast('Недостаточно кредитов', 'warn', 2); break; }
      working.fit[slotId] = modId;
      working.credits -= cost;
      toast('Установлен: ' + mod.name, 'ok', 2);
      break;
    }
    case 'syRemove': {
      if (!hull) break;
      const mid = working.fit[id];
      if (!mid) break;
      const mod = getModule(mid);
      const refund = Math.round(effective(mod, hull.techTier).cost * 0.5);
      delete working.fit[id];
      working.credits += refund;
      toast('Снят: ' + mod.name + ' (возврат ' + refund + ' кр)', 'ok', 2);
      break;
    }
    case 'syHull':
      switchHull(id);
      break;
    case 'syBpSave': {
      const name = prompt('Имя чертежа:');
      if (!name) break;
      const store = readBP();
      store[name] = { hullId: working.hullId, fit: { ...working.fit } };
      writeBP(store);
      toast('Чертёж сохранён: ' + name, 'ok', 2);
      break;
    }
    case 'syBpLoad': {
      const bp = readBP()[id];
      if (!bp) break;
      const bh = getHull(bp.hullId);
      if (!bh) { toast('Корпус чертежа не найден: ' + bp.hullId, 'warn', 3); break; }
      working = { hullId: bp.hullId, fit: { ...bp.fit }, credits: player.credits };
      selectedSlotId = null;
      toast('Загружен чертёж: ' + id, 'ok', 2);
      break;
    }
    case 'syBpDel': {
      if (!confirm('Удалить чертёж "' + id + '"?')) break;
      const store = readBP();
      delete store[id];
      writeBP(store);
      toast('Чертёж удалён', 'ok', 2);
      break;
    }
    case 'syApply': {
      if (!hull) break;
      const res = computeShipStats(hull, working.fit);
      if (!res.ok) { toast('Сборка невалидна: ' + res.errors[0], 'warn', 3); break; }
      player.ship.hullId = working.hullId;
      player.ship.fit = { ...working.fit };
      player.credits = working.credits;
      applyShipToReactor(player, hull);
      computeZoomLimits();
      log('ВЕРФЬ', 'Применена сборка: ' + hull.name, '#7fe08a');
      toast('Сборка применена', 'ok', 2);
      if (refs.saveGame) refs.saveGame(false);
      working = null;
      if (refs.close) refs.close();
      break;
    }
    case 'syCancel':
      working = null;
      selectedSlotId = null;
      if (refs.close) refs.close();
      break;
  }
}
