import { el, clamp, lerp } from './core/utils.js';
import { ctx, dpr, W, H, camera, player, sys, game, ui, missions } from './game/state.js';
import { keys } from './game/physics.js';
import { Snd } from './core/audio.js';
import { toast, log } from './ui/toast.js';
import { updateReactor, pushHeat } from './game/fitting/reactor.js';

let lastT = performance.now(), fpsT = 0, fpsN = 0;
let overheatWarned = false;

let _effectiveTS, _updateBodies, _updateAsteroids, _physicsStep;
let _playerCombat, _updateDocking, _updateHyperspace, _updateDeath, _updateSpawning;
let _damageShip, _saveGame, _render, _updateHUD;

export function setLoopRefs(refs) {
  _effectiveTS = refs.effectiveTS; _updateBodies = refs.updateBodies; _updateAsteroids = refs.updateAsteroids;
  _physicsStep = refs.physicsStep; _playerCombat = refs.playerCombat;
  _updateDocking = refs.updateDocking; _updateHyperspace = refs.updateHyperspace;
  _updateDeath = refs.updateDeath; _updateSpawning = refs.updateSpawning;
  _damageShip = refs.damageShip; _saveGame = refs.saveGame;
  _render = refs.render; _updateHUD = refs.updateHUD;
}

export function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastT) / 1000; lastT = now;
  dt = Math.min(dt, 0.1);
  fpsN++; fpsT += dt;
  if (fpsT > 1) { el('fps').textContent = fpsN + ' FPS'; fpsN = 0; fpsT = 0; }
  if (!game.paused) {
    const ts = _effectiveTS();
    const simDt = dt * ts;
    game.time += simDt;
    _updateBodies();
    _updateAsteroids();
    const maxSub = ts <= 10 ? 0.25 : ts <= 60 ? 1 : ts <= 600 ? 3 : 6;
    let steps = Math.ceil(simDt / maxSub);
    steps = clamp(steps, 1, 120);
    const h = simDt / steps;
    for (let i = 0; i < steps; i++) _physicsStep(h);
    const combatDt = dt * ts > 0.5 ? 0.5 : dt * ts || dt;
    updateReactor(player.reactor, 0, combatDt);
    if (player.thrVis > 0.01) pushHeat(player.reactor, player.thrVis * 2.5 * combatDt);
    player.energy = player.reactor.capCur;
    if (player.reactor.overheat && !overheatWarned) { overheatWarned = true; toast('⚠ ПЕРЕГРЕВ — системы заблокированы, откройте радиаторы [C]', 'bad', 4); Snd.alarm(); }
    else if (!player.reactor.overheat) overheatWarned = false;
    _playerCombat(combatDt);
    _updateDocking(simDt);
    _updateHyperspace(dt);
    _updateDeath(dt);
    _updateSpawning(dt);
    player.shieldFlash = Math.max(0, player.shieldFlash - dt * 2);
    player.shieldHitT -= dt;
    if (player.shieldHitT <= 0 && !player.dead) {
      const rate = 3 * (player.sub.shieldgen) * (player.power === 'shields' ? 1.5 : 1);
      player.shield = Math.min(player.maxShield, player.shield + rate * dt);
    }
    player.invuln = Math.max(0, player.invuln - dt);
    game.hurtFlash = Math.max(0, game.hurtFlash - dt * 1.5);
    game.shake = Math.max(0, game.shake - dt * 20);
    if (player.scoop && !player.dead) {
      const d = Math.hypot(player.x, player.y);
      if (d < sys.star.radius * 10) {
        const eff = clamp(1 - (d - sys.star.radius) / (sys.star.radius * 9), 0, 1);
        player.fuel = Math.min(100, player.fuel + 2.5 * eff * dt);
        if (d < sys.star.radius * 3.2) {
          _damageShip(player, 1.5 * dt, null, 'радиация звезды');
          if (game.radWarn < game.time) {
            game.radWarn = game.time + 30;
            toast('⚠ ОПАСНАЯ РАДИАЦИЯ — отойдите от звезды!', 'bad', 3);
            Snd.alarm();
          }
        }
      }
    }
    if (game.wanted > 0 && game.time - game.crimeT > 180) {
      game.wanted = Math.max(0, game.wanted - dt * 0.05);
    }
    for (const m of [...missions]) {
      if (game.time > m.deadline) {
        missions.splice(missions.indexOf(m), 1);
        player.missionCargo = player.missionCargo.filter(mc => mc.id !== m.id);
        log('МИССИЯ', 'Контракт просрочен: ' + m.title, '#ff5f5f');
        toast('Миссия провалена: срок истёк', 'bad', 4);
      }
    }
    game.autoSaveT += dt;
    if (game.autoSaveT > 180) { game.autoSaveT = 0; _saveGame(false); }
    if (ui.cameraLock && !ui.cameraLock.dead) {
      const k = 1 - Math.exp(-8 * dt);
      camera.x = lerp(camera.x, ui.cameraLock.x, k);
      camera.y = lerp(camera.y, ui.cameraLock.y, k);
    } else if (ui.follow && !player.dead) {
      const k = 1 - Math.exp(-8 * dt);
      camera.x = lerp(camera.x, player.x, k);
      camera.y = lerp(camera.y, player.y, k);
    }
    Snd.muted = !game.settings.sound;
    Snd.engine(player.dead || player.dockState === 'DOCKED' ? 0 : Math.max(player.thrVis, keys.Space ? 0.5 : 0) * (Snd.muted ? 0 : 1));
    if (Snd.master) Snd.master.gain.value = Snd.muted ? 0 : 0.5;
  }
  _render();
  _updateHUD(dt);
}
