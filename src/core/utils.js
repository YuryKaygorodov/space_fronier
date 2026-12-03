export const TAU = Math.PI * 2;
export const AU = 1.5e8;
export const SUN_GM = 1.32712e11;
export const SUN_R = 696000;

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const el = id => document.getElementById(id);

export function fmt(n, d = 0) {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: d });
}

export function fmtDist(km) {
  if (!isFinite(km)) return '—';
  const a = Math.abs(km);
  if (a < 1) return (a * 1000).toFixed(a < 0.1 ? 1 : 0) + ' м';
  if (a < 1e5) return fmt(km, a < 100 ? 1 : 0) + ' км';
  return (km / AU).toFixed(2) + ' а.е.';
}

export function fmtSpeed(kms) {
  const a = Math.abs(kms);
  return a < 1 ? (a * 1000).toFixed(0) + ' м/с' : a.toFixed(2) + ' км/с';
}

export function fmtTime(s) {
  s = Math.max(0, s | 0);
  const d = s / 86400 | 0, h = (s % 86400) / 3600 | 0, m = (s % 3600) / 60 | 0;
  return (d ? d + 'д ' : '') + h + 'ч ' + m + 'м';
}

export function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function niceNum(x) {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const m = x / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
