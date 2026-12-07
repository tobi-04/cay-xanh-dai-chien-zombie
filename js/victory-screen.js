/* Màn chiến thắng: trận đánh cuối, đếm điểm, gắn sao từng màn, pháo giấy */
const RANKS = [[MAX_SCORE, '🏆 Đại Kiện Tướng Vườn Cây!'], [MAX_SCORE * .75, '🌻 Chiến Binh Hướng Dương'], [MAX_SCORE * .5, '🌱 Lính Bắn Đậu Tập Sự'], [0, '🧟 Zombie suýt thắng… ôn bài thêm nhé!']];

function renderWin() {
  const t = total();
  $('#win-score').textContent = 0;
  $('#win-rank').textContent = RANKS.find(([min]) => t >= min)[1];
  $('#win-rank').classList.remove('show');
  // có máy chủ: xếp hạng theo điểm hoa may mắn của từng bạn; không có: theo số câu trả lời đúng
  const byPoints = Race.enabled && Race.S && Race.S.players.length;
  const medals = ['🥇', '🥈', '🥉'], top = byPoints
    ? [...Race.S.players].filter(p => p.score > 0).sort((x, y) => y.score - x.score).slice(0, 3).map(p => [p.name, p.score])
    : Results.tally().slice(0, 3);
  $('#win-heroes').classList.remove('show');
  $('#win-heroes').innerHTML = top.length
    ? `<div class="heroes-title">VINH DANH</div>` + top.map(([name, n], i) =>
      `<div class="hero" style="--i:${i}"><span class="medal">${medals[i]}</span><b>${escapeHtml(name)}</b><small>${byPoints ? `${n} điểm` : `${n} câu đúng`}</small></div>`).join('')
    : '<div class="heroes-title">Cả lớp cùng chiến thắng! 🎉</div>';
  $('#win-chips').innerHTML = ROUNDS.map((r, i) =>
    `<div class="lv-chip"><b>${r.name}</b><span class="lv-stars">${state.answers[i].map(a => a && a.ok ? '🟢' : '🔴').join('')}</span><small>${roundCorrect(i)}/${Q_PER_ROUND} · ${roundCorrect(i) * POINTS} ☀</small></div>`).join('');
  // lật hình ở thẻ img bên trong, để hiệu ứng nhảy/giật của khung ngoài không làm mất chiều lật
  const plant = (src, x, w, i, flip = false) =>
    `<div class="win-plant" style="left:${x}px;--i:${i}"><img src="${img(src)}" style="width:${w}px;${flip ? 'transform:scaleX(-1)' : ''}" alt=""></div>`;
  $('#win-scene').innerHTML =
    plant('peashooter.gif', 10, 170, 0) + plant('twin-sunflower.gif', 165, 185, 1) + plant('sunshroom-yay.gif', 330, 165, 2) +
    plant('char-pot-peas.png', 815, 195, 3, true) + plant('ghost-yay.gif', 985, 160, 4) +
    plant('peashooter.gif', 1105, 170, 5, true) +
    `<div class="win-zombie" id="wz-0" style="left:510px"><img src="${img('zombie-walk.gif')}" alt=""></div>
     <div class="win-zombie" id="wz-1" style="left:680px"><img src="${img('zombie-walk.gif')}" style="scale:-1 1" alt=""></div>`;
}

/* Hai cây đậu hai bên bắn hạ hai zombie ở giữa, rồi mới tổng kết điểm */
async function celebrateWin() {
  const tok = state.token, scr = $('#scr-win');
  const shooters = [...document.querySelectorAll('.win-plant')];
  const pairs = [[shooters[0], $('#wz-0')], [shooters[5], $('#wz-1')]];
  await wait(1500);
  for (let k = 0; k < 4; k++) {
    if (tok !== state.token) return;
    pairs.forEach(([p, z], side) => {
      FX.recoil(p);
      const from = stagePos(p, side ? .08 : .92, .3);
      FX.shoot(scr, from, stagePos(z, .5, .4), 1.7).then(() => { Sound.sfx('hit', .6); FX.hit(z, side ? -1 : 1); });
    });
    Sound.sfx('pew');
    await wait(260);
  }
  await wait(450);
  if (tok !== state.token) return;
  pairs.forEach(([, z], side) => {
    const c = stagePos(z, .5, .5);
    FX.flash(scr, c.x, c.y, 220);
    FX.die(z.querySelector('img'), 1).then(() => FX.dust(scr, c.x, 690));
  });
  await wait(700);
  if (tok !== state.token) return;
  await revealScore(tok);
}

async function revealScore(tok) {
  const t = total();
  Sound.sfx('sun');
  countUp([$('#win-score')], 0, t, 1300);
  FX.bump($('.win-score'));
  await wait(1400);
  if (tok !== state.token) return;
  const chips = [...document.querySelectorAll('.lv-chip')];
  for (const c of chips) {
    c.classList.add('lit');
    const p = stagePos(c, .5, .4);
    FX.stars($('#scr-win'), p.x, p.y, 8, 70);
    Sound.sfx('hit', .5);
    await wait(220);
    if (tok !== state.token) return;
  }
  $('#win-rank').classList.add('show');
  $('#win-heroes').classList.add('show');
  Sound.sfx('win');
  FX.stars($('#scr-win'), 640, 330, 26, 380);
  $('#win-scene').classList.add('party');
  confetti();
}

function confetti() {
  const box = $('#confetti'), colors = ['#ffd23d', '#ff4f6d', '#4fd1ff', '#8ef04f', '#ff9a3d', '#b47bff', '#ffffff'];
  box.innerHTML = '';
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('div');
    c.className = 'cf' + (i % 3 === 0 ? ' round' : '');
    c.style.left = Math.random() * 1280 + 'px';
    c.style.background = colors[i % colors.length];
    box.appendChild(c);
    const dx = Math.random() * 200 - 100, spin = Math.random() * 720;
    c.animate([
      { transform: 'translate(0,0) rotateZ(0) rotateX(0)' },
      { transform: `translate(${dx * .6}px,380px) rotateZ(${spin / 2}deg) rotateX(540deg)` },
      { transform: `translate(${dx}px,780px) rotateZ(${spin}deg) rotateX(1080deg)` }
    ], { duration: 3200 + Math.random() * 2600, delay: Math.random() * 2500, iterations: Infinity, easing: 'linear' });
  }
}
