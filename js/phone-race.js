/* Chế độ "đua giành quyền bằng điện thoại" — chỉ bật khi game được mở qua máy chủ (node server/server.mjs).
   Mở file HTML trực tiếp hoặc bản 1 file thì phần này tự tắt, game chạy như cũ (MC tự chọn người trả lời).
   Có phòng đua thì bắt buộc phải đua giành quyền; chỉ khi chưa có ai trong phòng MC mới được tự chọn. */
const Race = {
  enabled: false, S: null, offset: 0, url: '',
  locked: false,     // ô đáp án đang khóa, chờ đua
  racing: false,     // đang hiện bảng đua trên màn chiếu
  holder: null,      // người đang giữ quyền trả lời câu hiện tại
  awaitingPass: false,
  flowers: false,    // đang chiếu vườn hoa may mắn
  helpPick: false,   // MC bật chế độ chọn hoa giúp
  revealedKey: '',
  timer: null,

  async init() {
    if (!location.protocol.startsWith('http')) return;
    try { const info = await (await fetch('/api/info')).json(); this.url = info.urls[0] || location.origin + '/play'; } catch { return; }
    this.enabled = true;
    document.body.classList.add('race-on');
    document.querySelectorAll('.race-url').forEach(el => { el.textContent = this.url.replace(/^https?:\/\//, ''); });
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    s.onload = s.onerror = () => this.drawQr();
    document.head.appendChild(s);
    const es = new EventSource('/events');
    es.onmessage = e => { this.S = JSON.parse(e.data); this.offset = this.S.now - Date.now(); this.update(); };
  },

  drawQr() {
    [['#race-qr-big', 300], ['#race-qr-mini', 150]].forEach(([sel, size]) => {
      const el = $(sel);
      el.innerHTML = '';
      if (window.QRCode) new QRCode(el, { text: this.url, width: size, height: size, correctLevel: QRCode.CorrectLevel.M });
      else el.innerHTML = '<small>Không tải được mã QR (chưa có Internet) — gõ địa chỉ bên dưới</small>';
    });
  },

  host(action, body = {}) {
    if (!this.enabled) return Promise.resolve();
    return fetch('/api/host/' + action, { method: 'POST', headers: { 'X-MC': '1' }, body: JSON.stringify(body) })
      .then(r => { // máy này chưa có quyền MC (chưa mở link có mã, hoặc phiên đã hết hạn) → báo một lần
        if (r.status === 403 && !this.warnedAuth) { this.warnedAuth = true; alert('Máy này chưa có quyền MC nên điện thoại không nhận lệnh.\nHãy mở lại link MC có mã (…/?key=MÃ-MC).'); }
      }).catch(() => {});
  },
  nameOf(id) { return ((this.S && this.S.players.find(p => p.id === id)) || {}).name || ''; },
  online() { return this.S ? this.S.players.filter(p => p.online).length : 0; },

  /* ---------- gắn vào màn câu hỏi ---------- */
  prepare() {               // mở câu chưa trả lời → khóa đáp án, chờ MC bấm đua
    if (!this.enabled) return;
    this.holder = null; this.awaitingPass = false;
    this.lock(true); this.bar('start'); this.banner(''); this.closeOverlay();
    this.host('idle');
  },
  done() {                  // rời câu hỏi / câu đã chốt → điện thoại về màn chờ
    if (!this.enabled) return;
    this.holder = null; this.awaitingPass = false;
    this.lock(false); this.bar(''); this.banner(''); this.closeOverlay();
    this.host('idle');
  },
  lock(v) { this.locked = v; $('#answers').classList.toggle('race-locked', v); },
  banner(text) { const b = $('#race-banner'); b.textContent = text; b.classList.toggle('show', !!text); },
  bar(mode) {
    const b = $('#race-bar');
    b.classList.toggle('show', !!mode);
    if (!mode) return;
    b.innerHTML = (mode === 'again' ? '<div class="race-note">Không còn ai đúng phép tính để nhường quyền</div>' : '')
      + `<button class="pill-btn gold pulse" data-act="raceStart">⚡ ${mode === 'again' ? 'ĐUA LẠI' : 'ĐUA GIÀNH QUYỀN'} <small>(Space)</small></button>
         ${this.online() === 0 ? '<button class="pill-btn brown small" data-act="raceSkip">Chưa có ai trong phòng — MC tự chọn người trả lời</button>' : ''}`;
  },

  start() {
    if (!this.enabled || !onScreen('scr-question') || answerOf(state.round, state.cur)) return;
    this.racing = true; this.bar('');
    $('#race-ov').classList.add('show');
    Sound.sfx('ready', .6);
    this.host('start');
  },
  skip() { this.holder = null; this.lock(false); this.bar(''); this.closeOverlay(); },
  accept() {                // MC mời người thắng trả lời
    if (!this.S || !this.S.holder) return;
    this.holder = this.S.holder;
    this.closeOverlay(); this.lock(false);
    this.banner(`🙋 ${this.nameOf(this.holder)} đang trả lời`);
  },
  closeOverlay() { this.racing = false; this.flowers = false; clearInterval(this.timer); $('#race-ov').classList.remove('show'); },

  /* MC chọn đáp án sai cho người giữ quyền → nhường cho người đúng nhanh kế tiếp */
  onWrongAnswer() {
    if (!this.enabled || !this.holder) return;
    this.awaitingPass = true;
    this.host('judge', { correct: false });
  },
  onCorrect() {
    if (!this.enabled || !this.holder) return;
    const name = this.nameOf(this.holder);
    if (name) {                           // người giành quyền trả lời đúng → ghi tên luôn, không cho sửa
      const a = answerOf(state.round, state.cur);
      if (a) a.by = name;
      $('.who').classList.add('fixed');
      $('#who-fixed').textContent = name;
      $('#good-gain').textContent = `🙋 ${name} trả lời đúng!`;
    }
    this.host('judge', { correct: true }); // máy chủ mở lượt chọn hoa cho người này
    this.holder = null; this.banner('');
    this.flowers = true; this.helpPick = false;
    $('#race-card').innerHTML = '';
    $('#race-ov').classList.add('show');
  },

  /* ---------- cập nhật từ máy chủ ---------- */
  update() {
    const S = this.S;
    $('#race-count').textContent = `${this.online()} bạn đã vào phòng`;
    Board.update();
    $('#race-players').innerHTML = S.players.map(p => `<li class="${p.online ? '' : 'off'}"><span>${escapeHtml(p.name)}</span><button class="chip-kick" data-kick="${escapeHtml(p.id)}" title="Mời ${escapeHtml(p.name)} ra khỏi phòng" aria-label="Mời ${escapeHtml(p.name)} ra khỏi phòng">✕</button></li>`).join('') || '<li class="off">Chưa có ai</li>';
    if (this.awaitingPass && S.phase === 'result' && S.holder !== this.holder) {
      this.awaitingPass = false;
      this.holder = S.holder;
      if (this.holder) this.banner(`🙋 Nhường quyền: ${this.nameOf(this.holder)} trả lời`);
      else { this.banner(''); this.lock(true); this.bar('again'); }
    }
    if (this.racing === true) this.renderOverlay();
    if (this.flowers && S.pick) this.renderFlowers();
  },

  renderOverlay() {
    const S = this.S, card = $('#race-card');
    clearInterval(this.timer);
    if (S.phase === 'countdown') {
      const draw = () => {
        const n = Math.max(1, Math.ceil((S.startAt - (Date.now() + this.offset)) / 1000));
        if (card.dataset.n !== String(n)) { card.dataset.n = n; card.innerHTML = `<div class="race-head">NHÌN ĐIỆN THOẠI!</div><div class="race-count">${n}</div>`; }
      };
      card.dataset.n = ''; draw(); this.timer = setInterval(draw, 100);
    } else if (S.phase === 'live') {
      card.dataset.n = '';
      card.innerHTML = `<div class="race-head">ĐUA GIÀNH QUYỀN</div>
        <div class="race-problem">${escapeHtml(S.problem.text)} = ?</div>
        <div class="race-choices">${S.problem.choices.map((c, i) => `<div class="race-choice"><span class="key">${LETTERS[i]}</span>${c}</div>`).join('')}</div>
        <div class="race-live"><span>${S.answered}/${this.online()} bạn đã chọn</span><span id="race-clock"></span></div>`;
      const tick = () => { const c = $('#race-clock'); if (c) c.textContent = ((Date.now() + this.offset - S.startAt) / 1000).toFixed(1) + ' s'; };
      tick(); this.timer = setInterval(tick, 100);
    } else if (S.phase === 'result') {
      const first = S.ranking[0];
      const podium = S.ranking.slice(0, 5).map((r, i) => `<li>${i + 1}. ${escapeHtml(r.name)} · ${(r.ms / 1000).toFixed(2)}s</li>`).join('');
      card.innerHTML = first
        ? `<img class="race-win-gif" src="${img('you-win.gif')}" alt="">
           <div class="race-name">${escapeHtml(this.nameOf(S.holder) || first.name)}</div>
           <div class="race-sub">giành quyền trả lời · ${(first.ms / 1000).toFixed(2)} giây · ${escapeHtml(S.problem.text)} = ${S.problem.choices[S.answer]}</div>
           <ol class="race-podium">${podium}</ol>
           <div class="row"><button class="pill-btn green pulse" data-act="raceAccept">🙋 Mời ${escapeHtml(this.nameOf(S.holder) || first.name)} trả lời ▶</button></div>`
        : `<div class="race-head">KHÔNG AI ĐÚNG!</div>
           <div class="race-sub">${escapeHtml(S.problem.text)} = ${S.problem.choices[S.answer]}</div>
           <div class="row"><button class="pill-btn gold pulse" data-act="raceStart">⚡ Đua lại <small>(Enter)</small></button></div>`;
      Sound.sfx(first ? 'correct' : 'wrong', .7);
      this.racing = 'result'; // giữ bảng kết quả, không vẽ lại mỗi lần có cập nhật
    }
  },

  /* ---------- vườn hoa may mắn trên màn chiếu: cả lớp xem người thắng chọn hoa ---------- */
  renderFlowers() {
    const k = this.S.pick, done = k.chosen !== null, sign = v => (v > 0 ? '+' : '') + v;
    const key = this.S.roundNo + ':' + k.id + ':' + k.chosen;
    const fresh = done && this.revealedKey !== key;  // vừa chốt → chạy hiệu ứng lật hoa đúng một lần
    const flowers = Array.from({ length: k.count }, (_, i) => {
      const v = done ? k.values[i] : null;
      const cls = done ? (i === k.chosen ? 'chosen' : 'other') : (k.aim === i ? 'aim' : '');
      const delay = done && i !== k.chosen ? (fresh ? .9 + i * .18 : 0) : 0;
      return `<button class="mflower ${cls}" data-pickfor="${i}" style="--d:${delay}s" ${done || !this.helpPick ? 'tabindex="-1"' : ''}>
        ${k.aim === i && !done ? `<span class="pointer">👆 ${escapeHtml(k.name)}</span>` : ''}
        <img src="${img('sunflower.png')}" alt=""><span class="mtag ${v === null ? '' : v > 0 ? 'pos' : 'neg'}">${v === null ? '?' : sign(v)}</span></button>`;
    }).join('');
    const value = done ? k.values[k.chosen] : 0;
    $('#race-card').innerHTML = `<div class="race-head">🌻 VƯỜN HOA MAY MẮN 🌻</div>
      <div class="race-sub">${done ? `${escapeHtml(k.name)} chọn bông số ${k.chosen + 1}: <b class="${value < 0 ? 'neg' : 'pos'}">${sign(value)} điểm</b>`
        : `<b>${escapeHtml(k.name)}</b> đang chọn 1 trong 5 bông trên điện thoại… (có bông bị trừ điểm!)`}</div>
      <div class="mflowers ${this.helpPick && !done ? 'help' : ''}">${flowers}</div>
      <div class="row">${done ? '<button class="pill-btn green pulse" data-act="flowersDone">Tiếp tục ▶ <small>(Enter)</small></button>'
        : `<button class="pill-btn brown small" data-act="flowersHelp">${this.helpPick ? 'Hủy chọn giúp' : 'Điện thoại lỗi? MC chọn giúp'}</button>`}</div>`;
    if (fresh) {
      this.revealedKey = key;
      Sound.sfx(value < 0 ? 'brains' : 'win', .7);
      FX.floatText($('#race-ov'), 640, 330, `${sign(value)} điểm`, value < 0 ? 'float-txt bad wide' : 'float-txt wide');
      if (value > 0) FX.stars($('#race-ov'), 640, 330, 22, 320);
    }
  },
  pickFor(i) { if (this.helpPick && this.S.pick && this.S.pick.chosen === null) this.host('pickFor', { i }); },
  toggleHelp() { this.helpPick = !this.helpPick; this.renderFlowers(); },

  onKey(e) {
    if (!this.enabled || !onScreen('scr-question')) return false;
    const k = e.key.toLowerCase();
    if (this.flowers) {
      if (k === 'enter' && this.S.pick && this.S.pick.chosen !== null) this.closeOverlay();
      return true;
    }
    if (this.racing === 'result' && k === 'enter') {
      if (this.S.holder) this.accept(); else this.start();
      return true;
    }
    if (this.racing) return true;                    // đang đua: chặn phím A–D của MC
    if ($('#race-bar').classList.contains('show') && e.code === 'Space') { e.preventDefault(); this.start(); return true; }
    return false;
  }
};

Race.init();
