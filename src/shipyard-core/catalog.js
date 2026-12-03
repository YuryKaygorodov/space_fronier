export const SLOT_TYPES = ['weapon', 'external', 'internal', 'software'];
export const SLOT_SIZES = ['small', 'medium', 'large'];
export const FACINGS = ['aft', 'fore', 'port', 'starboard', 'omni'];

export const CAT_LABELS = {
  thruster: 'Двигатели',
  reactor: 'Реакторы',
  capacitor: 'Аккумуляторы',
  radiator: 'Радиаторы',
  cooler: 'Охладители',
  cargo: 'Грузовые отсеки',
  fueltank: 'Топливные баки',
  crew: 'Экипаж',
  cpu: 'Процессоры',
  armor: 'Броня',
  hullplating: 'Обшивка',
  shieldgen: 'Генераторы щита',
  sensor: 'Сенсоры',
  laser: 'Лазеры',
  mininglaser: 'Горные лазеры',
  missilelauncher: 'Ракетные установки',
  cannon: 'Пушки',
};

export const MODULES = [
  {
    id: 'thruster-aft-t1', name: 'Маршевый двигатель T1', cat: 'thruster', techTier: 1,
    slotType: 'external', facing: 'aft', size: 2, mass: 4, cost: 1500,
    effects: { thrust: 0.50 }, req: { power: 2, cpu: 1, crew: 0, structure: 0 },
    desc: 'Основная тяга (aft). Ходовой двигатель корабля.',
  },
  {
    id: 'thruster-aft-t2', name: 'Маршевый двигатель T2', cat: 'thruster', techTier: 2,
    slotType: 'external', facing: 'aft', size: 2, mass: 4, cost: 1500,
    effects: { thrust: 0.50 }, req: { power: 2, cpu: 1, crew: 0, structure: 0 },
    desc: 'Усиленный маршевый двигатель: та же тяга, легче и компактнее.',
  },
  {
    id: 'thruster-aft-t3', name: 'Маршевый двигатель T3', cat: 'thruster', techTier: 3,
    slotType: 'external', facing: 'aft', size: 2, mass: 4, cost: 1500,
    effects: { thrust: 0.50 }, req: { power: 2, cpu: 1, crew: 0, structure: 0 },
    desc: 'Высокотехнологичный маршевый двигатель.',
  },
  {
    id: 'thruster-fore-t1', name: 'Тормозной двигатель T1', cat: 'thruster', techTier: 1,
    slotType: 'external', facing: 'fore', size: 2, mass: 3, cost: 1200,
    effects: { thrust: 0.30 }, req: { power: 1, cpu: 1, crew: 0, structure: 0 },
    desc: 'Реверсная тяга (fore) для торможения.',
  },
  {
    id: 'thruster-port-t1', name: 'Бортовой двигатель T1', cat: 'thruster', techTier: 1,
    slotType: 'external', facing: 'port', size: 2, mass: 3, cost: 1200,
    effects: { thrust: 0.30 }, req: { power: 1, cpu: 1, crew: 0, structure: 0 },
    desc: 'Боковая тяга (port) для манёвра.',
  },
  {
    id: 'thruster-starboard-t1', name: 'Бортовой двигатель T1', cat: 'thruster', techTier: 1,
    slotType: 'external', facing: 'starboard', size: 2, mass: 3, cost: 1200,
    effects: { thrust: 0.30 }, req: { power: 1, cpu: 1, crew: 0, structure: 0 },
    desc: 'Боковая тяга (starboard) для манёвра.',
  },

  {
    id: 'reactor-t1', name: 'Реактор T1', cat: 'reactor', techTier: 1,
    slotType: 'internal', size: 4, mass: 8, cost: 4000,
    effects: { power: 14 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Базовый термоядерный реактор. Питает все системы.',
  },
  {
    id: 'reactor-t2', name: 'Реактор T2', cat: 'reactor', techTier: 2,
    slotType: 'internal', size: 5, mass: 10, cost: 7000,
    effects: { power: 20 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Усиленный реактор: больше энергии.',
  },
  {
    id: 'reactor-t3', name: 'Реактор T3', cat: 'reactor', techTier: 3,
    slotType: 'internal', size: 6, mass: 12, cost: 11000,
    effects: { power: 28 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Военный реактор: максимальная мощность.',
  },

  {
    id: 'capacitor-t1', name: 'Аккумулятор T1', cat: 'capacitor', techTier: 1,
    slotType: 'internal', size: 2, mass: 2, cost: 1500,
    effects: { cap: 40 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Запас энергии для залпа оружия.',
  },
  {
    id: 'capacitor-t2', name: 'Аккумулятор T2', cat: 'capacitor', techTier: 2,
    slotType: 'internal', size: 2, mass: 2, cost: 1500,
    effects: { cap: 70 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Улучшенный аккумулятор: большая ёмкость.',
  },

  {
    id: 'radiator-t1', name: 'Радиатор T1', cat: 'radiator', techTier: 1,
    slotType: 'external', facing: 'starboard', size: 1, mass: 1, cost: 800,
    effects: { dissip: 1.0 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Теплоотвод. Эффективнее при раскрытии.',
  },
  {
    id: 'radiator-t2', name: 'Радиатор T2', cat: 'radiator', techTier: 2,
    slotType: 'external', facing: 'starboard', size: 1, mass: 1, cost: 800,
    effects: { dissip: 1.6 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Усиленный теплоотвод.',
  },

  {
    id: 'cooler-t1', name: 'Охладитель T1', cat: 'cooler', techTier: 1,
    slotType: 'internal', size: 2, mass: 2, cost: 1000,
    effects: { dissip: 0.8 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Внутренний теплоотвод.',
  },
  {
    id: 'cooler-t2', name: 'Охладитель T2', cat: 'cooler', techTier: 2,
    slotType: 'internal', size: 2, mass: 2, cost: 1000,
    effects: { dissip: 1.2 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: 'Усиленный внутренний теплоотвод.',
  },

  {
    id: 'cargo-t1', name: 'Грузовой отсек T1', cat: 'cargo', techTier: 1,
    slotType: 'internal', size: 3, mass: 2, cost: 1000,
    effects: { cargo: 8 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: '+8 т груза.',
  },
  {
    id: 'cargo-t2', name: 'Грузовой отсек T2', cat: 'cargo', techTier: 2,
    slotType: 'internal', size: 3, mass: 2, cost: 1000,
    effects: { cargo: 12 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: '+12 т груза. Компактнее при том же объёме.',
  },

  {
    id: 'fueltank-t1', name: 'Топливный бак T1', cat: 'fueltank', techTier: 1,
    slotType: 'external', size: 2, mass: 3, cost: 600,
    effects: { fuel: 30 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: '+30 ед. топлива.',
  },
  {
    id: 'fueltank-t2', name: 'Топливный бак T2', cat: 'fueltank', techTier: 2,
    slotType: 'external', size: 2, mass: 3, cost: 600,
    effects: { fuel: 50 }, req: { power: 0, cpu: 0, crew: 0, structure: 0 },
    desc: '+50 ед. топлива.',
  },

  {
    id: 'crew-t1', name: 'Каюта экипажа T1', cat: 'crew', techTier: 1,
    slotType: 'internal', size: 2, mass: 2, cost: 900,
    effects: { crew: 3 }, req: { power: 1, cpu: 0, crew: 0, structure: 0 },
    desc: 'Жилой отсек: +3 к экипажу.',
  },

  {
    id: 'cpu-t1', name: 'Процессор T1', cat: 'cpu', techTier: 1,
    slotType: 'internal', size: 2, mass: 1, cost: 1800,
    effects: { cpu: 8 }, req: { power: 1, cpu: 0, crew: 0, structure: 0 },
    desc: 'Вычислительный модуль: +8 CPU.',
  },
  {
    id: 'cpu-t2', name: 'Процессор T2', cat: 'cpu', techTier: 2,
    slotType: 'internal', size: 2, mass: 1, cost: 1800,
    effects: { cpu: 14 }, req: { power: 1, cpu: 0, crew: 0, structure: 0 },
    desc: 'Усиленный процессор: +14 CPU.',
  },

  {
    id: 'armor-t1', name: 'Броня T1', cat: 'armor', techTier: 1,
    slotType: 'internal', size: 6, mass: 6, cost: 2000,
    effects: { hullHP: 40 }, req: { power: 0, cpu: 0, crew: 0, structure: 6 },
    desc: 'Толстая броня: +40 корпуса. Расходует структурный бюджет.',
  },
  {
    id: 'armor-t2', name: 'Броня T2', cat: 'armor', techTier: 2,
    slotType: 'internal', size: 6, mass: 6, cost: 2000,
    effects: { hullHP: 60 }, req: { power: 0, cpu: 0, crew: 0, structure: 6 },
    desc: 'Композитная броня: +60 корпуса при том же расходе структуры.',
  },
  {
    id: 'hullplating-t1', name: 'Усиленная обшивка T1', cat: 'hullplating', techTier: 1,
    slotType: 'internal', size: 4, mass: 4, cost: 1200,
    effects: { hullHP: 25 }, req: { power: 0, cpu: 0, crew: 0, structure: 4 },
    desc: 'Лёгкое усиление корпуса: +25 HP.',
  },

  {
    id: 'shieldgen-t1', name: 'Генератор щита T1', cat: 'shieldgen', techTier: 1,
    slotType: 'internal', size: 3, mass: 3, cost: 2500,
    effects: { shield: 50 }, req: { power: 2, cpu: 2, crew: 0, structure: 0 },
    desc: 'Энергощит: +50 к максимуму щита.',
  },
  {
    id: 'shieldgen-t2', name: 'Генератор щита T2', cat: 'shieldgen', techTier: 2,
    slotType: 'internal', size: 3, mass: 3, cost: 2500,
    effects: { shield: 80 }, req: { power: 2, cpu: 2, crew: 0, structure: 0 },
    desc: 'Усиленный генератор щита: +80.',
  },

  {
    id: 'sensor-t1', name: 'Сенсор T1', cat: 'sensor', techTier: 1,
    slotType: 'external', size: 1, mass: 1, cost: 1200,
    effects: { sensor: 30 }, req: { power: 1, cpu: 1, crew: 0, structure: 0 },
    desc: 'Дальность обнаружения +30.',
  },
];

// --- Динамическая загрузка оружия из src/data/weapons/*.json -----------------
// Файлы, чьё имя начинается с '_' (например _TEMPLATE.json), пропускаются.
// Каждый JSON — модуль type=weapon в схеме каталога (+ визуальные поля:
// sprite/bbox/mountPoint/muzzlePoints/frameCount для рендера и анимации).
export const weaponGlob = (function () {
  let g = {};
  try { g = import.meta.glob('../data/weapons/*.json', { eager: true }); } catch (e) {}
  return g;
})();

function normalizeWeapon(raw, fname) {
  const id = raw.id || fname.replace(/\.json$/, '');
  const baseName = fname.replace(/\.json$/, '');
  const bbox = (raw.bbox && typeof raw.bbox.w === 'number' && typeof raw.bbox.h === 'number')
    ? { w: raw.bbox.w, h: raw.bbox.h } : { w: 4, h: 6 };
  return {
    id,
    name: raw.name || id,
    cat: raw.cat || 'cannon',
    techTier: raw.techTier || 1,
    slotType: 'weapon',
    slotSize: raw.slotSize || raw.slotRequirements?.size || 'small',
    variant: raw.variant || raw.slotRequirements?.variant || 'fixed',
    size: raw.size ?? 2,
    mass: raw.mass ?? 2,
    cost: raw.cost ?? 1000,
    effects: raw.effects || { dmg: 0 },
    req: raw.req || { power: 0, cpu: 0, crew: 0, structure: 0 },
    sprite: raw.sprite || ('weapons/' + baseName + '.png'),
    framesDir: raw.framesDir || null,
    bbox,
    mountPoint: Array.isArray(raw.mountPoint) ? raw.mountPoint : [0.5, 0.8],
    muzzlePoints: Array.isArray(raw.muzzlePoints) && raw.muzzlePoints.length ? raw.muzzlePoints : [[0.5, 0.1]],
    frameCount: Math.max(1, raw.frameCount || 1),
    // Проигрывание анимации: fps + окно спецэффекта (кадры, 0-индексация).
    // Эффект (луч/вспышка) активен, только пока текущий кадр ∈ [effectStartFrame, effectEndFrame].
    fps: raw.fps ?? 30,
    effectStartFrame: raw.effectStartFrame ?? Math.floor((raw.frameCount || 1) / 3),
    effectEndFrame: raw.effectEndFrame ?? Math.floor((raw.frameCount || 1) * 2 / 3),
    // beam-оружие (hitscan в окне эффекта): флаг + параметры луча
    beam: !!raw.beam,
    range: raw.range ?? raw.stats?.range ?? 800,
    beamColor: raw.beamColor ?? raw.stats?.color ?? '#ff8a18',
    beamCore: raw.beamCore ?? raw.stats?.coreColor ?? '#ffffff',
    desc: raw.desc || '',
  };
}

const WEAPON_SEEN = new Set();
for (const m of MODULES) if (m.slotType === 'weapon') WEAPON_SEEN.add(m.id);
for (const [path, mod] of Object.entries(weaponGlob)) {
  const fname = path.split('/').pop();
  if (fname.startsWith('_')) continue;
  const raw = mod.default;
  if (!raw || typeof raw !== 'object') continue;
  const w = normalizeWeapon(raw, fname);
  if (WEAPON_SEEN.has(w.id)) {
    const idx = MODULES.findIndex(m => m.id === w.id);
    if (idx >= 0) MODULES[idx] = w; else MODULES.push(w);
  } else {
    MODULES.push(w);
    WEAPON_SEEN.add(w.id);
  }
}

const BY_ID = new Map(MODULES.map(m => [m.id, m]));

export function getModule(id) { return BY_ID.get(id); }
export function listByCat(cat) { return MODULES.filter(m => m.cat === cat); }
export function listAll() { return MODULES; }
export function listWeapons() { return MODULES.filter(m => m.slotType === 'weapon'); }
export function getWeapon(id) { const m = BY_ID.get(id); return (m && m.slotType === 'weapon') ? m : null; }
// Ручная регистрация оружия из JSON (для node-тестов; в браузере работает import.meta.glob).
export function registerWeapon(raw, fname) {
  const w = normalizeWeapon(raw, fname || ((raw && raw.id ? raw.id : 'weapon') + '.json'));
  const idx = MODULES.findIndex(m => m.id === w.id);
  if (idx >= 0) MODULES[idx] = w; else MODULES.push(w);
  BY_ID.set(w.id, w);
  return w;
}

export function effective(module, hullTier = 1) {
  if (!module) return null;
  const t = module.techTier || 1;
  const massDiv = 1 + 0.15 * (t - 1);
  const sizeDiv = 1 + 0.10 * (t - 1);
  const costMul = 1 + 0.8 * (t - 1);
  let massMul = 1 / massDiv;
  if (t > hullTier) massMul *= 1 + 0.15 * (t - hullTier);
  return {
    ...module,
    mass: +(module.mass * massMul).toFixed(3),
    size: +(module.size / sizeDiv).toFixed(3),
    cost: Math.round(module.cost * costMul),
    effects: module.effects,
    req: module.req,
  };
}

const SIZE_ORDER = { small: 0, medium: 1, large: 2 };

export function canFit(module, slot, hull) {
  if (!module || !slot) return false;
  if (module.slotType !== slot.type) return false;
  if (slot.cat && module.cat !== slot.cat) return false;

  if (slot.type === 'weapon') {
    if (slot.size && (SIZE_ORDER[module.slotSize] ?? 0) > (SIZE_ORDER[slot.size] ?? 0)) return false;
    if (slot.variant) {
      if (slot.variant === 'missile' && module.cat !== 'missilelauncher') return false;
      if (slot.variant !== 'missile' && slot.variant !== 'universal' && module.cat === 'missilelauncher') return false;
    }
  }

  if (slot.facing && module.facing && module.facing !== 'omni' && module.facing !== slot.facing) return false;

  const hullTier = hull?.techTier ?? 1;
  if ((module.techTier || 1) > hullTier + 1) return false;
  return true;
}

export function slotTypeLabel(type) {
  return ({ weapon: 'Оружейное крепление', external: 'Внешнее крепление', internal: 'Внутренний отсек', software: 'Программный слот' })[type] || type;
}
