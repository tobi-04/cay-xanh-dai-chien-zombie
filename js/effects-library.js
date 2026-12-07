/* Thư viện hiệu ứng: đạn đậu, tia sáng nòng súng, hạt văng, bụi, mặt trời bay, chữ nổi, rung màn hình.
   Dùng thuộc tính translate/rotate/scale riêng lẻ để không đè lên transform sẵn có của phần tử. */
const FX = {
  el(parent, cls, x, y, html = '') {
    const d = document.createElement('div');
    d.className = 'fx ' + cls;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  },

  once(el, frames, opts) {
    return el.animate(frames, opts).finished.then(() => el.remove()).catch(() => el.remove());
  },

  /* Bắn một hạt đậu: bay hơi vồng, có vệt mờ phía sau, vỡ tung khi trúng đích */
  shoot(parent, from, to, speed = 1.5, kind = 'pea') {
    this.muzzle(parent, from.x, from.y);
    const pea = kind === 'comet'
      ? this.el(parent, 'comet', from.x - 40, from.y - 22, `<img src="${img('ice-comet.gif')}" alt="">`)
      : this.el(parent, 'pea-ball', from.x - 15, from.y - 15);
    const dx = to.x - from.x, dy = to.y - from.y;
    const dur = Math.max(240, Math.hypot(dx, dy) / speed);
    return pea.animate([
      { transform: 'translate(0,0) scale(.5)' },
      { transform: `translate(${dx * .12}px, ${dy * .12 - 8}px) scale(1.05)`, offset: .12 },
      { transform: `translate(${dx * .6}px, ${dy * .6 - 14}px) scale(1)`, offset: .6 },
      { transform: `translate(${dx}px, ${dy}px) scale(1)` }
    ], { duration: dur, easing: 'linear', fill: 'forwards' }).finished.then(() => {
      pea.remove();
      if (kind === 'comet') this.burst(parent, to.x, to.y, { n: 12, colors: ['#bfe9ff', '#4fb8ff', '#ffffff'], dist: 80, size: 13, dur: 520, gravity: 20 });
      else this.splat(parent, to.x, to.y);
    });
  },

  /* Ớt ma (vòng 2): bay vồng tới zombie rồi nổ */
  lob(parent, src, from, to, width = 90) {
    const g = this.el(parent, 'lob', from.x - width / 2, from.y - width / 2, `<img src="${src}" style="width:${width}px" alt="">`);
    const dx = to.x - from.x, dy = to.y - from.y;
    return g.animate([
      { transform: 'translate(0,0) scale(.4) rotate(0)' },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 150}px) scale(1.1) rotate(-12deg)`, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(1.3) rotate(8deg)` }
    ], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => g.remove());
  },

  /* Kiểu tấn công riêng mỗi vòng: đậu (vòng 1), ớt ma (vòng 2), sao chổi băng (vòng 3) */
  async attack(kind, parent, shooter, target, alive = () => true) {
    if (kind === 'ghost') {
      this.recoil(shooter);
      Sound.sfx('pew');
      await this.lob(parent, img('ghost-pepper.png'), stagePos(shooter, .6, .25), stagePos(target, .45, .45), 100);
      if (!alive()) return;
      const c = stagePos(target, .5, .45);
      Sound.sfx('hit');
      this.flash(parent, c.x, c.y, 320);
      this.burst(parent, c.x, c.y, { n: 16, colors: ['#ffffff', '#cfefff', '#9fdcff'], dist: 130, size: 18, dur: 700, gravity: 10 });
      this.hit(target);
    } else {
      const shots = kind === 'comet' ? 3 : 4, from = stagePos(shooter, .93, .3);
      for (let k = 0; k < shots; k++) {
        if (!alive()) return;
        this.recoil(shooter);
        Sound.sfx('pew');
        this.shoot(parent, from, stagePos(target, .32, .4), kind === 'comet' ? 1.4 : 1.7, kind).then(() => { Sound.sfx('hit'); this.hit(target); });
        await wait(kind === 'comet' ? 320 : 230);
      }
    }
    await wait(450);
  },

  muzzle(parent, x, y) {
    const p = this.el(parent, 'muzzle', x - 24, y - 24);
    this.once(p, [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 260, easing: 'ease-out' });
  },

  /* Hạt văng ra mọi phía, có trọng lực kéo xuống */
  burst(parent, x, y, { n = 10, colors = ['#b6f57d', '#5fc23a', '#e6ff9a'], dist = 70, size = 12, dur = 600, gravity = 40, cls = 'particle' } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + Math.random() * .6;
      const r = dist * (.5 + Math.random() * .7), s = size * (.6 + Math.random() * .8);
      const d = this.el(parent, cls, x - s / 2, y - s / 2);
      d.style.width = d.style.height = s + 'px';
      d.style.background = colors[i % colors.length];
      this.once(d, [
        { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r + gravity}px) scale(.2) rotate(${Math.random() * 360}deg)`, opacity: 0 }
      ], { duration: dur * (.7 + Math.random() * .6), easing: 'cubic-bezier(.15,.8,.35,1)' });
    }
  },

  splat(parent, x, y) {
    const ring = this.el(parent, 'splat-ring', x - 32, y - 32);
    this.once(ring, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: 300, easing: 'ease-out' });
    this.burst(parent, x, y, { n: 9, dist: 55, size: 12, dur: 460, gravity: 30 });
  },

  dust(parent, x, y, n = 9) {
    this.burst(parent, x, y, { n, colors: ['#d9c7a3', '#b8a07c', '#efe3c8'], dist: 100, size: 34, dur: 900, gravity: -24, cls: 'dust' });
  },

  stars(parent, x, y, n = 14, dist = 180) {
    this.burst(parent, x, y, { n, colors: ['#ffe14d', '#fff7c2', '#ffb300', '#ffffff'], dist, size: 26, dur: 900, gravity: 60, cls: 'star' });
  },

  flash(parent, x, y, size = 220) {
    const f = this.el(parent, 'flash', x - size / 2, y - size / 2);
    f.style.width = f.style.height = size + 'px';
    this.once(f, [{ transform: 'scale(.3) rotate(0)', opacity: 1 }, { transform: 'scale(1.5) rotate(40deg)', opacity: 0 }], { duration: 480, easing: 'ease-out' });
  },

  floatText(parent, x, y, text, cls = 'float-txt') {
    const t = this.el(parent, cls, x, y, text);
    this.once(t, [
      { transform: 'translate(-50%, 0) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%, -30px) scale(1.2)', opacity: 1, offset: .22 },
      { transform: 'translate(-50%, -40px) scale(1)', opacity: 1, offset: .55 },
      { transform: 'translate(-50%, -100px) scale(.9)', opacity: 0 }
    ], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
  },

  /* Mặt trời bật lên tại chỗ zombie rồi bay vòng về bộ đếm */
  sun(parent, from, to, kind = 'sun') {
    const pic = { leaf: 'plant-food-leaf.gif', diamond: 'diamond.png' }[kind];
    const s = pic ? this.el(parent, 'reward-img', from.x - 36, from.y - 36, `<img src="${img(pic)}" alt="">`)
      : this.el(parent, 'sun-orb', from.x - 36, from.y - 36);
    const dx = to.x - from.x, dy = to.y - from.y;
    return s.animate([
      { transform: 'translate(0,0) scale(0) rotate(0)' },
      { transform: 'translate(0,-60px) scale(1.25) rotate(40deg)', offset: .22 },
      { transform: 'translate(0,-48px) scale(1) rotate(60deg)', offset: .38 },
      { transform: `translate(${dx * .45}px, ${dy * .45 - 140}px) scale(.85) rotate(200deg)`, offset: .7 },
      { transform: `translate(${dx}px, ${dy}px) scale(.4) rotate(320deg)` }
    ], { duration: 1400, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => s.remove());
  },

  /* ----- chuyển động của nhân vật ----- */
  recoil(el) {
    el.animate([{ scale: '1 1', translate: '0 0' }, { scale: '.8 1.14', translate: '-8px 0', offset: .3 }, { scale: '1.08 .94', translate: '2px 0', offset: .65 }, { scale: '1 1', translate: '0 0' }],
      { duration: 240, easing: 'ease-out' });
  },
  hit(el, dir = 1) {
    el.animate([{ filter: 'brightness(3) saturate(0)', translate: '0 0' }, { filter: 'brightness(1.5)', translate: `${14 * dir}px 0`, offset: .35 }, { filter: 'none', translate: '0 0' }],
      { duration: 280, easing: 'ease-out' });
  },
  die(el, dir = 1) {
    return el.animate([
      { rotate: '0deg', translate: '0 0', opacity: 1, filter: 'none' },
      { rotate: `${-10 * dir}deg`, translate: `${10 * dir}px -14px`, filter: 'brightness(1.8)', offset: .18 },
      { rotate: `${84 * dir}deg`, translate: `${50 * dir}px 24px`, filter: 'brightness(.85)', offset: .62 },
      { rotate: `${78 * dir}deg`, translate: `${54 * dir}px 18px`, offset: .72 },
      { rotate: `${82 * dir}deg`, translate: `${54 * dir}px 24px`, opacity: 1, offset: .82 },
      { rotate: `${82 * dir}deg`, translate: `${54 * dir}px 30px`, opacity: 0 }
    ], { duration: 1300, easing: 'ease-in', fill: 'forwards' }).finished;
  },
  shake(el, power = 9, dur = 420) {
    el.animate([{ translate: '0 0' }, { translate: `${power}px ${-power / 2}px` }, { translate: `${-power}px ${power / 2}px` }, { translate: `${power / 2}px ${-power / 3}px` }, { translate: '0 0' }], { duration: dur });
  },
  bump(el) {
    el.animate([{ scale: '1' }, { scale: '1.22' }, { scale: '1' }], { duration: 320, easing: 'ease-out' });
  }
};
