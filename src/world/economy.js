import { clamp } from '../core/utils.js';
import { GOODB } from '../data/goods.js';
import { player, pods, sys, game, missions, bountyPending, setMissions, setBountyPending } from '../game/state.js';
import { Snd } from '../core/audio.js';

export function cargoMass() {
  let m = 0;
  for (const [g, q] of Object.entries(player.cargo)) m += (GOODB[g] ? GOODB[g].mass : 1) * q;
  for (const mc of player.missionCargo) m += mc.qty;
  return m;
}

export function stationPrice(st, g, dir) {
  const p = GOODB[g].base * st.market[g].mod;
  return dir === 'buy' ? p * 1.06 : p * 0.94;
}

export function buyGood(g, q, log, toast) {
  const st = player.dockStation;
  if (!st) return;
  const cost = stationPrice(st, g, 'buy') * q;
  if (player.credits < cost || cargoMass() + GOODB[g].mass * q > player.cargoCap) return;
  player.credits -= cost;
  player.cargo[g] = (player.cargo[g] || 0) + q;
  st.market[g].mod = clamp(st.market[g].mod * (1 + 0.012 * q), 0.45, 2.1);
  log('ТОРГОВЛЯ', 'Куплено: ' + GOODB[g].n + ' ×' + q + ' за ' + cost.toFixed(0) + ' кр', '#7fd4ff');
  Snd.click();
}

export function sellGood(g, q, log, toast) {
  const st = player.dockStation;
  if (!st) return;
  q = Math.min(q, player.cargo[g] || 0);
  if (q <= 0) return;
  const gain = stationPrice(st, g, 'sell') * q;
  player.credits += gain;
  player.cargo[g] -= q;
  if (player.cargo[g] <= 0) delete player.cargo[g];
  st.market[g].mod = clamp(st.market[g].mod * (1 - 0.012 * q), 0.45, 2.1);
  log('ТОРГОВЛЯ', 'Продано: ' + GOODB[g].n + ' ×' + q + ' за ' + gain.toFixed(0) + ' кр', '#7fe08a');
  Snd.beep();
}

export function jettison(id, toast) {
  if (id[0] === 'm') {
    const mid = +id.slice(1);
    const m = missions.find(x => x.id === mid);
    if (m) {
      setMissions(missions.filter(x => x !== m));
      player.missionCargo = player.missionCargo.filter(mc => mc.id !== mid);
      log('МИССИЯ', 'Контракт «' + m.title + '» провален — груз выброшен.', '#ff5f5f');
      toast('Миссия провалена', 'bad', 3);
    }
    return;
  }
  const q = player.cargo[id] || 0;
  if (q <= 0) return;
  delete player.cargo[id];
  pods.push({
    kind: 'pod', id: 'pod' + Math.random(),
    x: player.x, y: player.y, vx: player.vx, vy: player.vy,
    good: id, qty: q, life: 300, radius: 0.008, name: 'Контейнер',
  });
  toast('Выброшено: ' + GOODB[id].n + ' ×' + q, 'warn', 2);
}

export function refuelCost() { return (100 - player.fuel) * 1.2; }

export function refuel(log) {
  const st = player.dockStation;
  if (!st) return;
  const c = refuelCost();
  if (player.credits < c) return;
  player.credits -= c;
  player.fuel = 100;
  log('СТАНЦИЯ', 'Заправка: −' + c.toFixed(0) + ' кр', '#7fd4ff');
}

export function repairCost() {
  return (100 - player.hull) * 8 + (player.maxShield - player.shield) * 2
    + ((3 - player.sub.engine - player.sub.weapon - player.sub.shieldgen) * 150);
}

export function repairAll(log, toast) {
  const st = player.dockStation;
  if (!st) return;
  const c = repairCost();
  if (player.credits < c || c <= 0) return;
  player.credits -= c;
  player.hull = 100;
  player.shield = player.maxShield;
  player.sub = { engine: 1, weapon: 1, shieldgen: 1 };
  log('СТАНЦИЯ', 'Ремонт завершён: −' + c.toFixed(0) + ' кр', '#7fe08a');
  toast('Корабль отремонтирован', 'ok', 3);
}

export function buyMissile() {
  if (player.credits < 150) return;
  player.credits -= 150;
  player.missiles++;
}

export function buyUpgrade(k, toast) {
  const cost = { engine: 800, cargo: 1200, shield: 1000 }[k] * (player.upgrades[k] + 1);
  if (player.credits < cost || player.upgrades[k] >= 3) return;
  player.credits -= cost;
  player.upgrades[k]++;
  if (k === 'cargo') player.cargoCap += 8;
  if (k === 'shield') { player.maxShield += 25; player.shield = player.maxShield; }
  toast('Установлено: ' + { engine: 'двигатель', cargo: 'трюм', shield: 'щиты' }[k] + ' ур.' + player.upgrades[k], 'ok', 3);
}

export function payFine(log, toast) {
  if (player.credits < game.wanted * 50) return;
  player.credits -= game.wanted * 50;
  log('СТАНЦИЯ', 'Штраф оплачен: −' + (game.wanted * 50) + ' кр. Розыск снят.', '#7fe08a');
  game.wanted = 0;
  toast('Розыск снят', 'ok', 3);
}
