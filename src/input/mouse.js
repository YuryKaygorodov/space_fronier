import { canvas, camera, ui, W, H } from '../game/state.js';
import { Snd } from '../core/audio.js';
import { tooltipCheck } from '../ui/tooltip.js';
import { selectObject } from '../ui/targets.js';
import { openCtx, hideCtx } from '../ui/contextMenu.js';
import { pickAt } from '../ui/targets.js';

let _isInRadar;

export function setMouseRefs(refs) { _isInRadar = refs.isInRadar; }

export const mouse = { x: 0, y: 0, down: false, btn: 0, drag: false, sx: 0, sy: 0, camx: 0, camy: 0 };

export function initMouse() {
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); Snd.init();
    let f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.003 : e.shiftKey ? 0.0004 : 0.0012));
    camera.zoomAt(e.clientX, e.clientY, f);
  }, { passive: false });

  canvas.addEventListener('mousedown', e => {
    Snd.init(); hideCtx();
    mouse.down = true; mouse.btn = e.button; mouse.drag = false;
    mouse.sx = e.clientX; mouse.sy = e.clientY;
    mouse.camx = camera.x; mouse.camy = camera.y;
  });

  addEventListener('mousemove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (mouse.down && (mouse.btn === 1 || mouse.btn === 0)) {
      const dx = e.clientX - mouse.sx, dy = e.clientY - mouse.sy;
      if (mouse.drag || Math.hypot(dx, dy) > 5) {
        mouse.drag = true; ui.follow = false;
        camera.x = mouse.camx - dx / camera.scale;
        camera.y = mouse.camy - dy / camera.scale;
      }
    }
    tooltipCheck(e.clientX, e.clientY);
  });

  addEventListener('mouseup', e => {
    if (!mouse.down) return; mouse.down = false;
    const inRadar = _isInRadar && _isInRadar(e.clientX, e.clientY);
    if (mouse.drag) { mouse.drag = false; return; }
    if (inRadar && e.button === 0) { ui.radarMode = ui.radarMode === 'local' ? 'system' : 'local'; Snd.click(); return; }
    if (e.button === 0) {
      const o = pickAt(e.clientX, e.clientY);
      selectObject(o);
    } else if (e.button === 2) { openCtx(e.clientX, e.clientY); }
  });

  canvas.addEventListener('dblclick', e => {
    const o = pickAt(e.clientX, e.clientY);
    if (o) { camera.x = o.x; camera.y = o.y; ui.follow = false; }
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('pointerdown', () => Snd.init(), { once: true });
}
