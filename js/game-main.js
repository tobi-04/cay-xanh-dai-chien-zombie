/* Điều phối: chọn vòng (slide 3), "Chuẩn bị chơi" (slide 6/15/24), nút bấm và bàn phím */

/* Bản đồ 3 hòn đảo — tọa độ theo slide 3 và slide 22 */
const ISLANDS = [
  { x: 51, y: 101, w: 346, label: [90, 504], mark: [90, 353] },
  { x: 422, y: -50, w: 358, label: [499, 432], mark: [538, 238] },
  { x: 870, y: 101, w: 371, label: [896, 540], mark: [934, 360] }
];

function renderMap() {
  $('#islands').innerHTML = ROUNDS.map((r, i) => {
    const s = ISLANDS[i], open = roundUnlocked(i), done = roundDone(i), ok = roundCorrect(i);
    const mark = done ? `<img class="island-mark" src="${img(ok >= Math.ceil(Q_PER_ROUND / 2) ? 'mark-correct.png' : 'mark-wrong.gif')}" style="left:${s.mark[0]}px;top:${s.mark[1]}px" alt="">` : '';
    const cls = !open ? 'locked' : (!done ? 'current' : '');
    return `<img class="island ${cls}" data-round="${i}" src="${img(r.island)}" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;--i:${i}" alt="${r.name}">
      <div class="island-label ${cls}" data-round="${i}" style="left:${s.label[0]}px;top:${s.label[1]}px;--i:${i}">${r.name}<small>${r.map}${done ? ` · ${ok}/${Q_PER_ROUND} câu đúng` : (open ? '' : ' · 🔒')}</small></div>${mark}`;
  }).join('');
  $('#btn-final').style.display = ROUNDS.every((_, i) => roundDone(i)) ? 'block' : 'none';
  $('#map-score').textContent = total();
}

function openRound(r) {
  if (r >= ROUNDS.length || !roundUnlocked(r)) return false;
  state.round = r;
  state.autoNext = false;
  if (roundDone(r)) go('scr-lawn', () => Lawn.render()); // vòng đã chơi: vào xem lại
  else go('scr-ready', () => { $('#scr-ready').style.backgroundImage = `url(${img(R().lawn)})`; });
  return true;
}

async function runReady() {
  const tok = state.token, el = $('#ready-text');
  Sound.music('');
  Sound.sfx('ready');
  await wait(200);
  for (const [word, cls] of [[R().name, 'w1'], ['Chuẩn bị…', 'w2'], ['CHƠI!', 'w3']]) {
    el.textContent = word;
    el.className = 'ready-text';
    void el.offsetWidth; el.classList.add('pop', cls);
    await wait(cls === 'w3' ? 1200 : 950);
    if (tok !== state.token) return;
  }
  el.textContent = '';
  go('scr-lawn', () => Lawn.render());
}

Object.assign(onEnter, {
  'scr-intro': () => Sound.music('intro'),
  'scr-map': () => Sound.music('victory'),
  'scr-ready': runReady,
  'scr-lawn': () => { Sound.music('lawn'); Lawn.enter(); },
  'scr-question': () => { Sound.music('lawn'); Question.enter(); },
  'scr-win': () => { Sound.music('victory'); celebrateWin(); Race.host('final'); } // điện thoại cũng chuyển sang kết quả chung
});

const ACTIONS = {
  enter: () => { Sound.preloadAll(); go('scr-intro'); },
  howto: () => $('#howto').classList.add('show'),
  closehow: () => $('#howto').classList.remove('show'),
  start: () => go('scr-map', renderMap),
  home: () => go('scr-intro'),
  map: () => go('scr-map', () => { renderMap(); $('#confetti').innerHTML = ''; }),
  lawn: () => { Results.saveWho(); Race.done(); go('scr-lawn', () => Lawn.render()); },
  prev: () => { if (state.cur > 0) openLevel(state.cur - 1); },
  next: () => { state.autoNext = true; ACTIONS.lawn(); },
  reveal: () => Question.reveal(),
  raceStart: () => Race.start(),
  raceSkip: () => Race.skip(),
  raceAccept: () => Race.accept(),
  flowersDone: () => Race.closeOverlay(),
  board: () => Board.open(),
  toggleMini: () => { // ẩn/hiện thẻ QR nhỏ ở góc màn giới thiệu và chọn vòng; nhớ lựa chọn khi tải lại trang
    const hidden = document.body.classList.toggle('mini-hidden');
    $('#btn-mini').textContent = hidden ? 'Hiện mã QR nhỏ ở góc' : 'Ẩn mã QR nhỏ ở góc';
    try { localStorage.setItem('race-mini-hidden', hidden ? '1' : ''); } catch { /* trình duyệt chặn lưu trữ */ }
  },
  closeBoard: () => Board.close(),
  flowersHelp: () => Race.toggleHelp(),
  room: () => $('#race-room').classList.add('show'),
  closeRoom: () => $('#race-room').classList.remove('show'),
  nextRound: () => { if (!openRound(state.round + 1)) ACTIONS.map(); },
  final: () => go('scr-win', renderWin),
  restart: () => {
    if (Race.enabled && !confirm('Chơi lại từ đầu? Điểm của mọi người trong phòng sẽ về 0.')) return;
    resetGame(); setSunCounters(0); Race.host('reset'); ACTIONS.map();
  },
  sound: () => $('#btn-sound').classList.toggle('muted', Sound.toggle()),
  fullscreen: () => {
    try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) { /* trình duyệt không hỗ trợ */ }
  }
};

function nudge(el) {
  Sound.sfx('chomp', 0.5);
  el.animate([{ translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 250 });
}

document.addEventListener('click', e => {
  const kick = e.target.closest('[data-kick]');
  if (kick) return Board.kick(kick.dataset.kick);
  const flower = e.target.closest('[data-pickfor]');
  if (flower) return Race.pickFor(+flower.dataset.pickfor);
  const who = e.target.closest('[data-who]');
  if (who) return Results.pickWho(who.dataset.who);
  const ans = e.target.closest('[data-ans]');
  if (ans) return Question.choose(+ans.dataset.ans);
  const island = e.target.closest('[data-round]');
  if (island) return openRound(+island.dataset.round) || nudge(island);
  const plant = e.target.closest('[data-level]');
  if (plant) return laneUnlocked(+plant.dataset.level) ? openLevel(+plant.dataset.level) : nudge(plant);
  const act = e.target.closest('[data-act]');
  if (act && !act.disabled && ACTIONS[act.dataset.act]) ACTIONS[act.dataset.act]();
});

document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ($('#howto').classList.contains('show')) { if (k === 'enter' || k === 'escape') ACTIONS.closehow(); return; }
  if ($('#race-board').classList.contains('show')) { if (k === 'escape' || k === 'enter') Board.close(); return; }
  if (onScreen('scr-cover') && (k === 'enter' || k === ' ')) return ACTIONS.enter();
  if (onScreen('scr-intro') && k === 'enter') return ACTIONS.start();
  if (!onScreen('scr-question')) return;
  if (Race.onKey(e)) return;
  if ($('#ov-good').classList.contains('show') || $('#ov-bad').classList.contains('show')) { if (k === 'enter') ACTIONS.next(); return; }
  const idx = LETTERS.indexOf(e.key.toUpperCase());
  if (idx >= 0) Question.choose(idx);
});

try {
  if (localStorage.getItem('race-mini-hidden')) { document.body.classList.add('mini-hidden'); $('#btn-mini').textContent = 'Hiện mã QR nhỏ ở góc'; }
} catch { /* trình duyệt chặn lưu trữ */ }

addEventListener('resize', fit);
fit();
