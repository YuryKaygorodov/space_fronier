import './style.css';

import { el, clamp } from './core/utils.js';
import { Snd } from './core/audio.js';

import {
  canvas, ctx, W, H, dpr, camera, game, player, sys, ships, projectiles, pods, particles,
  logArr, missions, ui, activeAst, setActiveAst, destroyedAst, astHp,
  computeZoomLimits, resize,
} from './game/state.js';
import { keys, forward, getRefFrame, updateBodies, physicsStep, setPhysicsRefs, gravityAt } from './game/physics.js';
import { autopilot, autopilotAccel, apDock, apOrbit, cancelAutopilot, setAutopilotRefs, apTargetPos } from './game/autopilot.js';
import { dockPoint, requestDock, updateDocking, undock, onDocked, setDockingRefs } from './game/docking.js';
import { spawnShip, updateShipPhysics, leadTarget } from './game/npc.js';
import { damageShip, destroyShip, spawnExplosion, spawnParticles, hitAsteroid } from './game/combat.js';
import { playerCombat, fireMissile } from './game/weapons.js';
import { updateAsteroids } from './game/asteroids.js';
import { hailTarget, scanTarget } from './game/comms.js';
import { updateSpawning } from './game/spawn.js';
import { updateDeath } from './game/death.js';

import { cargoMass, buyGood, sellGood, jettison, refuel, refuelCost, repairAll, repairCost, buyMissile, buyUpgrade, payFine } from './world/economy.js';
import { getStationMissions, acceptMission, abandonMission } from './world/missions.js';
import { saveGame, loadGame, setSaveRefs } from './save/save.js';
import { startJump, updateHyperspace, newGame, loadSystem, setHyperjumpRefs } from './save/hyperjump.js';
import { generateSystem, getNeighbors } from './world/generation.js';
import { debugPrintHulls, getHull } from './shipyard-core/hulls.js';
import { applyShipToReactor } from './shipyard-core/stats.js';

import { toast, log, setRenderDrawer, setIsCommsOpen } from './ui/toast.js';
import { selectObject, focusObject, cycleTarget, pickAt, objFactionColor, setActiveAstRef, setUpdateTargetBox } from './ui/targets.js';
import { openCtx, hideCtx, setContextMenuRefs } from './ui/contextMenu.js';
import { tooltipCheck, planetTypeName, shipTypeName, astCompName, setMouseRef } from './ui/tooltip.js';
import { toggleTab, openTab, closeDrawer, renderDrawer, flyTo, showPlanetInfo, showStarInfo, showStationInfo, effectiveTS, allowedTS, setTS, initTabs, setTabsRefs, setWindowToggle, drawerShip, drawerNav, drawerWeapons, drawerCargo, drawerTrade, drawerComms, drawerSystem, handleAction } from './ui/tabs.js';
import { updateHUD, updateTargetBox, fmtDate, fmtClock, setHudRefs } from './ui/hud.js';
import { toggleHelp, initHelp } from './ui/help.js';
import { createWindowManager } from './ui/windows.js';
import { render, radarGeom, isInRadar, setRenderRefs } from './render/render.js';
import { initKeyboard, setKeyboardRefs, setToggleTab } from './input/keyboard.js';
import { initMouse, setMouseRefs, mouse } from './input/mouse.js';
import { frame, setLoopRefs } from './loop.js';
import { renderShipyard, setShipyardRefs } from './game/shipyard/editor.js';

function fmtPop(p) {
  if (p > 1e9) return (p / 1e9).toFixed(1) + ' млрд';
  if (p > 1e6) return (p / 1e6).toFixed(1) + ' млн';
  return p.toLocaleString('ru-RU');
}

function apDesc() {
  if (!autopilot.mode) return '';
  if (autopilot.mode === 'goto') return 'курс → ' + (autopilot.target ? autopilot.target.name : 'точка');
  if (autopilot.mode === 'dock') return 'стыковка с ' + (autopilot.target ? autopilot.target.name : '?');
  if (autopilot.mode === 'orbit') return 'орбита ' + (autopilot.target ? autopilot.target.name : '?');
  return autopilot.mode;
}

function apETA() {
  if (!autopilot.mode) return 0;
  const tx = autopilot.target ? autopilot.target.x : (autopilot.point ? autopilot.point.x : player.x);
  const ty = autopilot.target ? autopilot.target.y : (autopilot.point ? autopilot.point.y : player.y);
  const d = Math.hypot(tx - player.x, ty - player.y);
  const spd = Math.hypot(player.vx, player.vy);
  return spd > 0.001 ? d / spd : d / 0.5;
}

function zoomToSystem() {
  ui.follow = false; camera.x = 0; camera.y = 0; camera.scale = camera.minScale * 1.02;
}

function _setTS(i) { setTS(i); }

setRenderDrawer(renderDrawer);
setUpdateTargetBox(updateTargetBox);
setActiveAstRef(activeAst);
setMouseRef(mouse);

setAutopilotRefs({ requestDock });
setDockingRefs({ cancelAutopilot, saveGame, openTab: (tab) => { if(wm) wm.open(tab); }, renderDrawer: () => { if(wm) wm.update(); }, isTradeOpen: () => wm ? wm.isOpen('trade') : false });

setPhysicsRefs({
  autopilot, autopilotAccel, damageShip, dockPoint,
  updateShipPhysics, leadTarget,
  spawnParticles, hitAsteroid, cargoMass, toast,
});

setTabsRefs({
  cargoMass, stationPrice: null, buyGood, sellGood, jettison,
  refuelCost, refuel, repairCost, repairAll, buyMissile, buyUpgrade, payFine,
  getStationMissions, acceptMission, abandonMission,
  startJump, saveGame, loadGame, newGame,
  autopilot, apDesc, apETA, apDock, apOrbit, cancelAutopilot,
  undock, requestDock, hailTarget, scanTarget, toggleHelp, zoomToSystem, fmtPop,
  resize, updateTargetBox, renderDrawer,
});

setHudRefs({
  getRefFrame, cargoMass, autopilot, apDesc, apETA, fmtPop,
  renderDrawer, planetTypeName, shipTypeName, astCompName, focusObject, effectiveTS, allowedTS,
});

setContextMenuRefs({ flyTo, apDock, apOrbit, requestDock, hailTarget, scanTarget, autopilot, zoomToSystem });

setRenderRefs({
  autopilot, apTargetPos, gravityAt, getRefFrame,
  hitAsteroid, leadTarget, fmtPop,
});

setLoopRefs({
  effectiveTS, updateBodies, updateAsteroids, physicsStep,
  playerCombat, updateDocking, updateHyperspace, updateDeath, updateSpawning,
  damageShip, saveGame, render, updateHUD,
});

setSaveRefs({ loadSystem });
setHyperjumpRefs({ saveGame, computeZoomLimits });

setMouseRefs({ isInRadar });

setKeyboardRefs({
  toggleHelp, setTS: _setTS, cancelAutopilot,
  requestDock: () => requestDock(), hailTarget, fireMissile,
  toggleTab, closeDrawer, hideCtx, cycleTarget, autopilot,
  closeAllWindows: () => wm.closeAll(),
});

const hadSave = loadGame();
if (!hadSave) {
  game.visited = [game.systemId];
  loadSystem();
  const st = sys.mainStation;
  player.dockState = 'DOCKED'; player.dockStation = st;
  const dp = dockPoint(st); player.x = dp.x; player.y = dp.y; player.vx = st.vx; player.vy = st.vy;
  camera.x = player.x; camera.y = player.y;
  camera.scale = camera.minScale * 1.02;
  log('КОРАБЛЬ', 'Добро пожаловать на борт, капитан. Вы застыкованы: ' + st.name, '#7fe08a');
}

updateBodies();

debugPrintHulls();
applyShipToReactor(player, getHull(player.ship.hullId));

initTabs();
  initHelp();

  const windowsContainer = el('windows');
  const topbar = el('topbar');
  const bottomPanel = el('bottom-panel');
  const topOffset = topbar ? topbar.offsetHeight + 16 : 64;
  const bottomOffset = bottomPanel ? bottomPanel.offsetHeight : 168;

  const syncTabs = () => {
    document.querySelectorAll('#tabs button[data-tab]').forEach(b => {
      const on = wm.isOpen(b.dataset.tab);
      b.classList.toggle('on', on);
    });
  };

  const wm = createWindowManager({
    container: windowsContainer,
    topOffset,
    bottomOffset,
    onAction: handleAction,
    onStateChange: syncTabs,
  });

  setWindowToggle((tab) => wm.toggle(tab));

  wm.define('ship', { title: 'КОРАБЛЬ', render: drawerShip, defaultRect: { x: 20, y: 80, w: 420, h: 480 }, defaultDock: 'left' });
  wm.define('nav', { title: 'НАВИГАЦИЯ', render: drawerNav, defaultRect: { x: 460, y: 80, w: 420, h: 480 }, defaultDock: 'left' });
  wm.define('weapons', { title: 'ОРУЖИЕ', render: drawerWeapons, defaultRect: { x: 20, y: 80, w: 420, h: 360 }, defaultDock: 'right' });
  wm.define('cargo', { title: 'ТРЮМ', render: drawerCargo, defaultRect: { x: 460, y: 80, w: 420, h: 360 }, defaultDock: 'right' });
  wm.define('trade', { title: 'ТОРГОВЛЯ', render: drawerTrade, defaultRect: { x: 20, y: 80, w: 520, h: 480 }, defaultDock: 'bottom' });
  wm.define('comms', { title: 'СВЯЗЬ И ЖУРНАЛ', render: drawerComms, defaultRect: { x: 460, y: 80, w: 420, h: 480 }, defaultDock: 'bottom' });
  wm.define('system', { title: 'СИСТЕМА', render: drawerSystem, defaultRect: { x: 20, y: 80, w: 420, h: 360 }, defaultDock: 'right' });
  wm.define('shipyard', { title: 'ВЕРФЬ', render: renderShipyard, defaultRect: { x: 200, y: 80, w: 520, h: 560 }, defaultDock: 'right' });

  setShipyardRefs({
    open: () => wm.open('shipyard'),
    close: () => wm.close('shipyard'),
    refresh: () => wm.update(),
    saveGame,
  });

  wm.mount();
  const hadLayout = wm.restore();
  syncTabs();

  if (!hadLayout) {
    wm.open('ship');
    wm.open('nav');
  }

  setRenderDrawer(() => wm.update());
  setIsCommsOpen(() => wm.isOpen('comms'));
  setTabsRefs({
    cargoMass, stationPrice: null, buyGood, sellGood, jettison,
    refuelCost, refuel, repairCost, repairAll, buyMissile, buyUpgrade, payFine,
    getStationMissions, acceptMission, abandonMission,
    startJump, saveGame, loadGame, newGame,
    autopilot, apDesc, apETA, apDock, apOrbit, cancelAutopilot,
    undock, requestDock, hailTarget, scanTarget, toggleHelp, zoomToSystem, fmtPop,
    resize, updateTargetBox, renderDrawer: () => wm.update(),
  });

  setHudRefs({
    getRefFrame, cargoMass, autopilot, apDesc, apETA, fmtPop,
    renderDrawer: () => wm.update('trade'), isTradeOpen: () => wm.isOpen('trade'), planetTypeName, shipTypeName, astCompName, focusObject, effectiveTS, allowedTS,
  });

  initKeyboard();
  setToggleTab((tab) => wm.toggle(tab));
  initMouse();

resize();
addEventListener('resize', resize);
addEventListener('click', e => { if (!el('ctxmenu').contains(e.target)) hideCtx(); });
if (!localStorage.getItem('f2d_tut')) {
  localStorage.setItem('f2d_tut', '1');
  setTimeout(() => toast('Добро пожаловать! Вы на станции. Вкладка «Торговля» [5] — рынок, «Связь» [6] — миссии.', '', 9), 800);
  setTimeout(() => toast('Отстыкуйтесь (вкладка «Корабль» [1] → ОТСТЫКОВАТЬСЯ) и летите: W — тяга, A/D — поворот, Space — тормоз, X — САС.', '', 10), 5000);
  setTimeout(() => toast('Колесо мыши — масштаб от всей системы до корабля. Клик — цель, ПКМ — меню, [Y] — стыковка, [F1] — справка.', '', 10), 10000);
}
requestAnimationFrame(frame);
