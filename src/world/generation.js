import { mulberry32, hashStr, hash2 } from '../core/rng.js';
import { clamp, lerp, TAU, AU, SUN_GM, SUN_R } from '../core/utils.js';
import { GOODS } from '../data/goods.js';
import { GOVS, STAR_TYPES, ECON } from '../data/factions.js';

const SYL1 = ['Тау','Ке','Аль','Бе','Га','Дель','Эп','Зе','Эта','Йо','Лям','Мю','Ню','Кси','Оми','Пи','Ро','Сиг','Уп','Фи','Хи','Пси','Оме','Ве','Гама','Эр'];
const SYL2 = ['ри','ла','но','ва','се','та','ка','ди','он','ум','ия','ея','ос','ус','ей','ур'];

function genName(r) {
  return SYL1[(r() * SYL1.length) | 0] + SYL2[(r() * SYL2.length) | 0] + (r() < 0.4 ? SYL2[(r() * SYL2.length) | 0] : '');
}

function genStationName(r, sysName) {
  return r() < 0.5 ? sysName + ' Орбитальная' : 'Станция ' + genName(r) + '-' + ((r() * 90 + 10) | 0);
}

function eqTemp(tStar, rStar, d) {
  return tStar * Math.sqrt(rStar / (2 * d));
}

function pickPalette(t, r) {
  const P = {
    hot:    [['#5c2418','#8a4a2f','#c96b3a'],['#ff8c42']],
    rocky:  [['#6e6353','#9a8a76','#b5a48c'],['#57503f']],
    terran: [['#1e4f8a','#2a6bb0','#3f7a3f','#7a6b3f'],['#ffffff']],
    ice:    [['#9dbcd4','#cfe4f2','#eef7fc'],['#7a9ab5']],
    frozen: [['#b8c8d8','#8aa0b8','#dce8f2'],['#6a8098']],
    gas_warm: [['#c9a06b','#a67c52','#e0c290','#8a6a4a','#d8b87e'],['#f0d8a8']],
    gas_cold: [['#7aa7c9','#5b87a8','#a8c8de','#4a7090','#90b8d0'],['#c8e0f0']],
  };
  return P[t] || P.rocky;
}

export function generateSystem(id, galaxySeed) {
  const seed = hash2(hashStr(id), 0x9e3779b9, galaxySeed);
  const r = mulberry32(seed);

  let roll = r(), stT = STAR_TYPES[2];
  { let acc = 0; for (const s of STAR_TYPES) { acc += s.w; if (roll < acc) { stT = s; break; } } }

  const mass = lerp(stT.m[0], stT.m[1], r());
  const star = {
    id: id + ':star', kind: 'star', name: genName(r) + ' ' + stT.cls, type: 'star',
    cls: stT.cls, color: stT.color, temp: stT.temp,
    mass: mass * 1.989e30, gm: SUN_GM * mass,
    radius: SUN_R * Math.pow(mass, 0.85) * (0.9 + r() * 0.2),
    x: 0, y: 0, vx: 0, vy: 0,
  };

  const name = genName(r) + (r() < 0.5 ? ' ' + genName(r) : '');

  const govRoll = r();
  let gov = 'mixed';
  if (govRoll < 0.3) gov = 'democracy';
  else if (govRoll < 0.5) gov = 'corp';
  else if (govRoll < 0.7) gov = 'feudal';
  else if (govRoll < 0.85) gov = 'dictator';
  else gov = 'anarchy';

  const security = lerp(GOVS[gov].sec[0], GOVS[gov].sec[1], r());

  const planets = [];
  let orbit = lerp(0.25, 0.5, r()) * AU;
  const np = 3 + ((r() * 5) | 0);

  for (let i = 0; i < np && orbit < 13 * AU; i++) {
    const isGas = r() < (orbit > 2 * AU ? 0.34 : 0.12);
    const pr = isGas ? lerp(25000, 62000, r()) : lerp(2600, 13000, r());
    const dens = isGas ? lerp(0.8, 1.8, r()) * 1e12 : lerp(3, 6.5, r()) * 1e12;
    const pm = dens * 4.18879 * pr * pr * pr;
    const temp = eqTemp(star.temp, star.radius, orbit) * (isGas ? 1 : lerp(0.9, 1.15, r()));
    let ptype;
    if (isGas) ptype = r() < 0.5 ? 'gas_warm' : 'gas_cold';
    else if (temp > 420) ptype = 'hot';
    else if (temp > 260) ptype = 'rocky';
    else if (temp > 160) ptype = (r() < 0.55 ? 'terran' : 'rocky');
    else if (temp > 85) ptype = 'ice';
    else ptype = 'frozen';

    const atm = ptype === 'terran' ? 'N₂+O₂'
      : ptype === 'hot' ? 'CO₂ (плотная)'
      : ptype === 'gas_warm' || ptype === 'gas_cold' ? 'H₂+He'
      : ptype === 'ice' ? 'CH₄ (разреженная)'
      : (r() < 0.35 ? 'CO₂ (тонкая)' : 'нет');

    planets.push({
      id: id + ':p' + i, kind: 'planet', name: name + ' ' + (i + 1), type: ptype,
      radius: pr, mass: pm, gm: 6.674e-20 * pm,
      orbit, phase: r() * TAU, w: Math.sqrt(star.gm / (orbit * orbit * orbit)),
      temp, g: 6.674e-20 * pm / (pr * pr) * 1000,
      atm, rings: r() < (isGas ? 0.35 : 0.06), ringTilt: lerp(0.2, 0.5, r()),
      seedOff: r() * 100, palette: pickPalette(ptype, r),
      x: 0, y: 0, vx: 0, vy: 0,
    });
    orbit *= lerp(1.55, 2.5, r());
  }

  const belts = [];
  const nb = 1 + ((r() * 2) | 0);
  for (let i = 0; i < nb; i++) {
    const br = lerp(1.1, 9, r()) * AU;
    belts.push({
      id: id + ':b' + i, r0: br, spread: lerp(0.08, 0.3, r()) * AU,
      count: 180 + ((r() * 220) | 0), seed: hash2(i, 77, seed),
      w: Math.sqrt(star.gm / (br * br * br)), points: [],
    });
  }

  for (const b of belts) {
    const rr = mulberry32(hash2(b.seed, 1, seed));
    for (let k = 0; k < Math.min(b.count, 400); k++) {
      const rad = b.r0 + (rr() * 2 - 1) * b.spread;
      b.points.push({
        r: rad, a: rr() * TAU, w: Math.sqrt(star.gm / (rad * rad * rad)),
        s: 0.5 + rr() * 1.5, sh: rr(),
      });
    }
    b.asteroids = [];
    const ar = mulberry32(b.seed);
    for (let k = 0; k < Math.min(b.count, 400); k++) {
      const r = b.r0 + (ar() * 2 - 1) * b.spread;
      const a0 = ar() * TAU;
      const sz = 0.008 + 0.22 * Math.pow(ar(), 2.2);
      const cr = ar();
      const comp = cr < 0.4 ? 'iron' : cr < 0.75 ? 'silicate' : cr < 0.9 ? 'carbon' : cr < 0.95 ? 'gold' : 'ice';
      const rs = (ar() - 0.5) * 0.6;
      const sp = ar() * 100;
      const wm = b.w * (0.9 + (r - b.r0) / b.spread * 0.05);
      b.asteroids.push({ r, a: a0, size: sz, comp, rotSpd: rs, seedPt: sp, wm });
    }
  }

  const stations = [];
  const ns = 2 + ((r() * 3) | 0);
  const econKeys = Object.keys(ECON);
  for (let i = 0; i < ns; i++) {
    const econ = econKeys[(r() * econKeys.length) | 0];
    let parent = null, or, ang = r() * TAU;
    if (r() < 0.6 && planets.length) {
      parent = planets[(r() * planets.length) | 0];
      or = parent.radius * lerp(2.2, 3.6, r());
    } else or = lerp(0.35, 5, r()) * AU;
    const w = parent ? Math.sqrt(parent.gm / (or * or * or)) : Math.sqrt(star.gm / (or * or * or));
    const market = {};
    for (const g of GOODS) {
      market[g.id] = { mod: clamp(ECON[econ][g.id] * lerp(0.85, 1.2, r()), 0.45, 2.1) };
    }
    stations.push({
      id: id + ':s' + i, kind: 'station', name: genStationName(r, name), type: 'station',
      econ, econName: ECON[econ].n, gov, govName: GOVS[gov].n,
      parent, orbit: or, phase: ang, w, radius: lerp(0.55, 1.15, r()),
      seed: hash2(i, 999, seed), market,
      population: Math.pow(10, lerp(4.5, 9, r())), dockFee: 5,
      x: 0, y: 0, vx: 0, vy: 0, rot: 0,
    });
  }

  const outermost = planets.length ? planets[planets.length - 1].orbit : 3 * AU;
  const sys = {
    id, seed, name, star, planets, belts, stations, gov, govName: GOVS[gov].n, security,
    population: Math.pow(10, lerp(5, 9.5, r())),
    radius: Math.max(outermost * 1.25,
      belts.length ? belts[belts.length - 1].r0 + belts[belts.length - 1].spread : AU) * 1.15,
  };
  sys.mainStation = stations[0];
  return sys;
}

export function getNeighbors(sysId, galaxySeed, parentId, parentDist) {
  const r = mulberry32(hash2(hashStr(sysId), 0x51ab3, galaxySeed));
  const n = [];
  const cnt = 3 + ((r() * 3) | 0);
  if (parentId) n.push({ id: parentId, dist: parentDist });
  while (n.length < cnt) {
    const nid = sysId + '>' + genName(r).toLowerCase() + ((r() * 90 + 10) | 0);
    if (!n.find(x => x.id === nid)) n.push({ id: nid, dist: lerp(1.5, 13, r()) });
  }
  return n;
}
