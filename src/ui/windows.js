const STORAGE_KEY = 'frontier2d_windows';
const DOCK_ZONE = 24;
const MIN_W = 280;
const MIN_H = 180;

function createWindowManager(opts = {}) {
  const topOffset = opts.topOffset || 0;
  const bottomOffset = opts.bottomOffset || 0;
  const container = opts.container || null;
  const onAction = opts.onAction || (() => {});
  const onStateChange = opts.onStateChange || (() => {});

  const definitions = new Map();
  const states = new Map();
  let zCounter = 100;

  function defaultState(id, def) {
    const rect = def.defaultRect || { x: 100, y: 100, w: 420, h: 360 };
    return {
      id,
      mode: def.defaultDock || 'float',
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      z: zCounter++,
      minimized: false,
      open: false,
    };
  }

  function define(id, def) {
    definitions.set(id, def);
    if (!states.has(id)) {
      states.set(id, defaultState(id, def));
    }
  }

  function getState(id) {
    return states.get(id);
  }

  function getDef(id) {
    return definitions.get(id);
  }

  function bringToFront(id) {
    const st = states.get(id);
    if (st) st.z = zCounter++;
  }

  function syncWindowDOM(id) {
    if (!container) return;
    const st = states.get(id);
    if (!st) return;
    const winEl = container.querySelector(`[data-win-id="${id}"]`);
    if (!winEl) return;
    if (st.open) {
      winEl.classList.remove('hidden');
      if (st.minimized) winEl.classList.add('minimized');
      else winEl.classList.remove('minimized');
      updateWindowClasses(winEl, st);
      applyGeometry(winEl, st);
      renderWindow(id);
    } else {
      winEl.classList.add('hidden');
    }
    onStateChange();
  }

  function open(id) {
    const st = states.get(id);
    if (st) {
      st.open = true;
      bringToFront(id);
      syncWindowDOM(id);
      persist();
    }
  }

  function close(id) {
    const st = states.get(id);
    if (st) {
      st.open = false;
      syncWindowDOM(id);
      persist();
    }
  }

  function toggle(id) {
    const st = states.get(id);
    if (st) {
      if (st.open && st.minimized) {
        st.minimized = false;
        bringToFront(id);
      } else {
        st.open = !st.open;
        if (st.open) bringToFront(id);
      }
      syncWindowDOM(id);
      persist();
    }
  }

  function minimize(id) {
    const st = states.get(id);
    if (st) {
      st.minimized = true;
      syncWindowDOM(id);
      persist();
    }
  }

  function unminimize(id) {
    const st = states.get(id);
    if (st) {
      st.minimized = false;
      bringToFront(id);
      syncWindowDOM(id);
      persist();
    }
  }

  function setMode(id, mode) {
    const st = states.get(id);
    if (st && ['float', 'left', 'right', 'top', 'bottom'].includes(mode)) {
      st.mode = mode;
      syncWindowDOM(id);
      persist();
    }
  }

  function update(id) {
    if (id) {
      const st = states.get(id);
      if (st && st.open && !st.minimized) {
        renderWindow(id);
      }
    } else {
      for (const [winId, st] of states) {
        if (st.open && !st.minimized) renderWindow(winId);
      }
    }
  }

  function renderWindow(id) {
    const st = states.get(id);
    const def = definitions.get(id);
    if (!st || !def || !container) return;
    const winEl = container.querySelector(`[data-win-id="${id}"]`);
    if (!winEl) return;
    const bodyEl = winEl.querySelector('.win-body');
    if (bodyEl && typeof def.render === 'function') {
      const scroll = bodyEl.scrollTop;
      bodyEl.innerHTML = def.render();
      bodyEl.scrollTop = scroll;
    }
  }

  function layout() {
    const result = {};
    for (const [id, st] of states) {
      if (!st.open) continue;
      const def = definitions.get(id);
      if (!def) continue;
      result[id] = computeGeometry(st, def);
    }
    return result;
  }

  function computeGeometry(st, def) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const availTop = topOffset;
    const availBottom = vh - bottomOffset;
    const availHeight = availBottom - availTop;

    switch (st.mode) {
      case 'left':
        return { x: 0, y: availTop, w: st.w, h: availHeight };
      case 'right':
        return { x: vw - st.w, y: availTop, w: st.w, h: availHeight };
      case 'top':
        return { x: 0, y: availTop, w: vw, h: st.h };
      case 'bottom':
        return { x: 0, y: availBottom - st.h, w: vw, h: st.h };
      case 'float':
      default:
        return {
          x: clamp(st.x, 0, vw - MIN_W),
          y: clamp(st.y, availTop, availBottom - MIN_H),
          w: clamp(st.w, MIN_W, vw),
          h: clamp(st.h, MIN_H, availHeight),
        };
    }
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function persist() {
    const data = {};
    for (const [id, st] of states) {
      data[id] = { ...st };
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      for (const [id, saved] of Object.entries(data)) {
        const st = states.get(id);
        if (st) {
          Object.assign(st, saved);
          if (st.z >= zCounter) zCounter = st.z + 1;
          syncWindowDOM(id);
        }
      }
      onStateChange();
      return true;
    } catch (e) {
      return false;
    }
  }

  function isOpen(id) {
    const st = states.get(id);
    return st ? st.open : false;
  }

  function getAllStates() {
    const out = {};
    for (const [id, st] of states) out[id] = { ...st };
    return out;
  }

  function closeAll() {
    for (const [id, st] of states) {
      if (st.open) {
        st.open = false;
        syncWindowDOM(id);
      }
    }
    persist();
  }

  function mount() {
    if (!container) return;

    container.innerHTML = '';

    for (const [id, def] of definitions) {
      const st = states.get(id);
      if (!st) continue;
      const winEl = document.createElement('div');
      winEl.className = 'win';
      winEl.dataset.winId = id;
      winEl.style.zIndex = st.z;
      winEl.innerHTML = `
        <div class="win-head" data-action="drag">
          <span class="win-title">${def.title}</span>
          <div class="win-controls">
            <button class="win-btn" data-action="minimize" title="Свернуть">_</button>
            <button class="win-btn" data-action="dock-toggle" title="Стыковка/Плавание">□</button>
            <button class="win-btn" data-action="close" title="Закрыть">✕</button>
          </div>
        </div>
        <div class="win-body"></div>
        <div class="win-resize win-r" data-resize="r"></div>
        <div class="win-resize win-b" data-resize="b"></div>
        <div class="win-resize win-br" data-resize="br"></div>
      `;
      container.appendChild(winEl);
      applyGeometry(winEl, st);
      updateWindowClasses(winEl, st);
      if (!st.open) winEl.classList.add('hidden');
      if (st.minimized) winEl.classList.add('minimized');
    }

    attachListeners();
    for (const [id, st] of states) {
      if (st.open) syncWindowDOM(id);
    }
  }

  function applyGeometry(winEl, st) {
    const geom = computeGeometry(st, definitions.get(winEl.dataset.winId));
    if (st.mode === 'float') {
      winEl.style.left = geom.x + 'px';
      winEl.style.top = geom.y + 'px';
      winEl.style.width = geom.w + 'px';
      winEl.style.height = geom.h + 'px';
      winEl.style.removeProperty('--win-w');
      winEl.style.removeProperty('--win-h');
      winEl.style.removeProperty('--win-top');
      winEl.style.removeProperty('--win-bot');
    } else if (st.mode === 'left') {
      winEl.style.left = '0';
      winEl.style.top = '';
      winEl.style.width = '';
      winEl.style.height = '';
      winEl.style.setProperty('--win-w', geom.w + 'px');
      winEl.style.setProperty('--win-top', geom.y + 'px');
      winEl.style.setProperty('--win-h', geom.h + 'px');
    } else if (st.mode === 'right') {
      winEl.style.right = '0';
      winEl.style.top = '';
      winEl.style.width = '';
      winEl.style.height = '';
      winEl.style.setProperty('--win-w', geom.w + 'px');
      winEl.style.setProperty('--win-top', geom.y + 'px');
      winEl.style.setProperty('--win-h', geom.h + 'px');
    } else if (st.mode === 'top') {
      winEl.style.left = '0';
      winEl.style.top = geom.y + 'px';
      winEl.style.width = '';
      winEl.style.height = '';
      winEl.style.setProperty('--win-h', geom.h + 'px');
      winEl.style.setProperty('--win-top', geom.y + 'px');
    } else if (st.mode === 'bottom') {
      winEl.style.left = '0';
      winEl.style.bottom = (window.innerHeight - geom.y - geom.h) + 'px';
      winEl.style.width = '';
      winEl.style.height = '';
      winEl.style.setProperty('--win-h', geom.h + 'px');
      winEl.style.setProperty('--win-bot', (window.innerHeight - geom.y - geom.h) + 'px');
    }
    winEl.style.zIndex = st.z;
  }

  function applyAllGeometry() {
    for (const [id, st] of states) {
      if (!st.open) continue;
      const winEl = container.querySelector(`[data-win-id="${id}"]`);
      if (winEl) applyGeometry(winEl, st);
    }
  }

  function updateWindowClasses(winEl, st) {
    winEl.classList.remove('dock-left', 'dock-right', 'dock-top', 'dock-bottom', 'float');
    winEl.classList.add(st.mode === 'float' ? 'float' : 'dock-' + st.mode);
  }

  function attachListeners() {
    let dragState = null;
    let resizeState = null;

    container.addEventListener('mousedown', (e) => {
      const btn = e.target.closest('.win-btn');
      if (btn) {
        const winEl = btn.closest('.win');
        const id = winEl.dataset.winId;
        const action = btn.dataset.action;
        bringToFront(id);
        applyAllGeometry();
        switch (action) {
          case 'close': close(id); break;
          case 'minimize': {
            const st = states.get(id);
            if (st.minimized) unminimize(id);
            else minimize(id);
            break;
          }
          case 'dock-toggle': {
            const st = states.get(id);
            if (st.mode === 'float') {
              const dock = detectDock(st.x + st.w / 2, st.y + st.h / 2);
              if (dock) setMode(id, dock);
            } else {
              st.x = Math.round((window.innerWidth - st.w) / 2);
              st.y = Math.round((window.innerHeight - bottomOffset - st.h) / 2);
              setMode(id, 'float');
            }
            break;
          }
        }
        e.preventDefault();
        return;
      }

      const resizeHandle = e.target.closest('.win-resize');
      if (resizeHandle) {
        const winEl = resizeHandle.closest('.win');
        const id = winEl.dataset.winId;
        const st = states.get(id);
        if (st.mode !== 'float') return;
        bringToFront(id);
        applyAllGeometry();
        resizeState = {
          id,
          dir: resizeHandle.dataset.resize,
          startX: e.clientX,
          startY: e.clientY,
          startW: st.w,
          startH: st.h,
          startX_pos: st.x,
          startY_pos: st.y,
        };
        winEl.classList.add('resizing');
        e.preventDefault();
        return;
      }

      const head = e.target.closest('.win-head');
      if (head && head.dataset.action === 'drag') {
        const winEl = head.closest('.win');
        const id = winEl.dataset.winId;
        const st = states.get(id);
        if (st.mode !== 'float') return;
        bringToFront(id);
        applyAllGeometry();
        dragState = {
          id,
          startX: e.clientX,
          startY: e.clientY,
          startLeft: st.x,
          startTop: st.y,
        };
        winEl.classList.add('dragging');
        e.preventDefault();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (dragState) {
        const st = states.get(dragState.id);
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        st.x = dragState.startLeft + dx;
        st.y = dragState.startTop + dy;
        applyGeometry(container.querySelector(`[data-win-id="${dragState.id}"]`), st);
      }
      if (resizeState) {
        const st = states.get(resizeState.id);
        const dx = e.clientX - resizeState.startX;
        const dy = e.clientY - resizeState.startY;
        const def = definitions.get(resizeState.id);
        const geom = computeGeometry(st, def);
        const maxW = window.innerWidth - geom.x;
        const maxH = (window.innerHeight - bottomOffset) - geom.y;
        switch (resizeState.dir) {
          case 'r':
            st.w = clamp(resizeState.startW + dx, MIN_W, maxW);
            break;
          case 'b':
            st.h = clamp(resizeState.startH + dy, MIN_H, maxH);
            break;
          case 'br':
            st.w = clamp(resizeState.startW + dx, MIN_W, maxW);
            st.h = clamp(resizeState.startH + dy, MIN_H, maxH);
            break;
        }
        applyGeometry(container.querySelector(`[data-win-id="${resizeState.id}"]`), st);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (dragState) {
        const st = states.get(dragState.id);
        const winEl = container.querySelector(`[data-win-id="${dragState.id}"]`);
        winEl.classList.remove('dragging');
        const dock = detectDock(st.x + st.w / 2, st.y + st.h / 2);
        if (dock) {
          setMode(dragState.id, dock);
          applyAllGeometry();
        } else {
          persist();
        }
        dragState = null;
      }
      if (resizeState) {
        const winEl = container.querySelector(`[data-win-id="${resizeState.id}"]`);
        winEl.classList.remove('resizing');
        persist();
        resizeState = null;
      }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (btn) {
        const act = btn.dataset.act;
        const id = btn.dataset.id || '';
        onAction(act, id);
        e.stopPropagation();
      }
      const winEl = e.target.closest('.win');
      if (winEl && !e.target.closest('.win-btn') && !e.target.closest('.win-resize')) {
        const id = winEl.dataset.winId;
        bringToFront(id);
        applyAllGeometry();
      }
    });

    window.addEventListener('resize', () => {
      applyAllGeometry();
    });
  }

  function detectDock(cx, cy) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const availTop = topOffset;
    const availBottom = vh - bottomOffset;
    if (cx < DOCK_ZONE) return 'left';
    if (cx > vw - DOCK_ZONE) return 'right';
    if (cy < availTop + DOCK_ZONE) return 'top';
    if (cy > availBottom - DOCK_ZONE) return 'bottom';
    return null;
  }

  return {
    define,
    getState,
    getDef,
    open,
    close,
    closeAll,
    toggle,
    minimize,
    unminimize,
    setMode,
    bringToFront,
    update,
    layout,
    persist,
    restore,
    isOpen,
    getAllStates,
    mount,
    _internal: { computeGeometry, clamp, DOCK_ZONE, MIN_W, MIN_H },
  };
}

export { createWindowManager, STORAGE_KEY };