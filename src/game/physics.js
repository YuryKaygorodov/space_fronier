import { player, sys, game, ships, projectiles, particles, pods, activeAst, setProjectiles, setParticles, setPods } from './state.js';
import { clamp, lerp, TAU, AU, angDiff } from '../core/utils.js';
import { GOODB } from '../data/goods.js';
import { Snd } from '../core/audio.js';

export const keys = {};

let _refs = {};
export function setPhysicsRefs(refs) { _refs = refs; }

function autopilotGet() { return _refs.autopilot || { mode: null, target: null, point: null }; }

export function forward(a) { return { x: Math.sin(a), y: -Math.cos(a) }; }

export function getRefFrame(x, y) {
  let best = null, bd = 200;
  for (const s of sys.stations) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  if (best) return best;
  for (const p of sys.planets) { const d = Math.hypot(p.x - x, p.y - y) - p.radius; if (d < p.radius * 6 && d < bd) { bd = d; best = p; } }
  return best;
}

export function updateBodies() {
  for (const p of sys.planets) {
    const a = p.phase + p.w * game.time;
    p.x = Math.cos(a) * p.orbit; p.y = Math.sin(a) * p.orbit;
    p.vx = -Math.sin(a) * p.orbit * p.w; p.vy = Math.cos(a) * p.orbit * p.w;
  }
  for (const s of sys.stations) {
    const a = s.phase + s.w * game.time;
    if (s.parent) {
      s.x = s.parent.x + Math.cos(a) * s.orbit; s.y = s.parent.y + Math.sin(a) * s.orbit;
      s.vx = s.parent.vx - Math.sin(a) * s.orbit * s.w; s.vy = s.parent.vy + Math.cos(a) * s.orbit * s.w;
    } else {
      s.x = Math.cos(a) * s.orbit; s.y = Math.sin(a) * s.orbit;
      s.vx = -Math.sin(a) * s.orbit * s.w; s.vy = Math.cos(a) * s.orbit * s.w;
    }
    s.rot = game.time * 0.15 + s.seed % TAU;
  }
}

export function gravityAt(x, y) {
  let ax = 0, ay = 0;
  { const d2 = x * x + y * y + sys.star.radius * sys.star.radius * 0.01; const d = Math.sqrt(d2); const f = sys.star.gm / d2; ax += -x / d * f; ay += -y / d * f; }
  for (const p of sys.planets) {
    const dx = p.x - x, dy = p.y - y; const d2 = dx * dx + dy * dy + p.radius * p.radius * 0.01; const d = Math.sqrt(d2); const f = p.gm / d2;
    ax += dx / d * f; ay += dy / d * f;
  }
  return { ax, ay };
}

export function playerThrustAccel() {
  let ax = 0, ay = 0; const f = forward(player.angle), r = { x: -f.y, y: f.x };
  const tm = player.thrust * (1 + 0.15 * player.upgrades.engine) * player.sub.engine * (player.power === 'engines' ? 1.25 : player.power === 'shields' ? 0.8 : 1);
  if (keys.KeyW) { ax += f.x * tm; ay += f.y * tm; }
  if (keys.KeyS) { ax -= f.x * player.revThrust * player.sub.engine; ay -= f.y * player.revThrust * player.sub.engine; }
  if (keys.KeyE) { ax += r.x * player.latThrust * player.sub.engine; ay += r.y * player.latThrust * player.sub.engine; }
  if (keys.KeyQ) { ax -= r.x * player.latThrust * player.sub.engine; ay -= r.y * player.latThrust * player.sub.engine; }
  return { ax, ay, tm };
}

export function physicsStep(dt) {
  const docked = player.dockState === 'DOCKED' || player.dockState === 'DOCKING';
  if (!player.dead && !docked) {
    const g = gravityAt(player.x, player.y);
    let { ax, ay, tm } = playerThrustAccel();
    const ap = autopilotGet();
    if (ap.mode) { const a = _refs.autopilotAccel(dt); ax = a.ax; ay = a.ay; }
    const aMag = Math.hypot(ax, ay);
    player.vx += (g.ax + ax) * dt; player.vy += (g.ay + ay) * dt;
    player.thrVis = clamp(aMag / tm, 0, 1);
    if (aMag > 0 && player.fuel > 0) { player.fuel = Math.max(0, player.fuel - 0.0012 * (aMag / tm) * dt * 60); }
    if (player.sas) {
      const ref = getRefFrame(player.x, player.y);
      const rvx = player.vx - (ref ? ref.vx : 0), rvy = player.vy - (ref ? ref.vy : 0);
      const k = 1 - Math.exp(-0.5 * dt);
      player.vx -= rvx * k; player.vy -= rvy * k;
      player.fuel = Math.max(0, player.fuel - Math.min(Math.hypot(rvx, rvy), 8) * 0.00025 * dt * 60);
    }
    if (keys.Space) {
      const ref = getRefFrame(player.x, player.y);
      const rvx = player.vx - (ref ? ref.vx : 0), rvy = player.vy - (ref ? ref.vy : 0);
      const m = Math.hypot(rvx, rvy);
      if (m > 1e-4) {
        const a = Math.min(tm, m / dt); player.vx -= rvx / m * a * dt; player.vy -= rvy / m * a * dt;
        player.fuel = Math.max(0, player.fuel - 0.0012 * (a / tm) * dt * 60); player.thrVis = Math.max(player.thrVis, a / tm);
      }
    }
    let rot = 0; if (keys.KeyA) rot -= 1; if (keys.KeyD) rot += 1;
    if (rot) { player.angVel = clamp(player.angVel + rot * player.turnAcc * dt, -player.maxTurn, player.maxTurn); }
    else { player.angVel *= Math.exp(-5 * dt); }
    player.angle += clamp(player.angVel * dt, -0.3, 0.3);
    player.x += player.vx * dt; player.y += player.vy * dt;
    if (Math.hypot(player.x, player.y) < sys.star.radius + player.radius) _refs.damageShip(player, 1e9, null, 'сгорел в звезде');
    for (const p of sys.planets) if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius) _refs.damageShip(player, 1e9, null, 'разбился о ' + p.name);
  } else if (player.dockState === 'DOCKING' || player.dockState === 'DOCKED') {
    const st = player.dockStation; const dp = _refs.dockPoint(st);
    const k = Math.min(1, dt * 2.5);
    player.x = lerp(player.x, dp.x, k); player.y = lerp(player.y, dp.y, k);
    player.vx = st.vx; player.vy = st.vy; player.angle = lerp(player.angle, Math.atan2(st.x - dp.x, -(st.y - dp.y)), k);
    player.thrVis = 0;
  }
  for (const s of ships) if (!s.dead) _refs.updateShipPhysics(s, dt);
  for (const pr of projectiles) {
    if (pr.kind === 'missile' && pr.target && pr.target.hull > 0 && !pr.target.dead) {
      const lt = _refs.leadTarget(pr.x, pr.y, pr.target.x, pr.target.y, pr.target.vx, pr.target.vy, Math.hypot(pr.vx, pr.vy) + 3);
      if (lt) {
        const want = Math.atan2(lt.x - pr.x, -(lt.y - pr.y)); const d = angDiff(pr.angle, want);
        pr.angle += clamp(d, -2.5 * dt, 2.5 * dt);
      }
      const sp = Math.hypot(pr.vx, pr.vy) + 3 * dt; const f = forward(pr.angle);
      pr.vx = f.x * sp; pr.vy = f.y * sp;
      if (Math.random() < 0.5) _refs.spawnParticles(pr.x, pr.y, 1, '#ffb454', 0.3, 0.02, 0.4);
    }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (pr.life <= 0) { pr.dead = true; continue; }
    for (const t of (pr.owner === 'player' ? ships : [player])) {
      if (t.dead || t === pr.owner) continue;
      if (pr.owner !== 'player' && t.isPlayer && player.dockState === 'DOCKED') continue;
      const hr = (t.radius || 0.01) + 0.04;
      if (dist2(pr.x, pr.y, t.x, t.y) < hr * hr && Math.hypot(pr.x - t.x, pr.y - t.y) < hr) {
        pr.dead = true; _refs.damageShip(t, pr.dmg, pr.owner);
        _refs.spawnParticles(pr.x, pr.y, 6, '#ffd75e', 0.5, 0.05, 0.5);
        break;
      }
    }
    if (pr.dead) continue;
    if (pr.owner === 'player') for (const a of activeAst) {
      if (a.dead) continue;
      if (Math.hypot(pr.x - a.x, pr.y - a.y) < a.size + 0.02) { pr.dead = true; _refs.hitAsteroid(a, pr.dmg * 0.4); break; }
    }
  }
  setProjectiles(projectiles.filter(p => !p.dead));
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  setParticles(particles.filter(p => p.life > 0));
  for (const pod of pods) {
    pod.x += pod.vx * dt; pod.y += pod.vy * dt; pod.life -= dt;
    const d = Math.hypot(pod.x - player.x, pod.y - player.y);
    if (d < 2 && d > 0.001) { pod.vx += (player.x - pod.x) / d * 0.02 * dt * 60; pod.vy += (player.y - pod.y) / d * 0.02 * dt * 60; }
    if (d < 0.8 && !player.dead) {
      if (_refs.cargoMass() + GOODB[pod.good].mass * pod.qty <= player.cargoCap) {
        player.cargo[pod.good] = (player.cargo[pod.good] || 0) + pod.qty;
        _refs.toast('+' + pod.qty + 'т ' + GOODB[pod.good].n, 'ok', 2); Snd.beep(); pod.life = 0;
      } else if (pod.warned !== true) { pod.warned = true; _refs.toast('Трюм полон!', 'warn', 3); }
    }
  }
  setPods(pods.filter(p => p.life > 0));
}

export function dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; }
