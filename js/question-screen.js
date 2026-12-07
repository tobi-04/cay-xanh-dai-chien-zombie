/* Màn câu hỏi (slide 8, 17, 26) — chế độ lớp học:
   MC bấm đáp án thay bạn giơ tay. Sai → đáp án đó bị khóa, bạn khác trả lời tiếp.
   Đúng → cây hạ zombie, MC ghi tên người trả lời. "Lộ đáp án" → kết thúc câu, zombie ăn cây. */
const ZOMBIE_SCALES = ['1', '1.15', '1.3', '1.45']; // zombie to dần sau mỗi đáp án sai

const Question = {
  setup(i) {
    const round = R(), lane = round.lanes[i], q = QS()[i], a = answerOf(state.round, i);
    Object.assign(state, { cur: i, busy: !!a });
    state.tried = new Set();
    $('#ov-good').classList.remove('show');
    $('#ov-bad').classList.remove('show');
    $('#q-bg').style.backgroundImage = `url(${img(round.qbg)})`;
    $('#q-char').src = img(round.qchar);
    $('#q-plant').src = img(round.qshooter);
    $('#q-plant').style.width = round.qshooterW + 'px';
    $('#q-zombie').src = img(lane.z);
    $('#q-title').textContent = `CÂU HỎI ${i + 1}`;
    $('#q-text').textContent = q.q;
    $('#answers').innerHTML = q.options.map((o, k) =>
      `<button class="ans" data-ans="${k}" style="--i:${k}" ${a ? 'disabled' : ''}><span class="key">${LETTERS[k]}</span><span>${o}</span></button>`).join('');
    const z = $('#q-zombie'), plant = $('#q-plant');
    [z, plant, $('#brains')].forEach(el => el.getAnimations().forEach(x => x.cancel()));
    Object.assign(z.style, { transition: 'none', translate: '380px 0', scale: '1', opacity: a && a.ok ? 0 : 1 });
    plant.style.opacity = a && !a.ok ? 0 : 1;
    $('#btn-prev').disabled = i === 0;
    $('#btn-reveal').disabled = !!a;
    const review = $('#q-review');
    review.style.display = a ? 'block' : 'none';
    if (a) {
      a.wrong.forEach(k => this.stamp(k, img('mark-wrong.gif'), 'wrong'));
      this.stamp(q.answer, img('mark-correct.png'), 'right');
      review.innerHTML = (a.ok ? `👀 Xem lại · ${a.by ? `<b>${escapeHtml(a.by)}</b> đã trả lời đúng` : 'Lớp đã trả lời đúng'} ✅` : '👀 Xem lại · chưa ai trả lời đúng câu này ❌')
        + ` · ${q.explain}`;
    }
    setSunCounters(total());
    setMeters();
    if (a) Race.done(); else Race.prepare(); // có máy chủ: khóa đáp án, chờ đua giành quyền
  },

  /* zombie lê bước từ ngoài màn hình vào */
  enter() {
    const z = $('#q-zombie');
    void z.offsetWidth;
    z.style.transition = 'translate 2.2s cubic-bezier(.3,.6,.4,1), scale .9s ease-out';
    z.style.translate = '0 0';
  },

  isOpen() {
    return !state.busy && !state.moving && onScreen('scr-question') && !answerOf(state.round, state.cur);
  },

  choose(k) {
    if (!this.isOpen() || state.tried.has(k) || Race.locked) return;
    const q = QS()[state.cur];
    if (k === q.answer) return this.finish({ ok: true, pick: k });
    this.onWrong(k);
  },

  /* MC bấm "Lộ đáp án": kết thúc câu khi không ai trả lời đúng */
  reveal() {
    if (!this.isOpen()) return;
    this.finish({ ok: false });
  },

  /* chốt kết quả câu hỏi; mỗi câu chỉ chốt một lần */
  finish({ ok, pick }) {
    state.busy = true;
    state.answers[state.round][state.cur] = { ok, by: null, wrong: [...state.tried] };
    state.pending = { lane: state.cur, ok };
    $('#btn-reveal').disabled = true;
    document.querySelectorAll('.ans').forEach(b => { b.disabled = true; });
    return ok ? Results.onCorrect(pick) : Results.onReveal();
  },

  stamp(k, src, cls) {
    const btn = document.querySelector(`[data-ans="${k}"]`);
    btn.classList.add(cls);
    btn.insertAdjacentHTML('beforeend', `<img class="stamp" src="${src}" alt="">`);
    return btn;
  },

  /* Sai: khóa đáp án đó, zombie tiến thêm một bước, câu hỏi vẫn mở cho bạn khác */
  async onWrong(k) {
    const tok = state.token, scr = $('#scr-question'), z = $('#q-zombie');
    state.busy = true;
    state.tried.add(k);
    const btn = this.stamp(k, img('mark-wrong.gif'), 'wrong');
    btn.disabled = true;
    const who = Race.enabled && Race.holder ? Race.nameOf(Race.holder) : ''; // có phòng đua: báo luôn người bị trừ điểm
    Race.onWrongAnswer();
    Sound.sfx('wrong');
    $('#q-vignette').animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 900 });
    FX.shake(scr, 10, 450);
    FX.floatText(scr, 640, 300, who ? `SAI RỒI! ${escapeHtml(who)} −10 điểm` : 'SAI RỒI! Mời bạn khác 🙋', 'float-txt bad wide');
    z.style.scale = ZOMBIE_SCALES[Math.min(state.tried.size, 3)];
    z.animate([{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 800 });
    Sound.sfx('chomp', .4);
    await wait(900);
    if (tok === state.token) state.busy = false;
  }
};
