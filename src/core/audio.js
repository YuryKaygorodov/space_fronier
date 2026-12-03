export const Snd = {
  ctx: null, master: null, eo: null, eg: null, muted: false,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.eo = this.ctx.createOscillator();
      this.eo.type = 'sawtooth';
      this.eo.frequency.value = 32;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 240;
      this.eg = this.ctx.createGain();
      this.eg.gain.value = 0;
      this.eo.connect(f); f.connect(this.eg); this.eg.connect(this.master); this.eo.start();
    } catch (e) {}
  },

  engine(thr) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.eo.frequency.setTargetAtTime(28 + thr * 95, t, 0.06);
    this.eg.gain.setTargetAtTime(thr * 0.11, t, 0.06);
  },

  tone(f, d, type = 'square', v = 0.12, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + d + 0.02);
  },

  click() { this.tone(1400, 0.04, 'square', 0.06); },
  beep() { this.tone(880, 0.09, 'sine', 0.1); this.tone(1320, 0.09, 'sine', 0.07); },
  laser() { this.tone(1300, 0.14, 'square', 0.09, -1100); },
  missile() { this.tone(300, 0.4, 'sawtooth', 0.08, 200); },
  alarm() { this.tone(600, 0.15, 'square', 0.1); setTimeout(() => this.tone(450, 0.15, 'square', 0.1), 180); },
  dock() { this.tone(520, 0.12, 'sine', 0.12); setTimeout(() => this.tone(780, 0.2, 'sine', 0.12), 140); },

  explosion(big = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, dur = 0.4 + big * 0.5;
    const buf = this.ctx.createBuffer(1, (this.ctx.sampleRate * dur) | 0, this.ctx.sampleRate);
    const dta = buf.getChannelData(0);
    for (let i = 0; i < dta.length; i++) dta[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dta.length, 1.8);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1000, t);
    f.frequency.exponentialRampToValueAtTime(70, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45 * Math.min(1.5, big), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  },
};
