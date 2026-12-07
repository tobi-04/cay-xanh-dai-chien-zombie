/* Trạng thái game, chuyển màn và vài hàm dùng chung */
const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));

const state = {
  round: 0,           // vòng đang chơi (0–2)
  cur: 0,             // câu đang mở trong vòng (0–4)
  answers: ROUND_QUESTIONS.map(r => r.map(() => null)), // {pick, ok} sau khi trả lời; mỗi câu chỉ trả lời 1 lần
  busy: false,        // đang chạy hiệu ứng, khóa chọn đáp án
  moving: false,      // đang chuyển màn
  token: 0,           // đổi mỗi lần chuyển màn để hủy hiệu ứng cũ
  pending: null,      // hàng cỏ cần diễn kết quả khi về bãi cỏ: {lane, ok}
  autoNext: false     // diễn xong thì tự mở câu tiếp theo
};

const R = () => ROUNDS[state.round];
const QS = () => ROUND_QUESTIONS[state.round];
const answerOf = (r, i) => state.answers[r][i];
const roundDone = r => state.answers[r].every(a => a !== null);
const roundCorrect = r => state.answers[r].filter(a => a && a.ok).length;
const roundUnlocked = r => r === 0 || roundDone(r - 1);
const laneUnlocked = i => i === 0 || answerOf(state.round, i - 1) !== null;
const total = () => state.answers.flat().filter(a => a && a.ok).length * POINTS;
const onScreen = id => $('#' + id).classList.contains('active');

function resetGame() {
  state.answers = ROUND_QUESTIONS.map(r => r.map(() => null));
  Object.assign(state, { round: 0, cur: 0, pending: null, autoNext: false });
}

function fit() {
  $('#stage').style.setProperty('--s', Math.min(innerWidth / 1280, innerHeight / 720));
}

/* Tọa độ (trong khung 1280×720) của một điểm trên phần tử; fx, fy là tỉ lệ 0–1 theo chiều ngang/dọc */
function stagePos(el, fx = .5, fy = .5) {
  const r = el.getBoundingClientRect(), s = $('#stage').getBoundingClientRect(), k = s.width / 1280;
  return { x: (r.left - s.left + r.width * fx) / k, y: (r.top - s.top + r.height * fy) / k };
}

function setSunCounters(value) {
  document.querySelectorAll('.sun-num').forEach(el => { el.textContent = value; });
}

function setMeters() {
  const n = QS().length, done = state.answers[state.round].filter(a => a !== null).length, pct = (done / n * 100) + '%';
  $('#lawn-meter').style.width = pct;
  $('#q-meter').style.width = pct;
  $('#lawn-meter-txt').textContent = `${R().name} · đã trả lời ${done}/${n} · đúng ${roundCorrect(state.round)}`;
  $('#q-meter-txt').textContent = `${R().name} · Câu ${state.cur + 1}/${n}`;
}

/* Đếm số tăng dần trên một hoặc nhiều phần tử */
function countUp(els, from, to, ms = 600) {
  const steps = Math.max(1, Math.round(ms / 40));
  for (let i = 1; i <= steps; i++) {
    setTimeout(() => els.forEach(el => { el.textContent = Math.round(from + (to - from) * i / steps); }), i * 40);
  }
}
function countSunTo(target) {
  const els = [...document.querySelectorAll('.sun-num')];
  countUp(els, parseInt(els[0].textContent, 10) || 0, target);
  document.querySelectorAll('.sun-counter').forEach(c => FX.bump(c));
}

/* Chuyển màn kiểu game: vòng tròn khép lại → cây đậu nháy giữa màn → vòng tròn mở ra */
const onEnter = {};
async function go(id, prepare) {
  if (state.moving) return;
  state.moving = true; state.token++;
  const curtain = $('#curtain'), iris = curtain.querySelector('.iris'), logo = curtain.querySelector('.curtain-logo');
  const open = { width: '1800px', height: '1800px', marginLeft: '-900px', marginTop: '-900px' };
  const shut = { width: '0px', height: '0px', marginLeft: '0px', marginTop: '0px' };
  curtain.style.visibility = 'visible';
  try {
    await iris.animate([open, shut], { duration: 420, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }).finished;
    logo.animate([{ transform: 'scale(0) rotate(-30deg)' }, { transform: 'scale(1.15) rotate(6deg)', offset: .6 }, { transform: 'scale(1)' }], { duration: 280, fill: 'forwards' });
    if (prepare) prepare();
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    void $('#stage').offsetWidth; // để hiệu ứng xuất hiện của màn mới chạy lại kể cả khi ở cùng màn
    $('#' + id).classList.add('active');
    await wait(300);
    logo.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: 160, fill: 'forwards' });
    await iris.animate([shut, open], { duration: 480, easing: 'cubic-bezier(.1,.6,.4,1)', fill: 'forwards' }).finished;
  } finally {
    curtain.style.visibility = 'hidden';
    state.moving = false;
  }
  if (onEnter[id]) onEnter[id]();
}
