/* Bãi cỏ của từng vòng (slide 7, 16, 25): 5 hàng, mỗi hàng 1 cây và 1 zombie */
const Lawn = {
  /* trạng thái hiển thị của một hàng: 'open' | 'won' | 'lost' (cây bị ăn) */
  laneView(i) {
    const a = answerOf(state.round, i);
    if (!a || (state.pending && state.pending.lane === i)) return 'open';
    return a.ok ? 'won' : 'lost';
  },

  render() {
    const round = R(), next = state.answers[state.round].findIndex(a => a === null);
    $('#scr-lawn').style.backgroundImage = `url(${img(round.lawn)})`;
    $('#lanes').innerHTML = round.lanes.map((lane, i) => {
      const view = this.laneView(i), a = answerOf(state.round, i), q = QS()[i];
      const cls = !laneUnlocked(i) ? 'locked' : (i === next ? 'current' : (a ? 'done' : ''));
      const tag = a && view !== 'open' ? (a.ok ? '✅ ' + escapeHtml(a.by || 'đúng') : '❌ chưa ai đúng') : q.topic.split(' ').slice(0, 2).join(' ');
      const zx = view === 'lost' ? round.plantX + 10 : lane.zx;
      const zombie = view === 'won' ? '' :
        `<div class="lane-zombie ${view === 'lost' ? 'feasting' : ''}" id="lz-${i}" style="left:${zx}px;top:${lane.zy}px;height:${lane.zh}px;--i:${i}"><img src="${img(lane.z)}" alt=""></div>`;
      const plant = view === 'lost' ? '' :
        `<img class="lane-plant ${cls}" id="lp-${i}" data-level="${i}" src="${img(round.plant)}" style="left:${round.plantX}px;width:${round.plantW}px;top:${lane.py}px;--i:${i}" alt="Câu ${i + 1}">`;
      return `
        <div class="lane-tag" data-level="${i}" style="left:${round.plantX - 98}px;top:${lane.py + 22}px;--i:${i}">CÂU ${i + 1}<small>${tag}</small></div>
        <div class="ground-shadow" style="left:${round.plantX + round.plantW / 2 - 32}px;top:${lane.py + 80}px;--i:${i}"></div>
        ${plant}${zombie}`;
    }).join('');
    $('#lawn-hint').style.display = next === -1 ? 'none' : 'block';
    $('#lawn-end').classList.remove('show');
    setSunCounters(total());
    setMeters();
  },

  async enter() {
    const tok = state.token, p = state.pending;
    if (p) {
      await wait(700); // chờ cây và zombie xuất hiện xong
      if (tok !== state.token) return;
      await (p.ok ? this.killZombie(p.lane, tok) : this.eatPlant(p.lane, tok));
      if (tok !== state.token) return;
      state.pending = null;
      this.render();
    }
    if (roundDone(state.round)) { state.autoNext = false; return this.roundEnd(tok, !!p); }
    if (state.autoNext) {
      state.autoNext = false;
      const next = state.answers[state.round].findIndex(a => a === null);
      await wait(400);
      if (tok === state.token && next >= 0) openLevel(next);
    }
  },

  /* Trả lời đúng: cây tấn công kiểu riêng của vòng → zombie ngã → phần thưởng bay về bộ đếm */
  async killZombie(i, tok) {
    const scr = $('#scr-lawn'), plant = $('#lp-' + i), z = $('#lz-' + i), round = R();
    if (!z || !plant) return;
    await FX.attack(round.attack, scr, plant, z, () => tok === state.token);
    if (tok !== state.token) return;
    const pos = stagePos(z, .5, .5), feet = stagePos(z, .5, .95);
    FX.flash(scr, pos.x, pos.y, 220);
    await FX.die(z);
    FX.dust(scr, feet.x + 40, feet.y);
    z.remove();
    if (tok !== state.token) return;
    Sound.sfx('sun');
    FX.floatText(scr, pos.x, pos.y - 60, `+${POINTS}`);
    await FX.sun(scr, pos, { x: 40, y: 34 }, round.reward);
    countSunTo(total());
  },

  /* Trả lời sai: zombie lê tới và ăn mất cây, như kịch bản trong slide */
  async eatPlant(i, tok) {
    const scr = $('#scr-lawn'), plant = $('#lp-' + i), z = $('#lz-' + i), round = R();
    if (!z || !plant) return;
    const dx = round.plantX + 10 - parseFloat(z.style.left);
    z.classList.add('walking');
    await z.animate([{ translate: '0 0' }, { translate: `${dx}px 0` }], { duration: 1600, easing: 'ease-in-out', fill: 'forwards' }).finished;
    if (tok !== state.token) return;
    for (let k = 0; k < 3; k++) {
      Sound.sfx('chomp', .7);
      FX.shake(plant, 6, 300);
      await wait(330);
    }
    const c = stagePos(plant, .5, .5);
    FX.burst(scr, c.x, c.y, { n: 12, colors: ['#62c43e', '#3f8f22', '#b6f57d'], dist: 70, size: 14, dur: 600, gravity: 40 });
    await plant.animate([{ scale: '1', opacity: 1 }, { scale: '0', opacity: 0 }], { duration: 350, fill: 'forwards' }).finished;
    FX.floatText(scr, c.x, c.y - 40, 'Ực!', 'float-txt bad');
    await wait(600);
  },

  /* Hết câu cuối của vòng: bảng tổng kết vòng như slide 22/23 */
  async roundEnd(tok, celebrate) {
    const r = state.round, ok = roundCorrect(r), last = r === ROUNDS.length - 1, win = ok >= Math.ceil(Q_PER_ROUND / 2);
    $('#end-gif').src = img(win ? 'you-win.gif' : 'zombies-ate-your-brains.gif');
    $('#end-title').textContent = `${R().name} HOÀN THÀNH!`;
    $('#end-detail').innerHTML = `Đúng <b>${ok}/${Q_PER_ROUND}</b> câu · +${ok * POINTS} ☀`;
    $('#btn-end-next').textContent = last ? '🏆 Tổng kết' : `Sang ${ROUNDS[r + 1].name} ▶`;
    $('#btn-end-next').dataset.act = last ? 'final' : 'nextRound';
    $('#lawn-end').classList.add('show');
    if (celebrate && tok === state.token) {
      Sound.music('');
      Sound.sfx(win ? 'win' : 'brains', .8);
      if (win) FX.stars($('#scr-lawn'), 640, 260, 22, 320);
    }
  }
};

function openLevel(i) {
  if (!laneUnlocked(i)) return;
  go('scr-question', () => Question.setup(i));
}
