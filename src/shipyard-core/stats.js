import { getModule, effective } from './catalog.js';

export function statLine(m, s, hullTier) {
  const e = effective(m, hullTier);
  return e;
}

export function computeShipStats(hull, fit) {
  if (!hull) return { ok: false, errors: ['Нет корпуса'], stats: null, fitTotals: null };
  fit = fit || {};
  const t = hull.techTier || 1;
  const b = hull.base;

  let mass = b.mass, hullHP = b.hullHP, cargo = b.cargoBase, fuel = b.fuelBase;
  let thrust = 0, revThrust = 0, latThrust = 0;
  let powerOut = 0, powerUse = 0, capMax = 0, heatDiss = 0, cpuMake = 0, cpuUse = 0, crewCap = 0, crewUse = 0;
  let structUse = 0, sig = b.sigBase, shield = (b.shieldBase || 0), cost = hull.cost || 0;
  let hasReactor = false, hasAftThruster = false;
  const errors = [];

  for (const slot of hull.slots) {
    const mid = fit[slot.id];
    if (!mid) continue;
    const mod = getModule(mid);
    if (!mod) { errors.push('Неизвестный модуль "' + mid + '" в слоте ' + slot.id); continue; }
    const e = effective(mod, t);
    const fx = e.effects || {};
    const rq = e.req || {};
    mass += e.mass;
    cost += e.cost;
    if (fx.hullHP) hullHP += fx.hullHP;
    if (fx.cargo) cargo += fx.cargo;
    if (fx.fuel) fuel += fx.fuel;
    if (fx.power) powerOut += fx.power;
    if (fx.cap) capMax += fx.cap;
    if (fx.dissip) heatDiss += fx.dissip;
    if (fx.cpu) cpuMake += fx.cpu;
    if (fx.crew) crewCap += fx.crew;
    if (fx.shield) shield += fx.shield;
    if (fx.sensor) sig = Math.max(1, sig - (fx.sensor * 0.2));
    powerUse += rq.power || 0;
    cpuUse += rq.cpu || 0;
    crewUse += rq.crew || 0;
    if (slot.type === 'internal' && (mod.cat === 'armor' || mod.cat === 'hullplating')) structUse += rq.structure || 0;
    if (mod.cat === 'reactor') hasReactor = true;
    if (mod.cat === 'thruster' && slot.facing === 'aft') { thrust += fx.thrust || 0; hasAftThruster = true; }
    else if (mod.cat === 'thruster' && slot.facing === 'fore') revThrust += fx.thrust || 0;
    else if (mod.cat === 'thruster' && (slot.facing === 'port' || slot.facing === 'starboard')) latThrust += fx.thrust || 0;
  }

  const cpuTotal = cpuMake - cpuUse;
  if (cpuTotal < 0) errors.push('Перегруз CPU: использовано ' + cpuUse + ', доступно ' + cpuMake);
  if (powerOut < powerUse) errors.push('Недостаточно мощности реактора: ' + powerUse + '/' + powerOut + ' МДж/с');
  if (crewCap < crewUse) errors.push('Не хватает экипажа: нужно ' + crewUse + ', есть ' + crewCap);
  if (structUse > b.structureBudget) errors.push('Перегруз структуры: ' + structUse + '/' + b.structureBudget);
  if (!hasReactor) errors.push('Нет реактора');
  if (!hasAftThruster) errors.push('Нет маршевого (aft) двигателя');

  const massWarn = mass > (b.mass * 2.2);
  if (massWarn) errors.push('Перегруз массы: ' + mass.toFixed(1) + ' т (разумный максимум ~' + (b.mass * 2.2).toFixed(0) + ')');

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      mass, hullHP, cargoCap: cargo, maxFuel: fuel,
      thrust, revThrust, latThrust,
      powerOut, powerUse, capMax, heatDiss,
      cpuTotal, cpuUsed: cpuUse, cpuMade: cpuMake,
      crewCap, crewUse,
      structUse, structBudget: b.structureBudget, sigBase: sig, shield,
      capRegen: Math.max(capMax * 0.08, 4),
    },
    fitTotals: { mass, power: powerOut, cpuUsed: cpuUse, cpuMade: cpuMake, crew: crewCap, structure: structUse, cost },
  };
}

export function applyShipToReactor(player, hull) {
  const ship = player.ship;
  if (!ship || !ship.hullId) return { ok: false, errors: ['У игрока нет корпуса ship.hullId'] };
  if (!hull) return { ok: false, errors: ['Не передан корпус в applyShipToReactor'] };
  const res = computeShipStats(hull, ship.fit || {});
  const s = res.stats;
  player.mass = s.mass;
  player.maxHull = s.hullHP;
  if (player.hull > player.maxHull) player.hull = player.maxHull;
  player.maxShield = s.shield;
  if (player.shield > player.maxShield) player.shield = player.maxShield;
  player.cargoCap = s.cargoCap;
  player.maxFuel = s.maxFuel;
  player.thrust = s.thrust;
  player.revThrust = s.revThrust;
  player.latThrust = s.latThrust;
  player.sig = s.sigBase;
  // Размер/спрайт корпуса из bbox (метры). World-единицы = км (см. drawScaleBar).
  player.shipW = hull.bbox.w;   // ширина (beam), м
  player.shipH = hull.bbox.h;   // длина (нос↔корма), м
  player.sprite = hull.sprite;  // путь к PNG (nose-up)
  player.radius = Math.max(hull.bbox.w, hull.bbox.h) / 2 / 1000; // км, прокси коллизий до outline
  const r = player.reactor;
  r.output = s.powerOut;
  r.capMax = Math.max(s.capMax, 0);
  r.capRegen = s.capRegen;
  r.radPassive = s.heatDiss * 0.4;
  r.radActive = s.heatDiss;
  r.sigBase = s.sigBase;
  if (r.capCur > r.capMax) r.capCur = r.capMax;
  return res;
}
