import { clamp } from '../../core/utils.js';

export function createReactor(cfg = {}) {
  return {
    output: cfg.output ?? 12,
    capMax: cfg.capMax ?? 100,
    capCur: cfg.capCur ?? 100,
    capRegen: cfg.capRegen ?? 8,
    heatMax: cfg.heatMax ?? 100,
    heatCur: cfg.heatCur ?? 0,
    radPassive: cfg.radPassive ?? 1.2,
    radActive: cfg.radActive ?? 6,
    radiatorsOpen: false,
    overheat: false,
    sigBase: cfg.sigBase ?? 25,
  };
}

export function drawCap(r, amount) {
  if (r.overheat) return false;
  if (r.capCur < amount) return false;
  r.capCur -= amount;
  return true;
}

export function pushHeat(r, amount) {
  r.heatCur = clamp(r.heatCur + amount, 0, r.heatMax);
  if (r.heatCur >= r.heatMax) r.overheat = true;
  return r.overheat;
}

export function updateReactor(r, load, dt) {
  const net = r.output - Math.max(0, load);
  r.capCur = clamp(r.capCur + net * dt, 0, r.capMax);
  const heatIn = (0.6 + Math.max(0, load) * 0.05) * dt;
  const rad = r.radiatorsOpen ? r.radActive : r.radPassive;
  r.heatCur = clamp(r.heatCur + heatIn - rad * dt, 0, r.heatMax);
  if (r.heatCur >= r.heatMax) r.overheat = true;
  else if (r.overheat && r.heatCur < r.heatMax * 0.7) r.overheat = false;
}

export function signature(r, bonus = 0) {
  const heatSig = (r.heatCur / r.heatMax) * 40;
  const radSig = r.radiatorsOpen ? 15 : 0;
  return r.sigBase + heatSig + radSig + bonus;
}

export function heatPct(r) { return r.heatCur / r.heatMax; }
export function capPct(r) { return r.capCur / r.capMax; }
