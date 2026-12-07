/* Kết quả một câu hỏi: hiệu ứng đúng/lộ đáp án, hộp ghi tên người trả lời đúng, bảng xếp hạng cá nhân */
const Results = {
  nextLabel() {
    return roundDone(state.round) ? 'Kết thúc vòng ▶' : 'Câu tiếp theo ▶';
  },

  /* Đúng: cây tấn công kiểu riêng của vòng, zombie ngã, rồi hỏi tên người trả lời */
  async onCorrect(k) {
    const tok = state.token, q = QS()[state.cur], scr = $('#scr-question'), z = $('#q-zombie');
    const bp = stagePos(Question.stamp(k, img('mark-correct.png'), 'right'), .9, .2);
    FX.stars(scr, bp.x, bp.y, 10, 110);
    Sound.sfx('correct');
    await FX.attack(R().attack, scr, $('#q-plant'), z, () => tok === state.token);
    if (tok !== state.token) return;
    const pos = stagePos(z, .5, .5), feet = stagePos(z, .5, .97);
    FX.flash(scr, pos.x, pos.y, 300);
    await FX.die(z);
    FX.dust(scr, Math.min(feet.x, 1180), 700, 10);
    if (tok !== state.token) return;
    Sound.sfx('sun');
    FX.floatText(scr, pos.x - 60, pos.y - 80, `+${POINTS}`);
    await FX.sun(scr, { x: pos.x - 60, y: pos.y }, { x: 40, y: 30 }, R().reward);
    countSunTo(total());
    setMeters();
    $('#good-gain').textContent = `+${POINTS} ☀ cho cả lớp`;
    $('#good-explain').textContent = '💡 ' + q.explain;
    $('#btn-next').textContent = this.nextLabel();
    this.renderWho();
    Race.onCorrect();
    $('#ov-good').classList.add('show');
    FX.stars($('#ov-good'), 640, 200, 18, 300);
    if (!$('.who').classList.contains('fixed')) setTimeout(() => $('#who-input').focus(), 300);
  },

  /* Không ai đúng: lộ đáp án, zombie ăn cây, dòng chữ "THE ZOMBIES ATE YOUR BRAINS!" rơi xuống */
  async onReveal() {
    const tok = state.token, q = QS()[state.cur], plant = $('#q-plant');
    Race.done();
    Question.stamp(q.answer, img('mark-correct.png'), 'right');
    $('#q-zombie').style.scale = '1.45';
    for (let i = 0; i < 3; i++) { Sound.sfx('chomp', .6); FX.shake(plant, 6, 280); await wait(300); }
    if (tok !== state.token) return;
    const c = stagePos(plant, .5, .5);
    FX.burst($('#scr-question'), c.x, c.y, { n: 12, colors: ['#62c43e', '#3f8f22', '#b6f57d'], dist: 80, size: 14, dur: 600, gravity: 40 });
    plant.animate([{ scale: '1', opacity: 1 }, { scale: '0', opacity: 0 }], { duration: 350, fill: 'forwards' });
    Sound.sfx('brains', 0.8);
    const b = $('#brains');
    await b.animate([{ translate: '0 0', rotate: '-6deg' }, { translate: '0 760px', rotate: '3deg', offset: .55 }, { translate: '0 715px', rotate: '-2deg', offset: .75 }, { translate: '0 740px', rotate: '0deg' }],
      { duration: 1100, easing: 'ease-out', fill: 'forwards' }).finished;
    await wait(1000);
    if (tok !== state.token) return;
    b.animate([{ translate: '0 740px' }, { translate: '0 0' }], { duration: 400, easing: 'ease-in', fill: 'forwards' });
    setMeters();
    $('#bad-msg').innerHTML = `Chưa ai trả lời đúng. Đáp án đúng là <b>${LETTERS[q.answer]}</b>: ${q.options[q.answer]}.`;
    $('#bad-explain').textContent = '💡 ' + q.explain;
    $('#btn-next-bad').textContent = this.nextLabel();
    $('#ov-bad').classList.add('show');
  },

  /* ----- ghi tên người trả lời đúng ----- */
  tally() {
    const count = {};
    state.answers.flat().forEach(a => { if (a && a.ok && a.by) count[a.by] = (count[a.by] || 0) + 1; });
    return Object.entries(count).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'vi'));
  },

  renderWho() {
    const input = $('#who-input');
    input.value = '';
    $('.who').classList.remove('fixed'); // chế độ đua sẽ khóa lại bằng tên người giành quyền
    $('#who-chips').innerHTML = this.tally().map(([name, n]) =>
      `<button class="who-chip" data-who="${escapeHtml(name)}">${escapeHtml(name)} <small>${n}</small></button>`).join('');
  },

  pickWho(name) {
    $('#who-input').value = name;
    document.querySelectorAll('.who-chip').forEach(c => c.classList.toggle('on', c.dataset.who === name));
  },

  /* Lưu tên (nếu có) vào câu vừa trả lời đúng; tên trùng không phân biệt hoa thường thì gộp làm một */
  saveWho() {
    if (!$('#ov-good').classList.contains('show') || $('.who').classList.contains('fixed')) return;
    const a = answerOf(state.round, state.cur);
    const typed = $('#who-input').value.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!a || !a.ok || !typed) return;
    const known = this.tally().map(([n]) => n).find(n => n.toLocaleLowerCase('vi') === typed.toLocaleLowerCase('vi'));
    a.by = known || typed;
  }
};

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
