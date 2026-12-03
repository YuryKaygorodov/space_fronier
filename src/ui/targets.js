import { clamp } from '../core/utils.js';
import { player, sys, game, ui, camera, ships, W, H } from '../game/state.js';
import { Snd } from '../core/audio.js';

let _updateTargetBox = null;
export function setUpdateTargetBox(fn) { _updateTargetBox = fn; }

let _activeAst = [];
export function setActiveAstRef(ref) { _activeAst = ref; }

export function pickables() {
  if (!sys) return [];
  const arr = [sys.star, ...sys.planets, ...sys.stations, ...ships];
  if (camera.scale > 0.02) arr.push(..._activeAst);
  return arr;
}

export function pickAt(sx, sy) {
  let best = null, bd = 1e9;
  for (const o of pickables()) {
    const p = camera.w2s(o.x, o.y);
    const sr = (o.radius || 0.01) * camera.scale;
    const thr = Math.max(13, sr + 8);
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d < thr && d < bd) { bd = d; best = o; }
  }
  return best;
}

export function selectObject(o) {
  ui.target = o; ui.selected = o;
  if (o) Snd.click();
  if (_updateTargetBox) _updateTargetBox();
}

export function cycleTarget(dir) {
  const list = [...sys.stations, ...ships, ...sys.planets];
  if (!list.length) return;
  let i = list.indexOf(ui.target);
  i = (i + dir + list.length) % list.length;
  selectObject(list[i]);
}

export function focusObject(o) {
  camera.x = o.x; camera.y = o.y; ui.follow = false;
  const fit = Math.min(W, H) / ((o.radius || 1) * 8);
  camera.scale = clamp(fit, camera.minScale, camera.maxScale);
}

export function objFactionColor(o) {
  if (o.kind === 'star') return '#ffd75e';
  if (o.kind === 'planet') return '#9fd8ff';
  if (o.kind === 'station') return '#ce93d8';
  if (o.kind === 'asteroid') return '#8d6e63';
  if (o.kind === 'pod') return '#7fe08a';
  if (o.kind === 'ship') {
    if (o.type === 'police') return '#ffd54f';
    if (o.type === 'pirate') return game.settings.colorblind ? '#ff9040' : '#ef5350';
    return '#4fc3f7';
  }
  return '#fff';
}
