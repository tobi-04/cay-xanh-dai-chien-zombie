/* Âm thanh tạo ngay bằng Web Audio (không cần file). Trình duyệt chỉ cho phát sau lần bấm đầu tiên. */
const Beep = {
  ctx: null, muted: false,
  init() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f, d, type = 'triangle', v = .2, delay = 0, f2 = null) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + .05);
  },
  play(name) {
    try {
      this.init();
      ({
        tick: () => this.tone(660, .12, 'square', .1),
        go: () => { this.tone(880, .15, 'square', .12); this.tone(1320, .3, 'square', .12, .12); },
        tap: () => this.tone(520, .07, 'square', .08),
        buzz: () => { this.tone(523, .2, 'triangle', .2); this.tone(784, .2, 'triangle', .2, .1); this.tone(1047, .4, 'triangle', .2, .2); },
        wrong: () => this.tone(300, .4, 'sawtooth', .1, 0, 120),
        fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, .25, 'triangle', .18, i * .12))
      })[name]?.();
    } catch (e) { /* âm thanh là phụ */ }
  }
};
