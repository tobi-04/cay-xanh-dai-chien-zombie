/* Màn điện thoại: vào phòng bằng tên, chờ MC mở đua, bấm đáp án nhanh nhất.
   Thắng/thua do máy chủ quyết định theo đồng hồ của laptop, không theo đồng hồ điện thoại. */
const $ = s => document.querySelector(s);
const LETTERS = ['A', 'B', 'C', 'D'];
const IMG = name => `/assets/img/${name}`;
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* trình duyệt chặn lưu trữ */ } }
};
let pid = store.get('gq-pid'), token = store.get('gq-token'), myName = store.get('gq-name') || '', S = null, es = null, clockOffset = 0;
let pick = { roundNo: -1, choice: null, ok: null, ms: null }, countTimer = null, celebrated = -1, flowerShown = '', lastNotice = null, joined = false, toastTimer = null;

const views = ['v-join', 'v-wait', 'v-count', 'v-live', 'v-pick', 'v-result', 'v-final'];
const show = id => views.forEach(v => $('#' + v).classList.toggle('hidden', v !== id));
const secs = ms => (ms / 1000).toFixed(2) + ' giây';
const post = (url, body) => fetch(url, { method: 'POST', body: JSON.stringify({ ...body, token }) }).then(r => r.json()); // token: mã bí mật của riêng mình
const buzz = pattern => { try { navigator.vibrate && navigator.vibrate(pattern); } catch { /* máy không hỗ trợ rung */ } };

/* ---------- vào phòng ---------- */
async function join(name) {
  const res = await post('/api/join', { pid, name });
  if (res.error) { $('#join-msg').textContent = res.error; return false; }
  pid = res.pid; token = res.token; myName = name; joined = true;
  store.set('gq-pid', pid); store.set('gq-token', token); store.set('gq-name', name);
  connect();
  return true;
}

$('#join-form').onsubmit = async e => {
  e.preventDefault();
  Beep.init();
  const name = $('#name').value.trim();
  if (!name) return;
  $('#join-msg').textContent = 'Đang vào phòng…';
  try { if (await join(name)) $('#join-msg').textContent = ''; }
  catch { $('#join-msg').textContent = 'Không kết nối được. Điện thoại có đang dùng cùng wifi với laptop không?'; }
};
$('#btn-rename').onclick = () => { $('#name').value = myName; show('v-join'); };

/* ---------- chọn đáp án ---------- */
$('#choices').onclick = async e => {
  const btn = e.target.closest('[data-i]');
  if (!btn || !S || S.phase !== 'live' || pick.roundNo === S.roundNo) return;
  pick = { roundNo: S.roundNo, choice: +btn.dataset.i, ok: null, ms: null };
  Beep.play('tap');
  renderLive();
  try {
    const res = await post('/api/answer', { pid, roundNo: S.roundNo, choice: pick.choice });
    if (res.error) { $('#live-msg').textContent = res.error; return; }
    Object.assign(pick, res);
    Beep.play(res.ok ? 'go' : 'wrong');
    buzz(res.ok ? 60 : [80, 60, 80]);
    renderLive();
  } catch { $('#live-msg').textContent = 'Gửi không được — kiểm tra wifi'; }
};

function renderLive() {
  const mine = pick.roundNo === S.roundNo;
  $('#problem').textContent = S.problem.text + ' = ?';
  $('#choices').className = 'answers' + (mine ? ' locked' : '');
  $('#choices').innerHTML = S.problem.choices.map((c, i) => {
    const picked = mine && pick.choice === i, state = picked && pick.ok !== null ? (pick.ok ? ' ok' : ' bad') : '';
    return `<button class="ans${picked ? ' picked' : ''}${state}" data-i="${i}" aria-label="Đáp án ${LETTERS[i]}: ${c}"><span class="key">${LETTERS[i]}</span>${c}</button>`;
  }).join('');
  $('#live-msg').textContent = !mine ? 'Bấm thật nhanh!'
    : pick.ok === null ? 'Đã gửi…' : pick.ok ? `Đúng rồi! ${secs(pick.ms)} — chờ xem ai nhanh nhất…` : 'Sai rồi! Chờ lượt sau nhé.';
}

/* ---------- kết quả của riêng mình ---------- */
function setResult(img, title, sub, win = false) {
  $('#r-img').src = IMG(img);
  $('#r-title').textContent = title;
  $('#r-sub').textContent = sub;
  $('#v-result').classList.toggle('win', win);
}

function renderResult() {
  const myRank = S.ranking.findIndex(r => r.id === pid);
  const mine = S.responses.find(r => r.id === pid);
  const value = S.problem.choices[S.answer];
  if (S.holder === pid) {
    setResult('you-win.gif', 'BẠN GIÀNH QUYỀN!', myRank > 0 ? `Bạn được nhường quyền (hạng ${myRank + 1}). Trả lời câu hỏi trên màn chiếu nhé!` : `Nhanh nhất lớp: ${secs(mine.ms)}. Trả lời câu hỏi trên màn chiếu nhé!`, true);
    if (celebrated !== S.roundNo) { Beep.play('fanfare'); buzz([100, 50, 100, 50, 300]); }
    celebrated = S.roundNo;
    return;
  }
  const holderName = S.holder ? (S.players.find(p => p.id === S.holder) || {}).name : null;
  const who = holderName ? `Quyền trả lời thuộc về ${holderName}.` : (S.ranking.length ? '' : 'Không ai đúng lượt này.');
  if ((S.passed || []).includes(pid)) setResult('mark-wrong.gif', 'SAI CÂU HỎI · −10', `Bạn đã giành quyền nhưng trả lời sai câu hỏi chính nên bị trừ 10 điểm. ${who}`);
  else if (mine && mine.ok) setResult('mark-correct.png', `ĐÚNG! HẠNG ${myRank + 1}`, `${secs(mine.ms)}. ${who}`);
  else if (mine) setResult('mark-wrong.gif', 'SAI RỒI!', `${S.problem.text} = ${value}. ${who}`);
  else setResult('zombie-reach.gif', 'BẠN CHƯA CHỌN', `${S.problem.text} = ${value}. ${who}`);
}

function render() {
  const me = S.players.find(p => p.id === pid);
  if (!me) { // bị MC mời ra khỏi phòng hoặc máy chủ khởi động lại
    show('v-join'); $('#me').textContent = ''; $('#btn-rank').classList.add('hidden'); $('#rank-sheet').classList.add('hidden');
    if (joined) { $('#name').value = myName; $('#join-msg').textContent = 'Bạn đã ra khỏi phòng. Bấm VÀO PHÒNG để vào lại.'; joined = false; if (es) es.close(); }
    return;
  }
  $('#btn-rank').classList.remove('hidden');
  if (!$('#rank-sheet').classList.contains('hidden')) renderRanking($('#rank-list'));
  // thông báo trừ điểm: chỉ báo cái mới xảy ra sau khi đã vào phòng, không báo lại cái cũ khi tải lại trang
  const seq = S.notice ? S.notice.seq : 0;
  if (lastNotice !== null && seq !== lastNotice && S.notice.id === pid) toast(`${S.notice.amount} điểm vì trả lời sai 😢`);
  lastNotice = seq;
  $('#me').textContent = me.name;
  $('#pts').textContent = me.score;
  clearInterval(countTimer);
  if (S.phase === 'lobby') { show('v-wait'); $('#wait-title').textContent = `Chào ${me.name}!`; }
  if (S.phase === 'countdown') {
    show('v-count');
    const draw = () => { $('#count').textContent = Math.max(1, Math.ceil((S.startAt - (Date.now() + clockOffset)) / 1000)); };
    draw(); countTimer = setInterval(draw, 100);
  }
  if (S.phase === 'live') { show('v-live'); renderLive(); }
  if (S.phase === 'result') { show('v-result'); renderResult(); }
  if (S.phase === 'pick') { show('v-pick'); renderPick(); }
  if (S.phase === 'final') { show('v-final'); renderFinal(me); }
}

/* ---------- chọn hoa may mắn: người trả lời đúng chọn, cả lớp cùng xem ---------- */
function renderPick() {
  const k = S.pick, mine = k.id === pid, done = k.chosen !== null;
  const value = done ? k.values[k.chosen] : null, sign = v => (v > 0 ? '+' : '') + v;
  $('#flowers').innerHTML = Array.from({ length: k.count }, (_, i) => {
    const v = done ? k.values[i] : null;
    const cls = done ? (i === k.chosen ? 'chosen' : 'dim') : (k.aim === i ? 'aim' : '');
    const tag = v === null ? '?' : sign(v);
    return `<button class="flower ${cls}" data-f="${i}" ${!mine || done ? 'disabled' : ''} aria-label="Bông hoa ${i + 1}">
      <img src="${IMG('sunflower.png')}" alt=""><span class="tag ${v === null ? '' : v > 0 ? 'pos' : 'neg'}">${tag}</span></button>`;
  }).join('');
  $('#btn-lock').classList.toggle('hidden', !mine || done || k.aim === null);
  const title = $('#pick-title');
  title.classList.toggle('big-gain', done);
  title.classList.toggle('neg', done && value < 0);
  if (!done) {
    title.textContent = mine ? 'CHỌN 1 BÔNG HOA!' : `${k.name} ĐANG CHỌN HOA…`;
    $('#pick-sub').textContent = mine ? 'Mỗi bông giấu một số điểm, có bông bị TRỪ điểm! Bấm để ngắm, rồi bấm CHỐT. Cả lớp đang xem trên màn chiếu.' : 'Xem trên màn chiếu cùng cả lớp nhé!';
  } else {
    title.textContent = mine ? `${sign(value)} ĐIỂM!` : `${k.name}: ${sign(value)} điểm`;
    $('#pick-sub').textContent = value < 0 ? 'Ối, bông hoa bị trừ điểm 😱' : 'Tuyệt vời! 🌻';
    const key = S.roundNo + ':' + k.id;
    if (flowerShown !== key) { flowerShown = key; Beep.play(value < 0 ? 'wrong' : 'fanfare'); if (mine) buzz(value < 0 ? [200] : [80, 40, 80, 40, 200]); }
  }
}

$('#flowers').onclick = e => {
  const f = e.target.closest('[data-f]');
  if (!f || f.disabled || !S || !S.pick || S.pick.id !== pid || S.pick.chosen !== null) return;
  Beep.play('tap');
  S.pick.aim = +f.dataset.f; renderPick();          // ngắm ngay trên máy mình, máy chủ báo cho màn chiếu
  post('/api/pick/aim', { pid, i: +f.dataset.f }).catch(() => {});
};
$('#btn-lock').onclick = async () => {
  if (!S || !S.pick || S.pick.aim === null || S.pick.chosen !== null) return;
  $('#btn-lock').disabled = true;
  try {
    const res = await post('/api/pick/choose', { pid, i: S.pick.aim });
    if (res.error) $('#pick-sub').textContent = res.error;
  } catch { $('#pick-sub').textContent = 'Gửi không được — kiểm tra wifi'; }
  $('#btn-lock').disabled = false;
};

/* ---------- bảng xếp hạng & kết quả chung ---------- */
const ranked = () => [...S.players].sort((a, b) => b.score - a.score || b.stats.correct - a.stats.correct || a.name.localeCompare(b.name, 'vi'));
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderRanking(list) {
  list.innerHTML = ranked().map((p, i) => `<li class="${p.id === pid ? 'me' : ''}">
    <span class="rk">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="nm">${escapeHtml(p.name)}${p.id === pid ? ' (bạn)' : ''}</span>
    <span class="pt ${p.score < 0 ? 'neg' : ''}">${p.score}</span></li>`).join('');
}

function renderFinal(me) {
  const all = ranked(), rank = all.findIndex(p => p.id === pid) + 1, st = me.stats;
  const flowers = st.flowers.length ? st.flowers.map(v => (v > 0 ? '+' : '') + v).join(', ') : 'chưa chọn bông nào';
  $('#my-result').innerHTML = `<div class="my-rank">Hạng <b>${rank}</b>/${all.length}</div>
    <div class="my-pts ${me.score < 0 ? 'neg' : ''}">${me.score} điểm</div>
    <div class="my-stats"><span>⚡ Thắng đua: <b>${st.wins}</b></span><span>✅ Đúng: <b>${st.correct}</b></span><span>❌ Sai: <b>${st.wrong}</b></span></div>
    <div class="my-flowers">🌻 Hoa đã chọn: ${flowers}</div>`;
  renderRanking($('#final-list'));
  if (celebrated !== 'final') { celebrated = 'final'; Beep.play('fanfare'); }
}

function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.remove('hidden');
  Beep.play('wrong'); buzz([200]);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3500);
}

$('#btn-rank').onclick = () => { if (!S) return; renderRanking($('#rank-list')); $('#rank-sheet').classList.remove('hidden'); };
$('#btn-rank-close').onclick = () => $('#rank-sheet').classList.add('hidden');

/* ---------- kết nối thời gian thực ---------- */
function connect() {
  if (es) es.close();
  es = new EventSource('/events?pid=' + encodeURIComponent(pid));
  es.onmessage = e => { S = JSON.parse(e.data); clockOffset = S.now - Date.now(); $('#offline').classList.add('hidden'); render(); };
  es.onerror = () => $('#offline').classList.remove('hidden');
}

/* Mở lại trang thì tự vào phòng bằng tên cũ */
if (pid && myName) { $('#name').value = myName; join(myName).catch(() => show('v-join')); }
else show('v-join');
