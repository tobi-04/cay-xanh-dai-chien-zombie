/* Kiểm thử luật chơi qua HTTP thật: chạy máy chủ, giả lập điện thoại vào phòng, đua đáp án, MC chấm.
   Chạy (trong thư mục cay-xanh-dai-chien-zombie): node --test server/tests/*.test.mjs */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { evaluate } from '../lib/math-problem.mjs';
import { isHostAddress } from '../lib/host-access.mjs';
import { makeFlowers } from '../lib/flower-points.mjs';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}`;
let server;
const streams = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Mở luồng /events và luôn giữ bản trạng thái mới nhất (giống điện thoại thật) */
function listen(pid = '') {
  const s = { last: null };
  const req = request(`${BASE}/events?pid=${pid}`, res => {
    let buf = '';
    res.on('data', c => {
      buf += c;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        if (chunk.startsWith('data: ')) s.last = JSON.parse(chunk.slice(6));
      }
    });
  });
  req.end();
  s.close = () => req.destroy();
  streams.push(s);
  return s;
}
/* Giống điện thoại/màn MC thật: tự gắn mã bí mật của người chơi và header X-MC cho lệnh MC */
const tokens = new Map();
const post = async (path, body, base = BASE) => {
  const data = { ...body };
  if (data.pid && tokens.has(data.pid) && !('token' in data)) data.token = tokens.get(data.pid);
  const headers = path.startsWith('/api/host/') ? { 'X-MC': '1' } : {};
  const r = await fetch(base + path, { method: 'POST', headers, body: JSON.stringify(data) });
  const out = { status: r.status, body: await r.json() };
  if (path === '/api/join' && out.body.pid) tokens.set(out.body.pid, out.body.token);
  return out;
};
async function until(fn, ms = 8000) {
  const t = Date.now();
  while (!fn()) { if (Date.now() - t > ms) throw new Error('Hết thời gian chờ'); await sleep(50); }
}

before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(PORT), NO_OPEN: '1', HOST_KEY: '', PUBLIC_URL: '', NODE_ENV: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => server.stdout.on('data', d => { if (String(d).includes('đang chạy')) r(); }));
});
after(() => { streams.forEach(s => s.close()); server.kill(); });

test('cả lớp đua: người đúng nhanh nhất giành quyền, sai thì nhường người kế tiếp, đúng thì được chọn hoa may mắn', async () => {
  const host = listen();
  const names = ['An', 'Bình', 'Chi'];
  const ids = [];
  for (const n of names) {
    const r = await post('/api/join', { name: n });
    assert.equal(r.status, 200);
    ids.push(r.body.pid);
    listen(r.body.pid);
  }
  const [an, binh, chi] = ids;
  await until(() => host.last && host.last.players.filter(p => p.online).length === 3);

  assert.equal((await post('/api/host/start', {})).status, 200);
  await until(() => host.last.phase === 'countdown');
  assert.equal(host.last.problem, null, 'đếm ngược chưa được lộ đề');
  const early = await post('/api/answer', { pid: an, roundNo: 1, choice: 0 });
  assert.ok(early.body.error, 'không được bấm trước khi hết đếm ngược');

  await until(() => host.last.phase === 'live');
  assert.equal(host.last.answer, null, 'đang đua không được lộ đáp án');
  assert.equal(host.last.problem.choices.length, 4);

  // Tính đáp án đúng từ chính đề bài (đúng thứ tự ưu tiên phép tính)
  const [x, op1, y, op2, z] = host.last.problem.text.split(' ');
  const value = evaluate(+x, op1, +y, op2, +z);
  const right = host.last.problem.choices.indexOf(value);
  assert.ok(right >= 0, 'đáp án đúng phải nằm trong 4 lựa chọn');
  const wrong = (right + 1) % 4;

  assert.equal((await post('/api/answer', { pid: binh, roundNo: 1, choice: wrong })).body.ok, false);
  const dup = await post('/api/answer', { pid: binh, roundNo: 1, choice: right });
  assert.ok(dup.body.error, 'mỗi lượt chỉ được chọn một lần');
  await sleep(30);
  assert.equal((await post('/api/answer', { pid: an, roundNo: 1, choice: right })).body.ok, true);
  await sleep(30);
  assert.equal((await post('/api/answer', { pid: chi, roundNo: 1, choice: right })).body.ok, true);

  await until(() => host.last.phase === 'result');
  const order = host.last.ranking.map(r => r.id).filter(id => id === an || id === chi);
  assert.deepEqual(order, [an, chi], 'xếp hạng theo thứ tự bấm đúng');
  assert.ok(host.last.ranking.every((r, i, a) => i === 0 || a[i - 1].ms <= r.ms), 'thời gian tăng dần');
  assert.equal(host.last.answer, right, 'hết lượt mới lộ đáp án');

  assert.equal(host.last.holder, an, 'An đúng sớm nhất nên giành quyền');
  await post('/api/host/judge', { correct: false });
  await until(() => host.last.notice && host.last.notice.id === an);
  const anNow = host.last.players.find(p => p.id === an);
  assert.equal(anNow.score, -10, 'trả lời sai câu hỏi chính bị trừ 10 điểm');
  assert.equal(anNow.stats.wrong, 1);
  assert.equal(anNow.stats.wins, 1, 'An thắng lượt đua');
  assert.equal(host.last.notice.amount, -10);
  await until(() => host.last.holder === chi);
  await post('/api/host/judge', { correct: true });
  await until(() => host.last.phase === 'pick');
  const pick = host.last.pick;
  assert.equal(pick.id, chi, 'người trả lời đúng được chọn hoa');
  assert.equal(pick.count, 5);
  assert.equal(pick.values, null, 'điểm của các bông hoa giấu kín trước khi chốt');
  assert.equal(host.last.players.find(p => p.id === chi).score, 0, 'chưa chọn hoa thì chưa có điểm');

  assert.ok((await post('/api/pick/choose', { pid: an, i: 0 })).body.error, 'người khác không được chọn hoa');
  assert.ok((await post('/api/pick/aim', { pid: chi, i: 7 })).body.error, 'bông hoa ngoài 0–4 bị từ chối');
  await post('/api/pick/aim', { pid: chi, i: 3 });
  await until(() => host.last.pick.aim === 3); // màn MC thấy ngay bông đang được nhắm
  assert.equal(host.last.pick.values, null);
  const chosen = await post('/api/pick/choose', { pid: chi, i: 1 });
  assert.equal(typeof chosen.body.value, 'number');
  await until(() => host.last.pick.chosen === 1);
  assert.equal(host.last.pick.values.length, 5, 'chốt xong thì lộ điểm cả 5 bông');
  assert.equal(host.last.pick.values[1], chosen.body.value);
  const chiScore = chosen.body.value;
  assert.equal(host.last.players.find(p => p.id === chi).score, chiScore, 'cộng đúng điểm bông đã chọn (có thể âm)');
  assert.ok((await post('/api/pick/choose', { pid: chi, i: 2 })).body.error, 'chỉ được chọn 1 bông');
  assert.equal(host.last.players.find(p => p.id === an).score, -10);
  const chiNow = host.last.players.find(p => p.id === chi);
  assert.equal(chiNow.stats.correct, 1);
  assert.deepEqual(chiNow.stats.flowers, [chosen.body.value]);

  // Lượt mới: điểm giữ nguyên, câu trả lời của lượt cũ không còn hiệu lực
  await post('/api/host/start', {});
  await until(() => host.last.phase === 'live' && host.last.roundNo === 2);
  const stale = await post('/api/answer', { pid: an, roundNo: 1, choice: right });
  assert.ok(stale.body.error, 'không nộp được đáp án cho lượt cũ');
  await post('/api/host/finish', {});
  await until(() => host.last.phase === 'result');
  assert.equal(host.last.pick, null, 'lượt mới xóa lượt chọn hoa cũ');
  assert.equal(host.last.players.find(p => p.id === chi).score, chiScore, 'điểm giữ nguyên qua lượt mới');
});

test('hoa may mắn: 5 bông, luôn có điểm âm và một bông điểm cao, điểm là bội của 10', () => {
  for (let n = 0; n < 2000; n++) {
    const v = makeFlowers();
    assert.equal(v.length, 5);
    assert.ok(v.some(x => x < 0), 'có ít nhất 1 bông điểm âm');
    assert.ok(v.some(x => x >= 70), 'có ít nhất 1 bông điểm cao');
    assert.ok(v.every(x => x % 10 === 0 && x >= -50 && x <= 100 && x !== 0));
  }
});

test('kết thúc game: mọi màn hình chuyển sang kết quả chung; chơi lại thì xóa điểm và thống kê', async () => {
  const host = listen();
  const p = (await post('/api/join', { name: 'Kết thúc' })).body.pid;
  await post('/api/host/final', {});
  await until(() => host.last && host.last.phase === 'final');
  await post('/api/host/reset', {});
  await until(() => host.last.phase === 'lobby');
  const me = host.last.players.find(q => q.id === p);
  assert.equal(me.score, 0);
  assert.deepEqual(me.stats, { wins: 0, correct: 0, wrong: 0, flowers: [] });
});

test('mời ra khỏi phòng: người bị mời biến mất khỏi bảng, vào lại được như người chơi mới', async () => {
  const host = listen();
  const p = (await post('/api/join', { name: 'Phá rối' })).body.pid;
  await until(() => host.last && host.last.players.some(q => q.id === p));
  await post('/api/host/kick', { id: p });
  await until(() => !host.last.players.some(q => q.id === p));
  assert.ok((await post('/api/answer', { pid: p, roundNo: 1, choice: 0 })).body.error, 'mã cũ không còn dùng được');
  const again = await post('/api/join', { pid: p, name: 'Vào lại' }); // điện thoại cũ gửi lại pid + token cũ
  assert.equal(again.status, 200);
  assert.notEqual(again.body.pid, p, 'được cấp người chơi mới, điểm cũ không quay lại');
  await until(() => host.last.players.some(q => q.id === again.body.pid && q.name === 'Vào lại' && q.score === 0));
});

test('MC chọn hoa giúp khi điện thoại bạn đó gặp sự cố; idle xóa lượt chọn hoa', async () => {
  const host = listen();
  const p = (await post('/api/join', { name: 'Hoa' })).body.pid;
  listen(p);
  await post('/api/host/start', {});
  await until(() => host.last && host.last.phase === 'live');
  const [x, o1, y, o2, z] = host.last.problem.text.split(' ');
  await post('/api/answer', { pid: p, roundNo: host.last.roundNo, choice: host.last.problem.choices.indexOf(evaluate(+x, o1, +y, o2, +z)) });
  await post('/api/host/finish', {});
  await until(() => host.last.phase === 'result' && host.last.holder === p);
  await post('/api/host/judge', { correct: true });
  await until(() => host.last.phase === 'pick');
  await post('/api/host/pickFor', { i: 4 });
  await until(() => host.last.pick && host.last.pick.chosen === 4);
  assert.equal(host.last.players.find(q => q.id === p).score, host.last.pick.values[4]);
  await post('/api/host/idle', {});
  await until(() => host.last.phase === 'lobby' && host.last.pick === null);
});

test('laptop: trang gốc mở game zombie làm màn MC; game tải được hình, âm thanh (có Range); điện thoại vào /play', async () => {
  const root = await fetch(BASE + '/', { redirect: 'manual' });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get('location'), '/index.html');
  const game = await fetch(BASE + '/index.html');
  assert.equal(game.status, 200);
  assert.match(await game.text(), /phone-race\.js/);
  assert.equal((await fetch(BASE + '/js/phone-race.js')).status, 200);
  assert.equal((await fetch(BASE + '/assets/img/peashooter.gif')).headers.get('content-type'), 'image/gif');
  const part = await fetch(BASE + '/assets/sound/pea-shoot.m4a', { headers: { Range: 'bytes=0-99' } });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 100);
  assert.equal((await fetch(BASE + '/play')).status, 200);
  assert.equal((await fetch(BASE + '/play.js')).status, 200);
  for (const bad of ['/server/server.mjs', '/server.mjs', '/tools/build-single-file.mjs', '/js/../server/server.mjs', '/assets/img/%2e%2e%2f%2e%2e%2fserver%2fserver.mjs'])
    assert.equal((await fetch(BASE + bad)).status, 404, bad);
  const lan = Object.values(networkInterfaces()).flat().find(n => n && n.family === 'IPv4' && !n.internal);
  if (lan) assert.equal((await fetch(`http://${lan.address}:${PORT}/index.html`)).status, 200, 'laptop gõ địa chỉ wifi của mình vẫn là MC');
});

test('MC chuyển câu: lệnh idle đưa điện thoại về màn chờ', async () => {
  const host = listen();
  await post('/api/host/start', {});
  await until(() => host.last && host.last.phase === 'countdown');
  await post('/api/host/idle', {});
  await until(() => host.last.phase === 'lobby' && host.last.holder === null);
});

test('điện thoại (địa chỉ khác laptop) không phải MC', () => {
  const own = ['192.168.0.102', 'fe80::1'];
  assert.equal(isHostAddress('192.168.0.57', own), false, 'điện thoại cùng wifi');
  assert.equal(isHostAddress('::ffff:192.168.0.57', own), false);
  assert.equal(isHostAddress('', own), false);
  assert.equal(isHostAddress(undefined, own), false);
  assert.equal(isHostAddress('192.168.0.102', own), true, 'chính laptop');
  assert.equal(isHostAddress('::ffff:192.168.0.102', own), true);
  assert.equal(isHostAddress('127.0.0.1', own), true);
  assert.equal(isHostAddress('::1', own), true);
});

test('tên trống bị từ chối, tên dài bị cắt, đường dẫn lạ không đọc được file', async () => {
  assert.equal((await post('/api/join', { name: '   ' })).status, 400);
  const long = await post('/api/join', { name: 'x'.repeat(100) });
  assert.equal(long.status, 200);
  const host = listen();
  await until(() => host.last);
  assert.equal(host.last.players.find(p => p.id === long.body.pid).name.length, 24);
  assert.equal((await fetch(BASE + '/../server.mjs')).status, 404);
  assert.equal((await fetch(BASE + '/%2e%2e/server.mjs')).status, 404);
});

test('không giả danh được người khác: biết mỗi mã người chơi (pid) thì không trả lời, không chọn hoa, không đổi tên được', async () => {
  const host = listen();
  const victim = (await post('/api/join', { name: 'Nạn nhân' })).body;
  assert.ok(victim.token && victim.token.length >= 20, 'vào phòng được cấp mã bí mật');
  assert.ok(!JSON.stringify(host.last || {}).includes(victim.token), 'mã bí mật không bao giờ phát cho người khác');
  for (const token of [undefined, '', 'sai', victim.token + 'x']) {
    assert.equal((await post('/api/answer', { pid: victim.pid, token, roundNo: 1, choice: 0 })).status, 403, String(token));
    assert.equal((await post('/api/pick/choose', { pid: victim.pid, token, i: 0 })).status, 403, String(token));
  }
  const fake = await post('/api/join', { pid: victim.pid, token: 'sai', name: 'Kẻ mạo danh' });
  assert.equal(fake.status, 200);
  assert.notEqual(fake.body.pid, victim.pid, 'mã sai → thành người chơi mới, không chiếm chỗ người cũ');
  await until(() => host.last && host.last.players.some(q => q.id === fake.body.pid));
  assert.equal(host.last.players.find(q => q.id === victim.pid).name, 'Nạn nhân');
  const back = await post('/api/join', { pid: victim.pid, token: victim.token, name: 'Nạn nhân' });
  assert.equal(back.body.pid, victim.pid, 'đúng mã (tải lại trang) → vẫn là người cũ');
});

test('lệnh MC thiếu header X-MC bị chặn (chống trang web khác gửi lệnh thay MC)', async () => {
  const r = await fetch(BASE + '/api/host/reset', { method: 'POST', body: '{}' });
  assert.equal(r.status, 403);
});

test('gửi dữ liệu quá lớn: trả 413 ngay, không treo', async () => {
  const r = await fetch(BASE + '/api/join', { method: 'POST', body: JSON.stringify({ name: 'x'.repeat(5000) }) });
  assert.equal(r.status, 413);
});
