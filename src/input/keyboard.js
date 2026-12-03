import { keys } from '../game/physics.js';
import { game, player, ui } from '../game/state.js';
import { Snd } from '../core/audio.js';
import { toast } from '../ui/toast.js';
import { el } from '../core/utils.js';

let _toggleHelp, _setTS, _cancelAutopilot, _requestDock, _hailTarget, _fireMissile;
let _toggleTab, _closeDrawer, _hideCtx, _cycleTarget, _closeAllWindows;
let _autopilot;

export function setKeyboardRefs(refs) {
  _toggleHelp = refs.toggleHelp; _setTS = refs.setTS; _cancelAutopilot = refs.cancelAutopilot;
  _requestDock = refs.requestDock; _hailTarget = refs.hailTarget; _fireMissile = refs.fireMissile;
  _toggleTab = refs.toggleTab; _closeDrawer = refs.closeDrawer; _hideCtx = refs.hideCtx;
  _cycleTarget = refs.cycleTarget; _autopilot = refs.autopilot;
  _closeAllWindows = refs.closeAllWindows;
}

export function setToggleTab(fn) {
  _toggleTab = fn;
}

export function initKeyboard() {
  addEventListener('keydown', e => {
    Snd.init();
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'F1') { _toggleHelp(); return; }
    if (e.code === 'Escape') { if (_closeAllWindows) _closeAllWindows(); _hideCtx(); el('help').classList.add('hidden'); return; }
    if (game.state === 'HYPERSPACE' || player.dead) return;
    const D = e.code;
    if (D.startsWith('Digit')) {
      const n = +D.slice(5);
      const tabs = ['ship', 'nav', 'weapons', 'cargo', 'trade', 'comms', 'system'];
      if (n >= 1 && n <= 7) _toggleTab(tabs[n - 1]);
    } else if (D === 'KeyX') { player.sas = !player.sas; toast('САС ' + (player.sas ? 'ВКЛ' : 'ВЫКЛ'), 'ok', 2); Snd.click(); }
    else if (D === 'KeyV') { game.settings.prediction = !game.settings.prediction; Snd.click(); }
    else if (D === 'KeyR') { ui.radarMode = ui.radarMode === 'local' ? 'system' : 'local'; Snd.click(); }
    else if (D === 'KeyG') { game.settings.grid = !game.settings.grid; Snd.click(); }
    else if (D === 'KeyO') { game.settings.orbits = !game.settings.orbits; Snd.click(); }
    else if (D === 'KeyL') { game.settings.labels = !game.settings.labels; Snd.click(); }
    else if (D === 'KeyF') { ui.cameraLock = null; ui.follow = true; toast('Камера следует за кораблём', 'ok', 2); }
    else if (D === 'KeyN') { if (ui.target) { ui.cameraLock = ui.target; ui.follow = false; toast('Камера зафиксирована на ' + (ui.target.name || ui.target.id || 'цели'), 'ok', 2); } else { toast('Нет выбранной цели', 'warn', 2); } }
    else if (D === 'KeyP') { game.paused = !game.paused; toast(game.paused ? 'ПАУЗА' : 'Продолжение', 'warn', 2); }
    else if (D === 'KeyY') { _requestDock(); }
    else if (D === 'KeyH') { _hailTarget(); }
    else if (D === 'KeyK') { _fireMissile(); }
    else if (D === 'KeyM') { player.mining = !player.mining; toast('Горный лазер ' + (player.mining ? 'ВКЛ' : 'ВЫКЛ'), 'ok', 2); Snd.click(); }
    else if (D === 'KeyC') { player.reactor.radiatorsOpen = !player.reactor.radiatorsOpen; toast('Радиаторы ' + (player.reactor.radiatorsOpen ? 'раскрыты' : 'убраны'), 'ok', 2); Snd.click(); }
    else if (D === 'Comma') { _setTS(game.tsIdx - 1); }
    else if (D === 'Period') { _setTS(game.tsIdx + 1); }
    else if (D === 'Tab') { _cycleTarget(e.shiftKey ? -1 : 1); }
    else if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE'].includes(D)) {
      if (_autopilot && _autopilot.mode) _cancelAutopilot('Ручное управление');
    }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
}
