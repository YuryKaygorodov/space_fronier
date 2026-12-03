import { game, ui, logArr } from '../game/state.js';
import { el } from '../core/utils.js';

let _renderDrawer = null;
let _isCommsOpen = () => false;
export function setRenderDrawer(fn) { _renderDrawer = fn; }
export function setIsCommsOpen(fn) { _isCommsOpen = fn; }

export function toast(msg, cls = '', dur = 5) {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = msg;
  el('toasts').appendChild(t);
  const kill = () => t.remove();
  t.onclick = kill;
  setTimeout(kill, dur * 1000);
  while (el('toasts').children.length > 5) el('toasts').firstChild.remove();
}

export function log(tag, msg, color = '#bfe8ff') {
  logArr.push({ t: game.time, tag, msg, color });
  if (logArr.length > 120) logArr.shift();
  if (_isCommsOpen() && _renderDrawer) _renderDrawer();
}
