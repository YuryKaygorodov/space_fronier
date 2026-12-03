// Энергетический beam между двумя ЭКРАННЫМИ точками. Чистый Canvas 2D.
// Не знает о мире/камере/кораблях — только две точки и рисование.
// time передаётся снаружи (game.time), чтобы луч замирал на паузе и шёл по timeScale.
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function colorWithAlpha(color, alpha) {
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

export function drawBeam(ctx, src, hit, {
  coreColor = '#ffffff',
  glowColor = '#ff9d18',
  power = 1,
  time = 0,
  alphaScale = 1,
} = {}) {
  const dx = hit.x - src.x, dy = hit.y - src.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return;
  const angle = Math.atan2(dy, dx);
  const p = Math.max(0.1, power);
  const flicker = 0.92 + Math.sin(time * 31.0) * 0.045 + Math.sin(time * 17.0 + 1.7) * 0.025;
  const alpha = clamp01(p * flicker) * clamp01(alphaScale);
  if (alpha <= 0.001) return;

  ctx.save();
  ctx.translate(src.x, src.y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  // 1. Широкий внешний glow
  ctx.globalAlpha = 0.10 * alpha;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = Math.max(12, 30 * p);
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18 + 18 * p;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();

  // 2. Средний слой
  ctx.globalAlpha = 0.20 * alpha;
  ctx.shadowBlur = 10 + 10 * p;
  ctx.lineWidth = Math.max(6, 15 * p);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();

  // 3. Яркое внутреннее свечение
  ctx.globalAlpha = 0.65 * alpha;
  ctx.shadowBlur = 5 + 5 * p;
  ctx.lineWidth = Math.max(2.5, 6 * p);
  ctx.strokeStyle = glowColor;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();

  // 4. Белое ядро
  ctx.globalAlpha = 0.95 * alpha;
  ctx.shadowBlur = 3;
  ctx.lineWidth = Math.max(1, 2.2 * p);
  ctx.strokeStyle = coreColor;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();

  // 5. Бегущая энергия (пунктир по ядру)
  ctx.globalAlpha = 0.35 * alpha;
  ctx.shadowBlur = 0;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(1, 1.4 * p);
  ctx.setLineDash([8 + 5 * p, 24 + 16 * p]);
  ctx.lineDashOffset = -(time * (70 + 50 * p));
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;

  // 6-7. Вспышки на концах
  drawBeamFlare(ctx, 0, 0, 9 + 8 * p, glowColor, alpha);
  drawBeamFlare(ctx, length, 0, 7 + 6 * p, glowColor, alpha);

  ctx.restore();
}

function drawBeamFlare(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, colorWithAlpha('#ffffff', 0.95 * alpha));
  g.addColorStop(0.15, colorWithAlpha(color, 0.8 * alpha));
  g.addColorStop(0.45, colorWithAlpha(color, 0.3 * alpha));
  g.addColorStop(1, colorWithAlpha(color, 0));
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
}
