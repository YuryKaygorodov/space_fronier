import { clamp } from '../core/utils.js';
import { createReactor } from './fitting/reactor.js';
import { getHull } from '../shipyard-core/hulls.js';
import { applyShipToReactor } from '../shipyard-core/stats.js';

export const STARTER_SHIP = {
  hullId: 'apogee-frontier',
  fit: {
    W1: 'missile-rack-t1',
    W2: 'cannon-t1',
    W3: 'beam-laser-t1',
    W4: 'pulse-laser-t1',
    W5: 'cannon-t1',
    E1: 'thruster-aft-t3',
    E2: 'thruster-aft-t3',
    E6: 'thruster-aft-t3',
    E4: 'radiator-t2',
    E5: 'sensor-t1',
    I1: 'reactor-t3',
    I2: 'cargo-t2',
    I4: 'crew-t1',
  },
};

export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

export let W = innerWidth, H = innerHeight;
export let dpr = 1;

export function setW(v) { W = v; }
export function setH(v) { H = v; }
export function setDpr(v) { dpr = v; }

export const camera = {
  x: 0, y: 0, scale: 2e-7, minScale: 1e-10, maxScale: 1e4,
  s2w(sx, sy) {
    return { x: (sx - W / 2) / this.scale + this.x, y: (sy - H / 2) / this.scale + this.y };
  },
  w2s(wx, wy) {
    return { x: (wx - this.x) * this.scale + W / 2, y: (wy - this.y) * this.scale + H / 2 };
  },
  zoomAt(sx, sy, f) {
    const b = this.s2w(sx, sy);
    this.scale = clamp(this.scale * f, this.minScale, this.maxScale);
    const a = this.s2w(sx, sy);
    this.x += b.x - a.x;
    this.y += b.y - a.y;
  },
};

export const game = {
  galaxySeed: 20260723, systemId: 'SOL-PRIME', parentId: null, parentDist: 0,
  visited: [], neighbors: [],
  time: 0, timeScale: 1, tsIdx: 0, TS: [1, 10, 60, 600, 3600],
  paused: false, state: 'FLIGHT',
  hyperT: 0, hyperTarget: null, hurtFlash: 0, radWarn: 0, shake: 0,
  wanted: 0, crimeT: 0, autoSaveT: 0, dayIdx: -1,
  settings: { orbits: true, labels: true, grid: false, prediction: true, shake: true, sound: true },
};

export const player = {
  kind: 'ship', id: 'player', name: '«Кестрель»', type: 'player', isPlayer: true,
  x: 0, y: 0, vx: 0, vy: 0, angle: 0, angVel: 0, radius: 0.01,
  hull: 100, maxHull: 100, shield: 100, maxShield: 100, shieldHitT: 0, shieldFlash: 0,
  fuel: 100, credits: 5000, cargo: {}, missionCargo: [], cargoCap: 20, missiles: 4,
  thrust: 0.5, revThrust: 0.3, latThrust: 0.35, turnAcc: 6, maxTurn: 1.7,
  sas: true, scoop: false, mining: false, armed: true, power: 'balanced',
  upgrades: { engine: 0, cargo: 0, shield: 0 }, sub: { engine: 1, weapon: 1, shieldgen: 1 },
  thrVis: 0, dockState: 'NONE', dockT: 0, dockStation: null,
  dead: false, deadT: 0, invuln: 0, scanCd: 0, energy: 100,
  weaponFireTime: {}, weaponFireDuration: {}, beamSlots: {},
  reactor: createReactor(),
  ship: { ...STARTER_SHIP, fit: { ...STARTER_SHIP.fit } },
};

applyShipToReactor(player, getHull(player.ship.hullId));

export let sys = null;
export let ships = [];
export let projectiles = [];
export let pods = [];
export let particles = [];
export let logArr = [];
export let missions = [];
export let bountyPending = null;

export function setSys(v) { sys = v; }
export function setShips(v) { ships = v; }
export function setProjectiles(v) { projectiles = v; }
export function setPods(v) { pods = v; }
export function setParticles(v) { particles = v; }
export function setLogArr(v) { logArr = v; }
export function setMissions(v) { missions = v; }
export function setBountyPending(v) { bountyPending = v; }

export const ui = {
  tab: null, target: null, hover: null, selected: null,
  follow: true, radarMode: 'local', scanned: new Set(), attackMode: false,
};

export const destroyedAst = new Set();
export const astHp = new Map();
export let activeAst = [];
export function setActiveAst(v) { activeAst = v; }

export const spriteCache = new Map();

export function cacheGet(k) {
  const v = spriteCache.get(k);
  if (v) { spriteCache.delete(k); spriteCache.set(k, v); }
  return v;
}

export function cacheSet(k, v) {
  if (spriteCache.size > 70) {
    const fk = spriteCache.keys().next().value;
    spriteCache.delete(fk);
  }
  spriteCache.set(k, v);
}

export function computeZoomLimits() {
  const minView = Math.min(W, H);
  camera.minScale = minView / (sys.radius * 2);
  // max zoom: длина корабля (shipH, м) занимает 50% ширины экрана.
  // pxH = (shipH/1000)*scale = 0.5*W  →  scale = 0.5*W*1000/shipH
  const shipH = player.shipH || (player.radius * 1000 * 2) || 1;
  camera.maxScale = (W * 0.5 * 1000) / shipH;
  camera.scale = clamp(camera.scale, camera.minScale, camera.maxScale);
}

export function resize() {
  setDpr(window.devicePixelRatio || 1);
  setW(innerWidth); setH(innerHeight);
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  if (sys) computeZoomLimits();
}
