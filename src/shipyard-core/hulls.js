import { SLOT_TYPES, SLOT_SIZES, FACINGS } from './catalog.js';

const HULLS = new Map();

const sizesOk = (s) => SLOT_SIZES.includes(s.size);
const facingOk = (f) => FACINGS.includes(f);

function validateHull(raw, file) {
  const errs = [];
  const need = ['id', 'name', 'bbox', 'slots', 'base'];
  for (const k of need) if (raw[k] === undefined) errs.push(`нет поля "${k}"`);
  if (errs.length) return errs;
  if (raw.sprite !== undefined && typeof raw.sprite !== 'string') errs.push('sprite — строка (путь к PNG)');

  if (typeof raw.bbox.w !== 'number' || typeof raw.bbox.h !== 'number') errs.push('bbox.w/h должны быть числами');
  if (!Array.isArray(raw.slots) || raw.slots.length === 0) errs.push('slots — непустой массив');

  const seen = new Set();
  for (const s of (raw.slots || [])) {
    if (!s.id) errs.push('слот без id');
    if (seen.has(s.id)) errs.push('дубликат id слота ' + s.id);
    seen.add(s.id);
    if (!SLOT_TYPES.includes(s.type)) errs.push(`слот ${s.id}: неверный type "${s.type}"`);
    if (!Array.isArray(s.pos) || s.pos.length !== 2) errs.push(`слот ${s.id}: pos должен быть [x,y] (нормализованы)`);
    else { if (s.pos[0] < 0 || s.pos[0] > 1 || s.pos[1] < 0 || s.pos[1] > 1) errs.push(`слот ${s.id}: pos вне [0..1]`); }
    if (s.size !== undefined && !sizesOk(s)) errs.push(`слот ${s.id}: неверный size "${s.size}"`);
    if (s.facing !== undefined && !facingOk(s.facing)) errs.push(`слот ${s.id}: неверный facing "${s.facing}"`);
  }
  const b = raw.base || {};
  for (const k of ['mass', 'hullHP', 'structureBudget', 'cargoBase', 'fuelBase', 'sigBase', 'crewMin'])
    if (typeof b[k] !== 'number') errs.push(`base.${k} должен быть числом`);
  if (typeof raw.cost !== 'number') errs.push('cost должен быть числом');
  if (raw.techTier !== undefined && (typeof raw.techTier !== 'number' || raw.techTier < 1)) errs.push('techTier — число >= 1');
  if (raw.outline !== undefined && raw.outline !== null) {
    if (!Array.isArray(raw.outline)) errs.push('outline должен быть массивом точек [x,y]');
    else for (let i = 0; i < raw.outline.length; i++) {
      const p = raw.outline[i];
      if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'number' || typeof p[1] !== 'number' || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) {
        errs.push('outline[' + i + '] должен быть [x,y] в [0..1]'); break;
      }
    }
  }
  return errs;
}

function normalizeHull(raw) {
  return {
    id: raw.id, name: raw.name, role: raw.role || 'multirole',
    techTier: raw.techTier || 1, sprite: raw.sprite, bbox: raw.bbox, slots: raw.slots,
    base: raw.base, cost: raw.cost || 0, desc: raw.desc || '',
    outline: Array.isArray(raw.outline) ? raw.outline : null,
  };
}

let glob = {};
try { glob = import.meta.glob('../data/ships/*.json', { eager: true }); } catch (e) {}
for (const [path, mod] of Object.entries(glob)) {
  const fname = path.split('/').pop();
  if (fname.startsWith('_')) continue;
    const raw = mod.default;
    if (!raw) continue;
    if (!raw.sprite) raw.sprite = 'ships/' + fname.replace(/\.json$/, '') + '.png';
    const errs = validateHull(raw, fname);
  if (errs.length) {
    console.error('[shipyard] ошибка в JSON корпуса ' + fname + ':', errs.join('; '));
    continue;
  }
  HULLS.set(raw.id, normalizeHull(raw));
}

export function getHull(id) { return HULLS.get(id); }
export function listHulls() { return [...HULLS.values()]; }
export function hullIds() { return [...HULLS.keys()]; }

export function debugPrintHulls() {
  console.log('[shipyard] Корпуса: ' + HULLS.size);
  for (const h of HULLS.values()) {
    console.log('  ' + h.id + ' "' + h.name + '" tier' + h.techTier + ' · ' + h.slots.length + ' слотов · bbox ' + h.bbox.w + '×' + h.bbox.h + ' м · структура ' + h.base.structureBudget);
  }
}
