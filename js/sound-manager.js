/* Nhạc nền và hiệu ứng âm thanh lấy từ Slide.pptx (đã nén sang .m4a). */
const SOUND_FILES = {
  intro: 'music-intro', lawn: 'music-lawn', victory: 'music-victory', ready: 'ready-set-play',
  wrong: 'answer-wrong', correct: 'answer-correct', pew: 'pea-shoot', hit: 'pea-hit',
  sun: 'sun-collect', chomp: 'zombie-chomp', brains: 'brains-scream', win: 'you-win'
};

const Sound = {
  muted: false, cache: {}, current: null, currentName: '',

  get(name) {
    if (!this.cache[name]) {
      const a = new Audio(asset(`sound/${SOUND_FILES[name]}.m4a`));
      a.preload = 'auto';
      this.cache[name] = a;
    }
    return this.cache[name];
  },

  preloadAll() { Object.keys(SOUND_FILES).forEach(n => this.get(n)); },

  sfx(name, volume = 1) {
    if (this.muted) return;
    try {
      const a = this.get(name).cloneNode();
      a.volume = volume;
      a.play().catch(() => {});
    } catch (e) { /* âm thanh chỉ là phụ */ }
  },

  music(name) {
    if (this.currentName === name) return;
    if (this.current) this.current.pause();
    this.current = null; this.currentName = name || '';
    if (!name) return;
    const a = this.get(name);
    a.loop = true; a.volume = 0.4; a.currentTime = 0;
    this.current = a;
    if (!this.muted) a.play().catch(() => {});
  },

  toggle() {
    this.muted = !this.muted;
    if (this.current) {
      if (this.muted) this.current.pause();
      else this.current.play().catch(() => {});
    }
    return this.muted;
  }
};
