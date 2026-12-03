import { el, clamp, fmtDist } from '../core/utils.js';
import { player, sys, ui, camera, W, H, game } from '../game/state.js';
import { GOODB } from '../data/goods.js';
import { toast } from './toast.js';
import { selectObject, focusObject, pickAt } from './targets.js';

let _flyTo, _apDock, _apOrbit, _requestDock, _hailTarget, _scanTarget, _autopilot, _zoomToSystem;

export function setContextMenuRefs(refs) {
  _flyTo = refs.flyTo; _apDock = refs.apDock; _apOrbit = refs.apOrbit;
  _requestDock = refs.requestDock; _hailTarget = refs.hailTarget; _scanTarget = refs.scanTarget;
  _autopilot = refs.autopilot; _zoomToSystem = refs.zoomToSystem;
}

export function openCtx(sx, sy) {
  const o = pickAt(sx, sy);
  const m = el('ctxmenu'); m.innerHTML = '';
  const add = (label, fn) => {
    const d = document.createElement('div');
    d.textContent = label;
    d.onclick = () => { hideCtx(); fn(); };
    m.appendChild(d);
  };
  if (o) {
    const hd = document.createElement('div');
    hd.className = 'hd'; hd.textContent = o.name || o.kind;
    m.appendChild(hd);
    if (o.kind === 'station') {
      add('▸ Лететь', () => _flyTo(o));
      add('▸ Автопилот: стыковка', () => _apDock(o));
      add('▸ Запросить стыковку [Y]', () => _requestDock(o));
      add('▸ Цель', () => selectObject(o));
    } else if (o.kind === 'planet') {
      add('▸ Лететь', () => _flyTo(o));
      add('▸ Выйти на орбиту', () => _apOrbit(o));
      add('▸ Цель', () => selectObject(o));
    } else if (o.kind === 'ship') {
      add('▸ Цель', () => selectObject(o));
      add('▸ Лететь', () => _flyTo(o));
      add('▸ Атака', () => { selectObject(o); ui.attackMode = true; toast('Режим атаки: ' + o.name, 'bad', 3); });
      add('▸ Вызов [H]', () => { selectObject(o); _hailTarget(); });
      add('▸ Сканировать', () => { selectObject(o); _scanTarget(); });
    } else if (o.kind === 'asteroid') {
      add('▸ Цель (добыча)', () => selectObject(o));
      add('▸ Лететь', () => _flyTo(o));
    } else if (o.kind === 'pod') {
      add('▸ Лететь', () => _flyTo(o));
      add('▸ Инфо', () => toast('Грузовой контейнер: ' + GOODB[o.good].n, '', 4));
    } else if (o.kind === 'star') {
      add('▸ Инфо', () => toast(sys.name + ' ' + sys.star.cls, '', 4));
    }
  } else {
    const w = camera.s2w(sx, sy);
    const hd = document.createElement('div');
    hd.className = 'hd'; hd.textContent = 'Космос: ' + fmtDist(Math.hypot(w.x, w.y)) + ' от звезды';
    m.appendChild(hd);
    add('▸ Лететь сюда', () => { _autopilot.mode = 'goto'; _autopilot.target = null; _autopilot.point = { x: w.x, y: w.y }; toast('Автопилот: курс проложен', 'ok', 2); });
    add('▸ Центрировать камеру', () => { camera.x = w.x; camera.y = w.y; ui.follow = false; });
    add('▸ Вся система', () => _zoomToSystem());
  }
  m.style.left = clamp(sx, 0, W - 190) + 'px';
  m.style.top = clamp(sy, 0, H - 220) + 'px';
  m.classList.remove('hidden');
}

export function hideCtx() { el('ctxmenu').classList.add('hidden'); }
