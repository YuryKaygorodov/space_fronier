import { listHulls, getHull } from '../shipyard-core/hulls.js';
import { listWeapons, CAT_LABELS, SLOT_SIZES, FACINGS } from '../shipyard-core/catalog.js';

const hulls = listHulls();
let currentId = hulls.length ? hulls[0].id : null;
let working = null;
let selectedSlot = null;
let snap = true;
let showGrid = false;
let spriteEl = null;

let mode = 'slots';
let drawPts = null;

let zoom = 1;
let curSw = 0, curSh = 0;
let addType = 'external';

// --- Оружейный режим дизайнера ---
let designerMode = 'hull';
const weapons = listWeapons();
let curWeaponId = weapons.length ? weapons[0].id : null;
let workingWeapon = null;
let selectedMuzzle = -1;
let zoomW = 1;
let curWsw = 0, curWsh = 0;
let weaponImgEl = null;
let weaponAnim = null;
let previewFrame = null; // скраббер кадра (null = не выбран)
let testSpeed = 1;
let weaponFramesDir = null;   // если оружие хранится папкой 1.png..N.png
let weaponFrameImgs = null;   // массив {img,ok} для папки
const WEAPON_CATS = ['cannon', 'laser', 'mininglaser', 'missilelauncher'];

const STEP = 0.01;
const FINE = 0.001;

const $ = (id) => document.getElementById(id);
const sideEl = $('d-hulls');
const canvasEl = $('d-canvas');
const jsonEl = $('d-json');
const copyBtn = $('d-copy');
const selEl = $('d-selected');
const infoEl = $('d-info');
const snapBtn = $('d-snap');
const gridBtn = $('d-grid');
const resetBtn = $('d-reset');
const modeSlotsBtn = $('d-mode-slots');
const modeContourBtn = $('d-mode-contour');
const contourToolsEl = $('d-contour-tools');
const closeBtn = $('d-close');
const undoBtn = $('d-undo');
const clearBtn = $('d-clear');
const x2Btn = $('d-x2');
const zoomBtn = $('d-zoomreset');
const slotsToolsEl = $('d-slots-tools');
const addSlotBtns = {
  weapon: $('d-add-weapon'),
  external: $('d-add-external'),
  internal: $('d-add-internal'),
  software: $('d-add-software'),
};
const removeSlotBtn = $('d-remove-slot');
const objHullBtn = $('d-obj-hull');
const objWeaponBtn = $('d-obj-weapon');
const titleEl = $('d-title');
const jsonTitleEl = $('d-json-title');
const hullPaneEl = $('d-hull-pane');
const weaponPaneEl = $('d-weapon-pane');
const weaponsEl = $('d-weapons');
const wpanelEl = $('d-wpanel');
const wNewBtn = $('d-w-new');
const wAddMuzzleBtn = $('d-w-addmuzzle');
const wDelMuzzleBtn = $('d-w-delmuzzle');
const wTestBtn = $('d-w-test');
const wZoomBtn = $('d-w-zoomreset');
const wSpeedSel = $('d-w-speed');

console.log('[designer] Корпусов:', hulls.length, hulls.map(h => h.id).join(', '));

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snapV = (v) => snap ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000;
const fmtPos = (p) => '[' + p[0].toFixed(2) + ', ' + p[1].toFixed(2) + ']';
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const wf = (v) => + (+v).toFixed(3);
const findSlot = (id) => working ? working.slots.find(s => s.id === id) : null;
const hasOutline = () => working && Array.isArray(working.outline) && working.outline.length >= 3;
const isDrawing = () => !!drawPts;

function loadHullData(h) {
  const w = h ? structuredClone(h) : null;
  if (w && Array.isArray(w.outline) && w.outline.length < 3) w.outline = null;
  return w;
}

// --- Slot add/remove -------------------------------------------------------

const SLOT_PREFIX = { weapon: 'W', external: 'E', internal: 'I', software: 'S' };

function nextSlotId(type) {
  const prefix = SLOT_PREFIX[type] || 'X';
  let n = 1;
  while (working.slots.some(s => s.id === prefix + n)) n++;
  return prefix + n;
}

function addSlot(type, pos) {
  if (!working) return null;
  const s = {
    id: nextSlotId(type),
    type,
    pos: pos ? [clamp01(snapV(pos[0])), clamp01(snapV(pos[1]))] : [0.5, 0.5],
  };
  working.slots.push(s);
  selectedSlot = s.id;
  // slotsToolsEl may be null in slots mode? no, always present. Just render.
  render();
  return s;
}

function removeSlot(id) {
  if (!working) return;
  const idx = working.slots.findIndex(s => s.id === id);
  if (idx < 0) return;
  working.slots.splice(idx, 1);
  if (selectedSlot === id) selectedSlot = null;
  render();
}

function selectHull(id) {
  currentId = id;
  working = loadHullData(getHull(id));
  selectedSlot = null;
  drawPts = null;
  render();
}

function setMode(m) {
  mode = m;
  if (m === 'slots') drawPts = null;
  selectedSlot = null;
  render();
}

function resetHull() {
  working = loadHullData(getHull(currentId));
  selectedSlot = null;
  drawPts = null;
  render();
}

function moveSlot(id, x, y) {
  const s = findSlot(id);
  if (!s) return;
  s.pos[0] = clamp01(snapV(x));
  s.pos[1] = clamp01(snapV(y));
  const m = spriteEl && spriteEl.querySelector('.d-slot[data-slot="' + id + '"]');
  if (m) {
    m.style.left = (s.pos[0] * 100).toFixed(2) + '%';
    m.style.top = (s.pos[1] * 100).toFixed(2) + '%';
  }
  renderPanel();
  renderJson();
}

function updateSlotField(field, val) {
  const s = selectedSlot && findSlot(selectedSlot);
  if (!s) return;
  if (val === '' || val === undefined) delete s[field];
  else s[field] = val;
  renderJson();
  renderSprite();
  renderInfo();
}

function clearContour() {
  if (working) working.outline = null;
  drawPts = null;
  render();
}

function undoPoint() {
  if (!drawPts || !drawPts.length) return;
  drawPts.pop();
  if (!drawPts.length) drawPts = null;
  renderSprite();
  renderPanel();
  renderContourTools();
  renderJson();
}

function closeContour() {
  if (!drawPts || drawPts.length < 3) return;
  if (working) working.outline = drawPts.map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]);
  drawPts = null;
  renderSprite();
  renderPanel();
  renderContourTools();
  renderJson();
}

function closestOnSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = a[0] + t * dx, cy = a[1] + t * dy;
  return { pt: [cx, cy], d: Math.hypot(px - cx, py - cy) };
}

function edgeInsert(e) {
  if (!hasOutline() || !spriteEl) return false;
  const rect = spriteEl.getBoundingClientRect();
  const px = e.clientX, py = e.clientY;
  const N = working.outline.length;
  let best = -1, bestD = 10, bestPt = null;
  for (let i = 0; i < N; i++) {
    const a = [rect.left + working.outline[i][0] * rect.width, rect.top + working.outline[i][1] * rect.height];
    const b = [rect.left + working.outline[(i + 1) % N][0] * rect.width, rect.top + working.outline[(i + 1) % N][1] * rect.height];
    const c = closestOnSeg(px, py, a, b);
    if (c.d < bestD) { bestD = c.d; best = i; bestPt = c.pt; }
  }
  if (best < 0) return false;
  const nx = clamp01(snapV((bestPt[0] - rect.left) / rect.width));
  const ny = clamp01(snapV((bestPt[1] - rect.top) / rect.height));
  working.outline.splice(best + 1, 0, [nx, ny]);
  renderSprite();
  renderJson();
  renderInfo();
  return true;
}

function subdivide() {
  if (!hasOutline()) return;
  const o = working.outline, N = o.length, out = [];
  for (let i = 0; i < N; i++) {
    const a = o[i], b = o[(i + 1) % N];
    out.push(a);
    out.push([+((a[0] + b[0]) / 2).toFixed(4), +((a[1] + b[1]) / 2).toFixed(4)]);
  }
  working.outline = out;
  renderSprite();
  renderJson();
  renderInfo();
}

function fitSize() {
  const pad = 36;
  const vw = Math.max(60, canvasEl.clientWidth - pad);
  const vh = Math.max(60, canvasEl.clientHeight - pad);
  const aspect = working.bbox.w / working.bbox.h;
  const sw = Math.min(vw, vh * aspect) * zoom;
  curSw = sw;
  curSh = sw / aspect;
}

function renderMode() {
  modeSlotsBtn.classList.toggle('on', mode === 'slots');
  modeContourBtn.classList.toggle('on', mode === 'contour');
  contourToolsEl.classList.toggle('d-hidden', mode !== 'contour');
  slotsToolsEl.classList.toggle('d-hidden', mode !== 'slots');
}

function renderTools() {
  snapBtn.textContent = 'Шаг ' + (snap ? '0.01' : '0.001');
  snapBtn.classList.toggle('on', snap);
  gridBtn.textContent = 'Сетка ' + (showGrid ? 'ВКЛ' : 'ВЫКЛ');
  gridBtn.classList.toggle('on', showGrid);
  zoomBtn.textContent = 'Зум ' + Math.round(zoom * 100) + '%';
  removeSlotBtn.disabled = !working || !selectedSlot;
}

function renderContourTools() {
  closeBtn.disabled = !(isDrawing() && drawPts.length >= 3);
  undoBtn.disabled = !isDrawing();
  x2Btn.disabled = !hasOutline();
  clearBtn.disabled = !hasOutline() && !isDrawing();
}

function renderHullList() {
  sideEl.innerHTML = hulls.map(h => {
    const oc = (Array.isArray(h.outline) && h.outline.length >= 3) ? ' · ◆' : '';
    return `<button data-hull="${h.id}" class="${h.id === currentId ? 'on' : ''}">${h.name} <span class="hint">T${h.techTier} · ${h.slots.length}сл${oc}</span></button>`;
  }).join('');
  sideEl.querySelectorAll('button[data-hull]').forEach(b => { b.onclick = () => selectHull(b.dataset.hull); });
}

function renderInfo() {
  if (designerMode === 'weapon') {
    if (!workingWeapon) { infoEl.textContent = ''; return; }
    const w = workingWeapon;
    infoEl.innerHTML = `bbox <b>${w.bbox.w}×${w.bbox.h}</b> · frames <b>${w.frameCount}</b> · дул <b>${w.muzzlePoints.length}</b> · ${w.cat} · ${w.slotSize}/${w.variant}`;
    return;
  }
  if (!working) { infoEl.textContent = ''; return; }
  const oc = hasOutline() ? ' · контур <b>' + working.outline.length + ' точек</b>' : '';
  infoEl.innerHTML = `bbox <b>${working.bbox.w}×${working.bbox.h}</b> · слотов <b>${working.slots.length}</b> · tier ${working.techTier}${oc}`;
}

function renderPanel() {
  if (mode === 'contour') {
    if (hasOutline()) {
      selEl.innerHTML = `<b style="color:var(--ok)">Контур замкнут</b> <span class="hint">${working.outline.length} точек</span><div class="hint" style="margin-top:2px">Тащите вершины · клик по ребру — вставить точку · «×2» — удвоить · «Очистить» — заново.</div>`;
    } else if (isDrawing()) {
      selEl.innerHTML = `<b style="color:var(--warn)">Рисование…</b> ${drawPts.length} точка(ек)<div class="hint" style="margin-top:2px">Кликайте по спрайту. Клик по 1-й точке (или «Замкнуть») закроет контур.</div>`;
    } else {
      selEl.innerHTML = '<span class="hint">Кликните по спрайту, чтобы поставить первую точку контура.</span>';
    }
    return;
  }
  if (!working || !selectedSlot) {
    selEl.innerHTML = '<span class="hint">Кликните маркер слота. Перетаскивайте мышью или ←↑↓→.</span>';
    return;
  }
  const s = findSlot(selectedSlot);
  if (!s) { selEl.innerHTML = ''; return; }
  const extras = [];
  if (s.cat) extras.push(s.cat);
  if (s.facing) extras.push(s.facing);
  if (s.size) extras.push(s.size);
  if (s.variant) extras.push(s.variant);

  const selSize = ['', ...SLOT_SIZES].map(v => `<option value="${v}" ${s.size === v || (!s.size && v === '') ? 'selected' : ''}>${v || '—'}</option>`).join('');
  const selFacing = ['', ...FACINGS].map(v => `<option value="${v}" ${s.facing === v || (!s.facing && v === '') ? 'selected' : ''}>${v || '—'}</option>`).join('');
  const VARIANTS = ['fixed', 'turret', 'missile', 'universal'];
  const selVariant = ['', ...VARIANTS].map(v => `<option value="${v}" ${s.variant === v || (!s.variant && v === '') ? 'selected' : ''}>${v || '—'}</option>`).join('');
  const selCat = ['', ...Object.keys(CAT_LABELS)].map(v => `<option value="${v}" ${s.cat === v || (!s.cat && v === '') ? 'selected' : ''}>${v ? CAT_LABELS[v] : '—'}</option>`).join('');

  selEl.innerHTML = `
    <b style="color:var(--acc)">${s.id}</b> <span class="hint">${s.type}${extras.length ? ' · ' + extras.join(' · ') : ''}</span>
    <div style="margin-top:3px">pos: <b style="color:var(--ok)">${fmtPos(s.pos)}</b> <span class="hint">шаг ${(snap ? STEP : FINE).toFixed(3)}</span></div>
    <div class="d-row"><label>size</label><select data-k="size">${selSize}</select></div>
    <div class="d-row"><label>facing</label><select data-k="facing">${selFacing}</select></div>
    <div class="d-row"><label>variant</label><select data-k="variant">${selVariant}</select></div>
    <div class="d-row"><label>cat</label><select data-k="cat">${selCat}</select></div>
  `;
  selEl.querySelectorAll('select[data-k]').forEach(sel => {
    sel.onchange = () => updateSlotField(sel.dataset.k, sel.value);
  });
}

function renderSprite() {
  if (!working) { canvasEl.innerHTML = '<div class="hint">Корпус не выбран</div>'; spriteEl = null; return; }
  const gridStyle = showGrid
    ? 'background-image:linear-gradient(rgba(127,212,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(127,212,255,.08) 1px,transparent 1px);background-size:10% 10%;'
    : '';
  const slotsDim = mode === 'contour' ? 'opacity:.2;pointer-events:none;' : '';
  const slotsHtml = working.slots.map(s => {
    const sel = mode === 'slots' && selectedSlot === s.id;
    const ring = sel ? 'box-shadow:0 0 0 2px var(--bgp),0 0 0 4px #fff;' : '';
    return `<div class="d-slot ${s.type}" data-slot="${s.id}" title="${s.id} · ${s.type}" style="left:${(s.pos[0] * 100).toFixed(2)}%;top:${(s.pos[1] * 100).toFixed(2)}%;${ring};${slotsDim}"></div>`;
  }).join('');

  let svgHtml = '', vertsHtml = '';
  if (mode === 'contour') {
    const pts = hasOutline() ? working.outline : (drawPts || []);
    if (pts.length) {
      const poly = pts.map(p => (p[0] * 100).toFixed(2) + ',' + (p[1] * 100).toFixed(2)).join(' ');
      const lp = pts[pts.length - 1];
      if (hasOutline()) {
        svgHtml = `<svg class="d-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${poly}" fill="rgba(127,212,255,.12)" stroke="#7fd4ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
      } else {
        svgHtml = `<svg class="d-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${poly}" fill="none" stroke="#7fd4ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/><line id="d-preview" x1="${(lp[0] * 100).toFixed(2)}" y1="${(lp[1] * 100).toFixed(2)}" x2="${(lp[0] * 100).toFixed(2)}" y2="${(lp[1] * 100).toFixed(2)}" stroke="#7fd4ff" stroke-width="1" stroke-dasharray="1.6,1.6" vector-effect="non-scaling-stroke" opacity=".6"/></svg>`;
      }
      vertsHtml = pts.map((p, i) => {
        const first = i === 0;
        const closeTarget = isDrawing() && first && pts.length >= 3;
        const ring = closeTarget
          ? 'box-shadow:0 0 0 2px var(--bgp),0 0 0 5px var(--ok);'
          : (isDrawing() && first ? 'box-shadow:0 0 0 2px var(--bgp),0 0 0 4px var(--warn);' : '');
        return `<div class="d-vertex" data-idx="${i}" title="вершина ${i + 1}" style="left:${(p[0] * 100).toFixed(2)}%;top:${(p[1] * 100).toFixed(2)}%;${ring}"></div>`;
      }).join('');
    }
  }

  canvasEl.innerHTML = `<div id="d-sprite" style="position:relative;border:1px solid var(--line);background:rgba(0,0,0,.35);${gridStyle}">
    <img src="/${working.sprite}" alt="" style="width:100%;height:auto;display:block;pointer-events:none" onerror="this.style.display='none'">
    ${svgHtml}${slotsHtml}${vertsHtml}
  </div>`;
  spriteEl = document.getElementById('d-sprite');

  fitSize();
  spriteEl.style.width = curSw + 'px';
  spriteEl.style.height = curSh + 'px';

  if (mode === 'slots') {
    spriteEl.querySelectorAll('.d-slot').forEach(m => m.addEventListener('pointerdown', (e) => startSlotDrag(e, m.dataset.slot, m)));
    spriteEl.addEventListener('pointerdown', (e) => {
      if (e.shiftKey) {
        const p = spriteToNorm(e);
        if (p) addSlot(addType, p);
      } else if (e.target === spriteEl) {
        selectedSlot = null;
        updateRings();
        renderPanel();
      }
    });
  } else {
    spriteEl.addEventListener('pointerdown', onSpritePointerDown);
    spriteEl.addEventListener('pointermove', onSpritePointerMove);
    spriteEl.querySelectorAll('.d-vertex').forEach(v => v.addEventListener('pointerdown', (e) => onVertexPointerDown(e, +v.dataset.idx)));
  }
}

function updateRings() {
  if (!spriteEl) return;
  spriteEl.querySelectorAll('.d-slot').forEach(m => {
    m.style.boxShadow = (m.dataset.slot === selectedSlot) ? '0 0 0 2px var(--bgp),0 0 0 4px #fff' : '';
  });
}

function spriteToNorm(e) {
  if (!spriteEl) return null;
  const rect = spriteEl.getBoundingClientRect();
  return [clamp01(snapV((e.clientX - rect.left) / rect.width)), clamp01(snapV((e.clientY - rect.top) / rect.height))];
}

function startSlotDrag(e, slotId, markerEl) {
  e.stopPropagation();
  e.preventDefault();
  selectedSlot = slotId;
  updateRings();
  renderPanel();
  markerEl.setPointerCapture(e.pointerId);
  const onMove = (ev) => {
    const p = spriteToNorm(ev);
    if (p) moveSlot(slotId, p[0], p[1]);
  };
  const onUp = (ev) => {
    markerEl.releasePointerCapture(ev.pointerId);
    markerEl.removeEventListener('pointermove', onMove);
    markerEl.removeEventListener('pointerup', onUp);
    markerEl.removeEventListener('pointercancel', onUp);
  };
  markerEl.addEventListener('pointermove', onMove);
  markerEl.addEventListener('pointerup', onUp);
  markerEl.addEventListener('pointercancel', onUp);
}

function onSpritePointerDown(e) {
  if (e.target !== spriteEl) return;
  if (!working) return;
  if (hasOutline()) { edgeInsert(e); return; }
  const p = spriteToNorm(e);
  if (!p) return;
  if (!drawPts) drawPts = [p];
  else drawPts.push(p);
  renderSprite();
  renderPanel();
  renderContourTools();
  renderJson();
}

function onSpritePointerMove(e) {
  if (!drawPts || !drawPts.length) return;
  const p = spriteToNorm(e);
  if (!p) return;
  const ln = document.getElementById('d-preview');
  if (ln) {
    ln.setAttribute('x2', (p[0] * 100).toFixed(2));
    ln.setAttribute('y2', (p[1] * 100).toFixed(2));
  }
}

function onVertexPointerDown(e, idx) {
  e.stopPropagation();
  e.preventDefault();
  if (isDrawing()) {
    if (idx === 0 && drawPts.length >= 3) closeContour();
    return;
  }
  if (!hasOutline()) return;
  const vEl = e.currentTarget;
  vEl.setPointerCapture(e.pointerId);
  const onMove = (ev) => {
    const p = spriteToNorm(ev);
    if (!p) return;
    working.outline[idx] = p;
    vEl.style.left = (p[0] * 100).toFixed(2) + '%';
    vEl.style.top = (p[1] * 100).toFixed(2) + '%';
    const poly = spriteEl.querySelector('polygon');
    if (poly) poly.setAttribute('points', working.outline.map(q => (q[0] * 100).toFixed(2) + ',' + (q[1] * 100).toFixed(2)).join(' '));
    renderJson();
  };
  const onUp = (ev) => {
    vEl.releasePointerCapture(ev.pointerId);
    vEl.removeEventListener('pointermove', onMove);
    vEl.removeEventListener('pointerup', onUp);
    vEl.removeEventListener('pointercancel', onUp);
  };
  vEl.addEventListener('pointermove', onMove);
  vEl.addEventListener('pointerup', onUp);
  vEl.addEventListener('pointercancel', onUp);
}

function buildExport() {
  if (!working) return null;
  const exp = { ...working };
  if (!hasOutline()) delete exp.outline;
  return exp;
}

function renderJson() {
  if (designerMode === 'weapon') {
    jsonEl.textContent = workingWeapon ? JSON.stringify(buildWeaponExport(), null, 2) : '';
    return;
  }
  jsonEl.textContent = working ? JSON.stringify(buildExport(), null, 2) : '';
}

function renderObject() {
  objHullBtn.classList.toggle('on', designerMode === 'hull');
  objWeaponBtn.classList.toggle('on', designerMode === 'weapon');
  hullPaneEl.classList.toggle('d-hidden', designerMode !== 'hull');
  weaponPaneEl.classList.toggle('d-hidden', designerMode !== 'weapon');
  titleEl.textContent = designerMode === 'weapon' ? 'ДИЗАЙНЕР ОРУЖИЯ' : 'ДИЗАЙНЕР КОРПУСОВ';
  jsonTitleEl.textContent = designerMode === 'weapon' ? 'JSON ОРУЖИЯ' : 'JSON КОРПУСА';
}

function render() {
  renderObject();
  if (designerMode === 'weapon') {
    renderWeaponList();
    renderWeaponPanel();
    renderWeaponTools();
    renderWeaponSprite();
    renderInfo();
    renderJson();
    return;
  }
  renderMode();
  renderTools();
  renderContourTools();
  renderHullList();
  renderInfo();
  renderPanel();
  renderSprite();
  renderJson();
}

modeSlotsBtn.onclick = () => setMode('slots');
modeContourBtn.onclick = () => setMode('contour');
snapBtn.onclick = () => { snap = !snap; renderTools(); renderPanel(); };
gridBtn.onclick = () => { showGrid = !showGrid; renderTools(); renderSprite(); };
resetBtn.onclick = () => resetHull();
closeBtn.onclick = () => closeContour();
undoBtn.onclick = () => undoPoint();
x2Btn.onclick = () => subdivide();
clearBtn.onclick = () => clearContour();
zoomBtn.onclick = () => { zoom = 1; renderTools(); renderSprite(); };

for (const [type, btn] of Object.entries(addSlotBtns)) {
  btn.onclick = () => { addType = type; addSlot(type); };
}
removeSlotBtn.onclick = () => { if (selectedSlot) removeSlot(selectedSlot); };

canvasEl.addEventListener('wheel', (e) => {
  e.preventDefault();
  const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  if (designerMode === 'weapon') {
    zoomW = clamp(zoomW * f, 0.2, 12);
    renderWeaponTools();
    renderWeaponSprite();
  } else {
    zoom = clamp(zoom * f, 0.2, 12);
    renderTools();
    renderSprite();
  }
}, { passive: false });

addEventListener('resize', () => {
  if (designerMode === 'weapon') { if (workingWeapon) renderWeaponSprite(); }
  else { if (working) renderSprite(); }
});

copyBtn.onclick = () => {
  const data = designerMode === 'weapon' ? buildWeaponExport() : buildExport();
  if (!data) return;
  navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(
    () => { copyBtn.textContent = '✓ Скопировано'; setTimeout(() => copyBtn.textContent = 'Копировать', 1200); },
    () => { copyBtn.textContent = '✗ Ошибка'; setTimeout(() => copyBtn.textContent = 'Копировать', 1200); }
  );
};

addEventListener('keydown', (e) => {
  if (designerMode === 'weapon') {
    if (e.key === 'Escape') { selectedMuzzle = -1; renderWeaponSprite(); renderWeaponPanel(); }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
    if (mode === 'contour') { e.preventDefault(); undoPoint(); }
    return;
  }
  if (e.key === 'Escape') {
    if (mode === 'contour' && drawPts) { drawPts = null; renderSprite(); renderPanel(); renderContourTools(); renderJson(); }
    else if (selectedSlot) { selectedSlot = null; updateRings(); renderPanel(); }
    return;
  }
  if (mode === 'slots' && selectedSlot && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    removeSlot(selectedSlot);
    return;
  }
  if (mode !== 'slots' || !working || !selectedSlot) return;
  const step = snap ? STEP : FINE;
  const s = findSlot(selectedSlot);
  if (!s) return;
  let dx = 0, dy = 0;
  if (e.key === 'ArrowLeft') dx = -step;
  else if (e.key === 'ArrowRight') dx = step;
  else if (e.key === 'ArrowUp') dy = -step;
  else if (e.key === 'ArrowDown') dy = step;
  else return;
  e.preventDefault();
  moveSlot(selectedSlot, s.pos[0] + dx, s.pos[1] + dy);
});

// === ОРУЖЕЙНЫЙ РЕЖИМ ==========================================================

function loadWeaponData(w) {
  if (!w) return null;
  const c = structuredClone(w);
  c.bbox = (c.bbox && typeof c.bbox.w === 'number') ? { w: c.bbox.w, h: c.bbox.h } : { w: 4, h: 6 };
  c.mountPoint = Array.isArray(c.mountPoint) ? [...c.mountPoint] : [0.5, 0.8];
  c.muzzlePoints = (Array.isArray(c.muzzlePoints) && c.muzzlePoints.length) ? c.muzzlePoints.map(p => [...p]) : [[0.5, 0.1]];
  c.frameCount = Math.max(1, c.frameCount || 1);
  c.fps = c.fps || 30;
  c.effectStartFrame = c.effectStartFrame ?? Math.floor(c.frameCount / 3);
  c.effectEndFrame = c.effectEndFrame ?? Math.floor(c.frameCount * 2 / 3);
  if (c.effectEndFrame >= c.frameCount) c.effectEndFrame = c.frameCount - 1;
  if (c.effectStartFrame < 0) c.effectStartFrame = 0;
  c.effects = c.effects || { dmg: 0 };
  c.req = c.req || { power: 0, cpu: 0, crew: 0, structure: 0 };
  c.sprite = c.sprite || ('weapons/' + c.id + '.png');
  c.framesDir = c.framesDir || null;
  c.slotSize = c.slotSize || 'small';
  c.variant = c.variant || 'fixed';
  c.cat = c.cat || 'cannon';
  c.techTier = c.techTier || 1;
  return c;
}

function buildWeaponExport() {
  if (!workingWeapon) return null;
  const w = workingWeapon;
  return {
    id: w.id,
    name: w.name,
    cat: w.cat,
    techTier: w.techTier,
    slotType: 'weapon',
    slotSize: w.slotSize,
    variant: w.variant,
    size: w.size,
    mass: w.mass,
    cost: w.cost,
    effects: w.effects,
    req: w.req,
    sprite: w.framesDir ? undefined : w.sprite,
    framesDir: w.framesDir || undefined,
    bbox: { w: w.bbox.w, h: w.bbox.h },
    mountPoint: [wf(w.mountPoint[0]), wf(w.mountPoint[1])],
    muzzlePoints: w.muzzlePoints.map(p => [wf(p[0]), wf(p[1])]),
    frameCount: w.frameCount,
    fps: w.fps,
    effectStartFrame: w.effectStartFrame,
    effectEndFrame: w.effectEndFrame,
    desc: w.desc,
  };
}

function selectWeapon(id) {
  curWeaponId = id;
  const w = weapons.find(x => x.id === id);
  workingWeapon = loadWeaponData(w);
  selectedMuzzle = (workingWeapon && workingWeapon.muzzlePoints.length) ? 0 : -1;
  weaponAnim = null;
  previewFrame = null;
  preloadWeaponFrames();
  if (designerMode === 'weapon') render();
}

function preloadWeaponFrames() {
  weaponFrameImgs = null;
  weaponFramesDir = null;
  if (!workingWeapon || !workingWeapon.framesDir) return;
  const dir = workingWeapon.framesDir.replace(/\/$/, '');
  const n = Math.max(1, workingWeapon.frameCount || 1);
  weaponFramesDir = dir;
  weaponFrameImgs = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    const img = new Image();
    const slot = i;
    img.onload = () => { if (weaponFrameImgs[slot]) weaponFrameImgs[slot].ok = true; setPreviewFrame(currentWeaponFrame()); };
    img.onerror = () => {};
    weaponFrameImgs[slot] = { img, ok: false };
    img.src = '/' + dir + '/' + (i + 1) + '.png';
  }
}

function newWeapon() {
  workingWeapon = loadWeaponData({
    id: 'new-weapon', name: 'Новое оружие', cat: 'cannon', techTier: 1,
    slotType: 'weapon', slotSize: 'small', variant: 'fixed',
    size: 2, mass: 2, cost: 1000, effects: { dmg: 5 },
    req: { power: 1, cpu: 1, crew: 0, structure: 0 },
    sprite: 'weapons/new-weapon.png', bbox: { w: 4, h: 6 },
    mountPoint: [0.5, 0.8], muzzlePoints: [[0.5, 0.1]], frameCount: 4, desc: '',
  });
  curWeaponId = null;
  selectedMuzzle = 0;
  weaponAnim = null;
  previewFrame = null;
  preloadWeaponFrames();
  render();
}

function setObject(m) {
  designerMode = m;
  if (m === 'weapon') {
    if (!workingWeapon) { if (weapons.length) selectWeapon(weapons[0].id); else newWeapon(); }
  } else {
    if (!working) selectHull(currentId);
  }
  render();
}

function clampFxWindow() {
  const w = workingWeapon;
  if (!w) return;
  const N = Math.max(1, w.frameCount || 1);
  if (w.effectStartFrame == null || w.effectStartFrame < 0) w.effectStartFrame = 0;
  if (w.effectStartFrame > N - 1) w.effectStartFrame = N - 1;
  if (w.effectEndFrame == null || w.effectEndFrame > N - 1) w.effectEndFrame = N - 1;
  if (w.effectEndFrame < w.effectStartFrame) w.effectEndFrame = w.effectStartFrame;
}

function updateWeaponField(key, val) {
  if (!workingWeapon) return;
  workingWeapon[key] = val;
  if (key === 'frameCount' || key === 'effectStartFrame' || key === 'effectEndFrame') clampFxWindow();
  if (key === 'framesDir') { previewFrame = null; preloadWeaponFrames(); }
  if (previewFrame != null && previewFrame >= (workingWeapon.frameCount || 1)) previewFrame = (workingWeapon.frameCount || 1) - 1;
  renderWeaponSprite();
  renderJson();
  renderWeaponPanel();
  renderWeaponTools();
  renderInfo();
}

function addMuzzle(pos) {
  if (!workingWeapon) return;
  workingWeapon.muzzlePoints.push([clamp01(snapV(pos[0])), clamp01(snapV(pos[1]))]);
  selectedMuzzle = workingWeapon.muzzlePoints.length - 1;
  renderWeaponSprite();
  renderWeaponPanel();
  renderJson();
}

function delMuzzle() {
  if (!workingWeapon || selectedMuzzle < 0 || workingWeapon.muzzlePoints.length <= 1) return;
  workingWeapon.muzzlePoints.splice(selectedMuzzle, 1);
  selectedMuzzle = Math.min(selectedMuzzle, workingWeapon.muzzlePoints.length - 1);
  renderWeaponSprite();
  renderWeaponPanel();
  renderJson();
  renderInfo();
}

function startWeaponAnim() {
  if (!workingWeapon || workingWeapon.frameCount <= 1) return;
  previewFrame = null;
  weaponAnim = { start: performance.now() };
  requestAnimationFrame(weaponAnimLoop);
}

function weaponAnimLoop() {
  if (!weaponAnim || !workingWeapon) { weaponAnim = null; return; }
  const N = workingWeapon.frameCount;
  const fps = Math.max(1, workingWeapon.fps || 30);
  const dur = N / (fps * testSpeed);
  const elapsed = (performance.now() - weaponAnim.start) / 1000;
  if (elapsed >= dur) {
    weaponAnim = null;
    setPreviewFrame(0);
    renderWeaponTools();
    return;
  }
  const frame = Math.min(N - 1, Math.floor(elapsed * fps * testSpeed));
  setPreviewFrame(frame);
  requestAnimationFrame(weaponAnimLoop);
}

function currentWeaponFrame() {
  if (!workingWeapon) return 0;
  if (previewFrame != null) return Math.min((workingWeapon.frameCount || 1) - 1, previewFrame);
  return 0;
}

// Лёгкое обновление кадра без перестройки DOM (для скраббера и анимации).
function setPreviewFrame(frame) {
  if (!workingWeapon) return;
  const N = Math.max(1, workingWeapon.frameCount);
  const f = Math.max(0, Math.min(N - 1, Math.round(frame)));
  const img = document.getElementById('d-w-img');
  if (img) {
    if (weaponFramesDir) img.src = '/' + weaponFramesDir + '/' + (f + 1) + '.png';
    else img.style.left = (-f * 100).toFixed(2) + '%';
  }
  const marker = document.getElementById('d-w-marker');
  if (marker) marker.style.left = (f / Math.max(1, N - 1) * 100).toFixed(2) + '%';
  const tag = document.getElementById('d-w-frametag');
  if (tag) tag.textContent = 'кадр ' + (f + 1) + '/' + N;
  const lab = document.getElementById('d-w-framelabel');
  if (lab) lab.textContent = 'кадр ' + (f + 1) + '/' + N + ' · эффект [' + workingWeapon.effectStartFrame + '..' + workingWeapon.effectEndFrame + ']';
  const scrub = document.getElementById('d-w-scrub');
  if (scrub && document.activeElement !== scrub) scrub.value = f;
}

function fitWeaponSize() {
  const pad = 36;
  const vw = Math.max(60, canvasEl.clientWidth - pad);
  const vh = Math.max(60, canvasEl.clientHeight - pad);
  const aspect = workingWeapon.bbox.w / workingWeapon.bbox.h;
  const sw = Math.min(vw, vh * aspect) * zoomW;
  curWsw = sw;
  curWsh = sw / aspect;
}

function weaponSpriteToNorm(e) {
  if (!weaponImgEl) return null;
  const rect = weaponImgEl.getBoundingClientRect();
  return [clamp01(snapV((e.clientX - rect.left) / rect.width)), clamp01(snapV((e.clientY - rect.top) / rect.height))];
}

function renderWeaponMarkers() {
  if (!weaponImgEl || !workingWeapon) return;
  const mp = weaponImgEl.querySelector('.d-mount');
  if (mp) { mp.style.left = (workingWeapon.mountPoint[0] * 100).toFixed(2) + '%'; mp.style.top = (workingWeapon.mountPoint[1] * 100).toFixed(2) + '%'; }
  weaponImgEl.querySelectorAll('.d-muzzle').forEach((el, i) => {
    const p = workingWeapon.muzzlePoints[i];
    if (!p) return;
    el.style.left = (p[0] * 100).toFixed(2) + '%';
    el.style.top = (p[1] * 100).toFixed(2) + '%';
  });
}

function updateMuzzleRings() {
  if (!weaponImgEl) return;
  weaponImgEl.querySelectorAll('.d-muzzle').forEach((el, i) => el.classList.toggle('sel', i === selectedMuzzle));
}

function startWeaponDrag(e, kind, idx, el) {
  e.stopPropagation();
  e.preventDefault();
  if (kind === 'muzzle') { selectedMuzzle = idx; updateMuzzleRings(); renderWeaponPanel(); }
  el.setPointerCapture(e.pointerId);
  const onMove = (ev) => {
    const p = weaponSpriteToNorm(ev);
    if (!p) return;
    if (kind === 'mount') {
      workingWeapon.mountPoint[0] = clamp01(snapV(p[0]));
      workingWeapon.mountPoint[1] = clamp01(snapV(p[1]));
    } else {
      workingWeapon.muzzlePoints[idx][0] = clamp01(snapV(p[0]));
      workingWeapon.muzzlePoints[idx][1] = clamp01(snapV(p[1]));
    }
    renderWeaponMarkers();
    renderJson();
  };
  const onUp = (ev) => {
    el.releasePointerCapture(ev.pointerId);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    renderWeaponPanel();
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
}

function renderWeaponSprite() {
  if (!workingWeapon) { canvasEl.innerHTML = '<div class="hint">Оружие не выбрано</div>'; weaponImgEl = null; return; }
  const w = workingWeapon;
  const N = Math.max(1, w.frameCount);
  const frame = currentWeaponFrame();
  const gridStyle = showGrid
    ? 'background-image:linear-gradient(rgba(127,212,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(127,212,255,.08) 1px,transparent 1px);background-size:10% 10%;'
    : '';
  const mount = w.mountPoint;
  const mountHtml = `<div class="d-mount" data-kind="mount" title="mountPoint [${mount[0].toFixed(2)}, ${mount[1].toFixed(2)}]" style="left:${(mount[0] * 100).toFixed(2)}%;top:${(mount[1] * 100).toFixed(2)}%"></div>`;
  const muzzlesHtml = w.muzzlePoints.map((p, i) => {
    const sel = i === selectedMuzzle ? ' sel' : '';
    return `<div class="d-muzzle${sel}" data-kind="muzzle" data-idx="${i}" title="дуло ${i + 1} [${p[0].toFixed(2)}, ${p[1].toFixed(2)}]" style="left:${(p[0] * 100).toFixed(2)}%;top:${(p[1] * 100).toFixed(2)}%"></div>`;
  }).join('');
  const frameTag = `<div id="d-w-frametag" style="position:absolute;top:3px;right:4px;font-size:10px;color:var(--acc);background:rgba(0,0,0,.5);padding:1px 5px;pointer-events:none;z-index:6;border:1px solid var(--line)">кадр ${frame + 1}/${N}</div>`;

  fitWeaponSize();
  const useFolder = !!weaponFramesDir;
  const imgSrc = useFolder ? ('/' + weaponFramesDir + '/' + (frame + 1) + '.png') : ('/' + w.sprite);
  const imgStyle = useFolder
    ? 'position:absolute;top:0;left:0;height:100%;width:100%;display:block;pointer-events:none'
    : `position:absolute;top:0;left:${(-frame * 100).toFixed(2)}%;height:100%;width:${(N * 100).toFixed(2)}%;display:block;pointer-events:none`;
  const span = Math.max(1, N - 1);
  const winL = (w.effectStartFrame / span * 100).toFixed(2);
  const winW = ((w.effectEndFrame - w.effectStartFrame) / span * 100).toFixed(2);
  const mkL = (frame / span * 100).toFixed(2);
  const timeline = `
    <div style="margin-top:10px;width:${curWsw}px;max-width:100%">
      <div class="hint" style="margin-bottom:2px">таймлайн · ${N} кадров @ ${w.fps} fps = ${(N / (w.fps || 1)).toFixed(2)}с · <span style="color:var(--warn)">██ окно эффекта [${w.effectStartFrame}..${w.effectEndFrame}]</span></div>
      <div style="position:relative;height:14px;background:rgba(127,212,255,.08);border:1px solid var(--line);border-radius:3px">
        <div style="position:absolute;top:0;bottom:0;left:${winL}%;width:${winW}%;background:rgba(255,180,84,.55);border-left:1px solid #ffb454;border-right:1px solid #ffb454"></div>
        <div id="d-w-marker" style="position:absolute;top:-3px;bottom:-3px;left:${mkL}%;width:2px;background:#fff"></div>
      </div>
      <input type="range" id="d-w-scrub" min="0" max="${N - 1}" value="${frame}" style="width:100%;margin-top:4px">
      <div id="d-w-framelabel" class="hint" style="margin-top:2px">кадр ${frame + 1}/${N} · эффект [${w.effectStartFrame}..${w.effectEndFrame}]</div>
    </div>`;

  canvasEl.innerHTML = `<div id="d-wsprite" style="position:relative;border:1px solid var(--line);background:rgba(0,0,0,.35);${gridStyle}">
    <div style="position:absolute;inset:0;overflow:hidden">
      <img id="d-w-img" src="${esc(imgSrc)}" alt="" style="${imgStyle}" onerror="this.style.opacity='0.15'">
    </div>
    ${frameTag}${mountHtml}${muzzlesHtml}
  </div>${timeline}`;
  weaponImgEl = document.getElementById('d-wsprite');
  weaponImgEl.style.width = curWsw + 'px';
  weaponImgEl.style.height = curWsh + 'px';
  const mountEl2 = weaponImgEl.querySelector('.d-mount');
  if (mountEl2) mountEl2.addEventListener('pointerdown', (e) => startWeaponDrag(e, 'mount', null, mountEl2));
  weaponImgEl.querySelectorAll('.d-muzzle').forEach(el => el.addEventListener('pointerdown', (e) => startWeaponDrag(e, 'muzzle', +el.dataset.idx, el)));
  weaponImgEl.addEventListener('pointerdown', (e) => {
    if (e.shiftKey) { const p = weaponSpriteToNorm(e); if (p) addMuzzle(p); }
    else { selectedMuzzle = -1; renderWeaponSprite(); renderWeaponPanel(); }
  });
  const scrub = document.getElementById('d-w-scrub');
  if (scrub) scrub.addEventListener('input', () => {
    weaponAnim = null;
    previewFrame = +scrub.value;
    setPreviewFrame(previewFrame);
    renderWeaponTools();
  });
}

function renderWeaponList() {
  if (!weapons.length) { weaponsEl.innerHTML = '<div class="hint">Нет файлов оружия в src/data/weapons/.</div>'; return; }
  let html = weapons.map(w => `<button data-w="${esc(w.id)}" class="${w.id === curWeaponId ? 'on' : ''}">${esc(w.name)} <span class="hint">T${w.techTier} · ${w.cat}</span></button>`).join('');
  if (curWeaponId == null && workingWeapon) html += `<button class="on" disabled>✎ ${esc(workingWeapon.name || workingWeapon.id)} (новое)</button>`;
  weaponsEl.innerHTML = html;
  weaponsEl.querySelectorAll('button[data-w]').forEach(b => { b.onclick = () => selectWeapon(b.dataset.w); });
}

function renderWeaponTools() {
  wZoomBtn.textContent = 'Зум ' + Math.round(zoomW * 100) + '%';
  wDelMuzzleBtn.disabled = !workingWeapon || selectedMuzzle < 0 || workingWeapon.muzzlePoints.length <= 1;
  wTestBtn.disabled = !workingWeapon || workingWeapon.frameCount <= 1;
  wTestBtn.textContent = weaponAnim ? '■ Стоп' : '▶ Тест ' + testSpeed + '×';
}

function renderWeaponPanel() {
  if (!workingWeapon) { wpanelEl.innerHTML = '<span class="hint">Выберите оружие из списка или «+ Создать новое».</span>'; return; }
  const w = workingWeapon;
  const catOpts = WEAPON_CATS.map(c => `<option value="${c}" ${w.cat === c ? 'selected' : ''}>${CAT_LABELS[c] || c}</option>`).join('');
  const sizeOpts = SLOT_SIZES.map(s => `<option value="${s}" ${w.slotSize === s ? 'selected' : ''}>${s}</option>`).join('');
  const varOpts = ['fixed', 'turret', 'missile', 'universal'].map(v => `<option value="${v}" ${w.variant === v ? 'selected' : ''}>${v}</option>`).join('');
  wpanelEl.innerHTML = `
    <div class="d-row"><label>id</label><input class="d-in" data-k="id" value="${esc(w.id)}"></div>
    <div class="d-row"><label>name</label><input class="d-in" data-k="name" value="${esc(w.name)}"></div>
    <div class="d-row"><label>cat</label><select data-k="cat">${catOpts}</select></div>
    <div class="d-row"><label>tier</label><input class="d-in" type="number" min="1" max="5" data-k="techTier" value="${w.techTier}"></div>
    <div class="d-row"><label>size</label><select data-k="slotSize">${sizeOpts}</select></div>
    <div class="d-row"><label>variant</label><select data-k="variant">${varOpts}</select></div>
    <div class="d-row"><label>bbox.w</label><input class="d-in" type="number" min="0.5" step="0.5" data-k2="bbox.w" value="${w.bbox.w}"></div>
    <div class="d-row"><label>bbox.h</label><input class="d-in" type="number" min="0.5" step="0.5" data-k2="bbox.h" value="${w.bbox.h}"></div>
    <div class="d-row"><label>frames</label><input class="d-in" type="number" min="1" max="600" data-k="frameCount" value="${w.frameCount}"></div>
    <div class="d-row"><label>fps</label><input class="d-in" type="number" min="1" max="60" data-k="fps" value="${w.fps}"></div>
    <div class="d-row"><label>fx старт</label><input class="d-in" type="number" min="0" data-k="effectStartFrame" value="${w.effectStartFrame}"></div>
    <div class="d-row"><label>fx конец</label><input class="d-in" type="number" min="0" data-k="effectEndFrame" value="${w.effectEndFrame}"></div>
    <div class="d-row"><label>mass</label><input class="d-in" type="number" min="0" step="0.5" data-k="mass" value="${w.mass}"></div>
    <div class="d-row"><label>cost</label><input class="d-in" type="number" min="0" step="50" data-k="cost" value="${w.cost}"></div>
    <div class="d-row"><label>sprite</label><input class="d-in" data-k="sprite" value="${esc(w.sprite)}"></div>
    <div class="d-row"><label>framesDir</label><input class="d-in" data-k="framesDir" value="${esc(w.framesDir || '')}" placeholder="weapons/lazer_canon"></div>
    <div class="hint" style="margin:-2px 0 3px">папка кадров 1.png..N.png (приоритет над sprite)</div>
    <div class="d-row"><label>dmg</label><input class="d-in" type="number" min="0" data-k2="effects.dmg" value="${w.effects.dmg ?? 0}"></div>
    <div class="hint" style="margin-top:3px">mount <b style="color:var(--acc)">${fmtPos(w.mountPoint)}</b> · дул ${w.muzzlePoints.length} · выбрано ${selectedMuzzle < 0 ? '—' : selectedMuzzle + 1}</div>
  `;
  wpanelEl.querySelectorAll('input.d-in,select').forEach(el => {
    el.onchange = () => {
      const raw = el.value;
      let val = raw;
      if (el.type === 'number') val = raw === '' ? 0 : +raw;
      if (el.dataset.k) {
        updateWeaponField(el.dataset.k, val);
      } else if (el.dataset.k2) {
        const [a, b] = el.dataset.k2.split('.');
        if (a === 'bbox') { workingWeapon.bbox[b] = val; renderWeaponSprite(); renderJson(); renderInfo(); }
        else if (a === 'effects') { workingWeapon.effects[b] = val; renderJson(); }
      }
    };
  });
}

objHullBtn.onclick = () => setObject('hull');
objWeaponBtn.onclick = () => setObject('weapon');
wNewBtn.onclick = () => newWeapon();
wAddMuzzleBtn.onclick = () => { if (workingWeapon) addMuzzle([0.5, 0.1]); };
wDelMuzzleBtn.onclick = () => delMuzzle();
wTestBtn.onclick = () => {
  if (weaponAnim) { weaponAnim = null; renderWeaponSprite(); renderWeaponTools(); }
  else { startWeaponAnim(); renderWeaponTools(); }
};
wZoomBtn.onclick = () => { zoomW = 1; renderWeaponTools(); renderWeaponSprite(); };
wSpeedSel.value = String(testSpeed);
wSpeedSel.onchange = () => { testSpeed = +wSpeedSel.value || 1; if (weaponAnim) weaponAnim.start = performance.now() - 0; renderWeaponTools(); };

selectHull(currentId);
