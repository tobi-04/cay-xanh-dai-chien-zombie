/* Bảng xếp hạng cho chế độ đua điện thoại: top 3 ở góc trái trên, bảng đầy đủ (có mời ra khỏi phòng),
   và bảng chi tiết ở màn chiến thắng. Dữ liệu lấy từ máy chủ (Race.S). */
const Board = {
  ranked() {
    if (!Race.S) return [];
    return [...Race.S.players].sort((a, b) => b.score - a.score || b.stats.correct - a.stats.correct || a.name.localeCompare(b.name, 'vi'));
  },

  flowerSum: p => p.stats.flowers.reduce((a, b) => a + b, 0),

  /* top 3 góc trái: thanh ngắn dần theo thứ hạng 1 → 2 → 3 */
  prev: null,          // điểm lần trước của từng người, để biết ai vừa được cộng/trừ
  pending: new Map(),  // id → điểm cũ còn đang hiện, chờ số điểm "bay" tới rồi mới đổi

  renderTop3() {
    const top = this.ranked().slice(0, 3);
    $('#race-top3').innerHTML = top.length
      ? top.map((p, i) => `<div class="t3 t3-${i + 1}" data-id="${escapeHtml(p.id)}" data-act="board" title="Bấm để xem bảng xếp hạng đầy đủ">
          <span class="t3-medal">${i + 1}</span><span class="t3-name">${escapeHtml(p.name)}</span><span class="t3-pts">${this.pending.has(p.id) ? this.pending.get(p.id) : p.score}</span></div>`).join('')
      : '<div class="t3 t3-empty" data-act="board">Chưa có ai vào phòng</div>';
  },

  /* Có người vừa được cộng/trừ điểm (chọn hoa, trả lời sai): số điểm bay từ giữa màn chiếu tới đúng dòng của người đó
     ở góc trái trên (hoặc tới nút xếp hạng nếu người đó chưa vào top 3), rồi con số tăng/giảm dần. */
  detectChanges() {
    const S = Race.S, now = new Map(S.players.map(p => [p.id, p.score]));
    const scoring = S.phase === 'pick' || S.phase === 'result';
    if (this.prev && scoring) {
      for (const [id, score] of now) {
        const before = this.prev.get(id);
        if (before === undefined || before === score || this.pending.has(id)) continue;
        this.pending.set(id, before);
        setTimeout(() => this.fly(id, before, score), S.phase === 'pick' ? 1300 : 500); // chờ hoa lật xong
      }
    }
    this.prev = now;
  },

  fly(id, from, to) {
    const delta = to - from, stage = $('#stage');
    const label = FX.el(stage, `score-fly ${delta > 0 ? 'pos' : 'neg'}`, 640, 330, `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`);
    const row = document.querySelector(`.t3[data-id="${CSS.escape(id)}"]`);
    const target = row ? stagePos(row, .85, .5) : stagePos(document.querySelector('[data-act="board"].round-btn'), .5, .5);
    Sound.sfx(delta > 0 ? 'sun' : 'chomp', .6);
    label.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: .2 },
      { transform: `translate(calc(${target.x - 640}px - 50%), calc(${target.y - 330}px - 50%)) scale(.55)`, opacity: 1 }
    ], { duration: 1100, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).finished.then(() => {
      label.remove();
      this.pending.delete(id);
      this.renderTop3();
      const r = document.querySelector(`.t3[data-id="${CSS.escape(id)}"]`);
      if (!r) return;
      countUp([r.querySelector('.t3-pts')], from, to, 700);
      r.classList.add(delta > 0 ? 'gain' : 'loss');
      setTimeout(() => r.classList.remove('gain', 'loss'), 1200);
    });
  },

  /* bảng đầy đủ: MC xem trong lúc chơi và mời người ra khỏi phòng */
  renderModal() {
    const rows = this.ranked();
    $('#board-count').textContent = `${rows.filter(p => p.online).length}/${rows.length} đang online`;
    $('#board-rows').innerHTML = rows.map((p, i) => `<tr class="${p.online ? '' : 'off'}">
        <td class="rk">${['🥇', '🥈', '🥉'][i] || i + 1}</td>
        <td class="nm"><span class="dot ${p.online ? 'on' : ''}"></span>${escapeHtml(p.name)}</td>
        <td class="pt ${p.score < 0 ? 'neg' : ''}">${p.score}</td>
        <td>${p.stats.wins}</td><td>${p.stats.correct}</td><td>${p.stats.wrong}</td>
        <td class="${this.flowerSum(p) < 0 ? 'neg' : ''}">${p.stats.flowers.length ? this.flowerSum(p) : '–'}</td>
        <td><button class="kick" data-kick="${escapeHtml(p.id)}" title="Mời ${escapeHtml(p.name)} ra khỏi phòng" aria-label="Mời ${escapeHtml(p.name)} ra khỏi phòng">✕</button></td></tr>`).join('')
      || '<tr><td colspan="8" class="empty">Chưa có ai vào phòng — học sinh quét mã QR để tham gia</td></tr>';
  },

  open() { this.renderModal(); $('#race-board').classList.add('show'); },
  close() { $('#race-board').classList.remove('show'); },

  kick(id) {
    const p = Race.S && Race.S.players.find(x => x.id === id);
    if (p && confirm(`Mời "${p.name}" ra khỏi phòng? Điểm của bạn này sẽ bị xóa (vẫn vào lại được như người mới).`)) Race.host('kick', { id });
  },

  update() {
    this.detectChanges();
    this.renderTop3();
    if ($('#race-board').classList.contains('show')) this.renderModal();
  }
};
