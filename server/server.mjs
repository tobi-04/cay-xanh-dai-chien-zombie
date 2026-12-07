/* Máy chủ cho chế độ "đua giành quyền bằng điện thoại" của game Cây Xanh Đại Chiến Zombie.
   node server/server.mjs  → laptop mở game (màn MC) ở http://localhost:8080, điện thoại cùng wifi quét QR vào /play.
   Chỉ laptop chạy game được điều khiển; điện thoại chỉ được vào phòng và chọn đáp án.
   Không cần cài thêm gói nào. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { makeProblem } from './lib/math-problem.mjs';
import { createHostAuth, newKey, newToken, sameSecret } from './lib/host-auth.mjs';
import { makeFlowers, FLOWER_COUNT } from './lib/flower-points.mjs';
import { clientIp } from './lib/client-ip.mjs';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PORT) || 8080;
/* Chạy công khai (VPS/Docker) khi có PUBLIC_URL hoặc HOST_KEY: chỉ ai có mã MC mới điều khiển được.
   Không cấu hình gì (chạy trên laptop trong lớp): laptop chạy game vẫn tự là MC như trước. */
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const PUBLIC_MODE = Boolean(PUBLIC_URL || process.env.HOST_KEY || process.env.NODE_ENV === 'production');
/* Đặt sau reverse proxy (tên miền + HTTPS): TRUST_PROXY=1 để giới hạn vào phòng theo IP thật của từng học sinh */
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const auth = createHostAuth({ key: process.env.HOST_KEY || newKey(), trustLocal: !PUBLIC_MODE });
const HERE = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(HERE, 'public');   // màn điện thoại
const GAME = join(HERE, '..');         // game zombie = màn MC
const COUNTDOWN_MS = 3000, AFTER_FIRST_MS = 2000, TIME_LIMIT_MS = 30000, MAX_PLAYERS = 300;
const MAX_STREAMS = 1000;                       // số kết nối realtime tối đa cùng lúc
const JOIN_LIMIT = 60, JOIN_WINDOW_MS = 60000;  // mỗi địa chỉ IP vào phòng tối đa 60 lần/phút (cả lớp có thể chung 1 IP wifi)
const MAX_BODY = 2000;

const WRONG_PENALTY = 10; // người giữ quyền trả lời sai câu hỏi chính bị trừ 10 điểm
const game = { players: new Map(), round: null, roundNo: 0, holder: null, pick: null, final: false, kicked: new Set(), notice: null };
let noticeSeq = 0;
const newStats = () => ({ wins: 0, correct: 0, wrong: 0, flowers: [] });
const clients = new Set(); // các kết nối SSE đang mở
let timers = [];

/* ---------- trạng thái gửi cho mọi người ---------- */
function snapshot() {
  const r = game.round;
  const ranked = r ? r.responses.filter(x => x.ok).sort((a, b) => a.ms - b.ms) : [];
  return {
    roundNo: game.roundNo,
    phase: game.final ? 'final' : game.pick ? 'pick' : (r ? r.phase : 'lobby'),
    notice: game.notice, // thông báo ngắn cho một người (vd: bị trừ điểm)
    pick: pickView(),
    startAt: r ? r.startAt : null,
    now: Date.now(),
    problem: r && r.phase !== 'countdown' ? { text: r.problem.text, choices: r.problem.choices } : null,
    answer: r && r.phase === 'result' ? r.problem.answer : null, // chỉ lộ đáp án khi đã chốt
    answered: r ? r.responses.length : 0,
    responses: r && r.phase === 'result' ? r.responses.map(x => ({ id: x.pid, ok: x.ok, ms: x.ms, choice: x.choice })) : [],
    ranking: r && r.phase === 'result' ? ranked.map(x => ({ id: x.pid, name: game.players.get(x.pid)?.name, ms: x.ms })) : [],
    holder: game.holder,
    passed: r && r.passed ? [...r.passed] : [], // ai đã giữ quyền nhưng trả lời sai câu hỏi chính
    players: [...game.players.values()].map(p => ({ id: p.id, name: p.name, score: p.score, online: p.online > 0, stats: p.stats }))
  };
}

function broadcast() {
  const data = `data: ${JSON.stringify(snapshot())}\n\n`;
  for (const res of clients) res.write(data);
}

/* ---------- vòng chơi ---------- */
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

/* ---------- chọn hoa may mắn sau khi trả lời đúng ---------- */
function pickView() {
  const k = game.pick;
  if (!k) return null;
  return { id: k.pid, name: game.players.get(k.pid)?.name || '', count: FLOWER_COUNT, aim: k.aim, chosen: k.chosen,
    values: k.chosen === null ? null : k.values }; // điểm chỉ lộ ra sau khi đã chốt — điện thoại không dò trước được
}

function startPick(pid) {
  game.pick = { pid, values: makeFlowers(), aim: null, chosen: null };
}

/* Người chơi chứng minh mình là chính mình bằng mã bí mật chỉ máy chủ và điện thoại của họ biết */
const owns = (pid, token) => { const p = game.players.get(pid); return Boolean(p && sameSecret(token, p.token)); };

function pickAction(pid, i, final) {
  const k = game.pick;
  if (!k) return { error: 'Chưa đến lượt chọn hoa' };
  if (k.pid !== pid) return { error: 'Chỉ người trả lời đúng mới được chọn hoa' };
  if (k.chosen !== null) return { error: 'Bạn đã chọn hoa rồi' };
  if (!Number.isInteger(i) || i < 0 || i >= FLOWER_COUNT) return { error: 'Bông hoa không hợp lệ' };
  k.aim = i;
  if (final) {
    k.chosen = i;
    const p = game.players.get(pid);
    if (p) { p.score += k.values[i]; p.stats.flowers.push(k.values[i]); }
  }
  broadcast();
  return final ? { value: k.values[i] } : { aim: i };
}

function startRound() {
  clearTimers();
  game.roundNo++;
  game.holder = null;
  game.pick = null;
  const startAt = Date.now() + COUNTDOWN_MS;
  game.round = { phase: 'countdown', startAt, problem: makeProblem(), responses: [], firstAt: null };
  timers.push(setTimeout(() => { game.round.phase = 'live'; broadcast(); }, COUNTDOWN_MS));
  timers.push(setTimeout(finishRound, COUNTDOWN_MS + TIME_LIMIT_MS));
  broadcast();
}

function finishRound() {
  const r = game.round;
  if (!r || r.phase === 'result') return;
  clearTimers();
  r.phase = 'result';
  const first = r.responses.filter(x => x.ok).sort((a, b) => a.ms - b.ms)[0];
  game.holder = first ? first.pid : null;
  if (first && game.players.has(first.pid)) game.players.get(first.pid).stats.wins++; // thắng lượt đua
  broadcast();
}

function answer(pid, roundNo, choice) {
  const r = game.round;
  if (!r || r.phase !== 'live' || roundNo !== game.roundNo) return { error: 'Chưa đến lúc hoặc lượt đã kết thúc' };
  if (!game.players.has(pid)) return { error: 'Bạn chưa vào phòng' };
  if (r.responses.some(x => x.pid === pid)) return { error: 'Mỗi lượt chỉ chọn một lần' };
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return { error: 'Đáp án không hợp lệ' };
  const ok = choice === r.problem.answer, ms = Date.now() - r.startAt; // thời gian tính theo đồng hồ máy chủ
  r.responses.push({ pid, choice, ok, ms });
  if (ok && !r.firstAt) { r.firstAt = Date.now(); timers.push(setTimeout(finishRound, AFTER_FIRST_MS)); }
  // mọi người đang online đều đã chọn → chốt sớm (không tính người đã rớt mạng)
  const online = [...game.players.values()].filter(p => p.online > 0);
  const allIn = online.length > 0 && online.every(p => r.responses.some(x => x.pid === p.id));
  if (allIn) finishRound(); else broadcast();
  return { ok, ms };
}

/* MC chấm câu hỏi chính: đúng → +1 điểm; sai → nhường quyền cho người nhanh kế tiếp */
function judge(correct) {
  const r = game.round;
  if (!r || r.phase !== 'result' || !game.holder) return;
  const holder = game.players.get(game.holder);
  if (correct) { // trả lời đúng → được chọn 1 trong 5 bông hoa
    if (holder) holder.stats.correct++;
    startPick(game.holder); game.holder = null; r.judged = true;
  }
  else { // trả lời sai → trừ điểm rồi nhường quyền cho người đúng nhanh kế tiếp
    if (holder) { holder.score -= WRONG_PENALTY; holder.stats.wrong++; game.notice = { seq: ++noticeSeq, id: holder.id, amount: -WRONG_PENALTY }; }
    const ranked = r.responses.filter(x => x.ok).sort((a, b) => a.ms - b.ms).map(x => x.pid);
    r.passed = (r.passed || new Set()).add(game.holder);
    game.holder = ranked.find(id => !r.passed.has(id)) || null;
  }
  broadcast();
}

/* ---------- HTTP ---------- */
const isLocal = req => auth.isHost(req);
const SAFE_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { ...SAFE_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
/* Đọc JSON nhỏ; quá MAX_BODY byte → lỗi 413 (không treo request) */
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '', tooBig = false;
    req.on('data', c => { if (tooBig) return; raw += c; if (raw.length > MAX_BODY) { tooBig = true; raw = ''; } });
    req.on('end', () => {
      if (tooBig) return reject(Object.assign(new Error('Dữ liệu quá lớn'), { status: 413 }));
      try { const v = JSON.parse(raw || '{}'); resolve(v && typeof v === 'object' ? v : {}); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}
/* Giới hạn số lần vào phòng theo IP, chặn kẻ phá spam tạo người chơi ảo */
const joinHits = new Map();
function joinAllowed(req) {
  const ip = clientIp(req, TRUST_PROXY), t = Date.now();
  const hits = (joinHits.get(ip) || []).filter(x => t - x < JOIN_WINDOW_MS);
  if (hits.length >= JOIN_LIMIT) { joinHits.set(ip, hits); return false; }
  hits.push(t); joinHits.set(ip, hits);
  if (joinHits.size > 5000) joinHits.clear(); // chống phình bộ nhớ
  return true;
}
/* Địa chỉ cho điện thoại vào phòng (dùng để tạo mã QR) */
function joinUrls(req) {
  if (PUBLIC_URL) return [`${PUBLIC_URL}/play`];
  const host = String(req.headers.host || '');
  if (host && !/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host)) return [`${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${host}/play`];
  return lanUrls();
}
function lanUrls() {
  return Object.values(networkInterfaces()).flat()
    .filter(n => n && n.family === 'IPv4' && !n.internal).map(n => `http://${n.address}:${PORT}/play`);
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jfif': 'image/jpeg', '.m4a': 'audio/mp4' };
const GAME_FILE = /^(css|js|assets\/img|assets\/sound)\/[a-z0-9-]+\.(css|js|png|gif|jpg|jfif|m4a)$/;

/* Gửi file, hỗ trợ Range để trình duyệt (nhất là Safari) phát được âm thanh */
async function sendFile(req, res, fullPath) {
  const data = await readFile(fullPath);
  const type = TYPES[extname(fullPath)] || 'application/octet-stream';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (start > end || start >= data.length) { res.writeHead(416, { 'Content-Range': `bytes */${data.length}` }); return res.end(); }
    res.writeHead(206, { ...SAFE_HEADERS, 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    return res.end(data.subarray(start, end + 1));
  }
  res.writeHead(200, { ...SAFE_HEADERS, 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': data.length, 'Cache-Control': 'no-cache' });
  res.end(data);
}

const HOST_ACTIONS = {
  start: () => { game.final = false; startRound(); },
  finish: () => finishRound(),
  judge: body => judge(!!body.correct),
  kick: body => { if (game.players.delete(body.id)) game.kicked.add(body.id); if (game.holder === body.id) game.holder = null; broadcast(); },
  final: () => { clearTimers(); game.round = null; game.holder = null; game.pick = null; game.final = true; broadcast(); }, // hết game: mọi màn hình hiện kết quả chung
  idle: () => { clearTimers(); game.round = null; game.holder = null; game.pick = null; broadcast(); }, // xong câu hỏi: điện thoại về màn chờ
  reset: () => { clearTimers(); game.players.forEach(p => { p.score = 0; p.stats = newStats(); }); game.round = null; game.holder = null; game.pick = null; game.final = false; game.notice = null; game.roundNo = 0; broadcast(); },
  pickFor: body => game.pick && pickAction(game.pick.pid, body.i, true) // MC chọn giúp khi điện thoại của bạn đó gặp sự cố
};

/* Lỗi không lường trước chỉ ghi log, không làm sập cả trò chơi giữa buổi */
process.on('unhandledRejection', e => console.error('Lỗi không xử lý:', e));

createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, 'Yêu cầu không hợp lệ', 'text/plain; charset=utf-8'); }
  const path = url.pathname;
  try {
    if (path === '/events') {
      if (clients.size >= MAX_STREAMS) return send(res, 503, 'Phòng quá tải, thử lại sau', 'text/plain; charset=utf-8');
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); // nginx: không gom dữ liệu realtime
      const p = game.players.get(url.searchParams.get('pid'));
      if (p) p.online++;
      clients.add(res);
      res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
      if (p) broadcast();
      const ping = setInterval(() => res.write(': ping\n\n'), 20000);
      req.on('close', () => { clearInterval(ping); clients.delete(res); if (p) { p.online--; broadcast(); } });
      return;
    }
    if (path === '/api/join' && req.method === 'POST') {
      const body = await readJson(req);
      const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!name) return send(res, 400, { error: 'Hãy nhập tên' });
      if (game.kicked.has(body.pid)) return send(res, 403, { error: 'Bạn đã được MC mời ra khỏi phòng.' });
      // vào lại (tải lại trang) chỉ khi có đúng mã bí mật; biết mỗi pid của người khác thì chỉ tạo được người chơi mới
      let p = owns(body.pid, body.token) ? game.players.get(body.pid) : null;
      if (!p) {
        if (!joinAllowed(req)) return send(res, 429, { error: 'Vào phòng quá nhiều lần, đợi một phút rồi thử lại' });
        if (game.players.size >= MAX_PLAYERS) return send(res, 400, { error: 'Phòng đã đầy' });
        p = { id: randomUUID(), token: newToken(), name, score: 0, online: 0, stats: newStats() };
        game.players.set(p.id, p);
      }
      p.name = name;
      broadcast();
      return send(res, 200, { pid: p.id, token: p.token });
    }
    if ((path === '/api/pick/aim' || path === '/api/pick/choose') && req.method === 'POST') {
      const body = await readJson(req);
      if (!owns(body.pid, body.token)) return send(res, 403, { error: 'Bạn chưa vào phòng' });
      return send(res, 200, pickAction(body.pid, body.i, path.endsWith('choose')));
    }
    if (path === '/api/answer' && req.method === 'POST') {
      const body = await readJson(req);
      if (!owns(body.pid, body.token)) return send(res, 403, { error: 'Bạn chưa vào phòng' });
      return send(res, 200, answer(body.pid, body.roundNo, body.choice));
    }
    if (path === '/api/info') return send(res, 200, { urls: joinUrls(req), port: PORT });
    if (path.startsWith('/api/host/') && req.method === 'POST') {
      // header X-MC: trang web khác không tự gắn được header này (trình duyệt chặn), nên không giả lệnh MC qua form/link được
      if (!isLocal(req) || req.headers['x-mc'] !== '1') return send(res, 403, { error: 'Chỉ MC được điều khiển' });
      const action = HOST_ACTIONS[path.slice('/api/host/'.length)];
      if (!action) return send(res, 404, { error: 'Không có lệnh này' });
      action(await readJson(req));
      return send(res, 200, { done: true });
    }
    if (path === '/') {
      const key = url.searchParams.get('key');
      if (key !== null) { // MC mở link có mã: đúng mã → ghi cookie rồi vào màn MC; sai mã → coi như người chơi
        if (!auth.checkKey(key)) { res.writeHead(302, { ...SAFE_HEADERS, Location: '/play' }); return res.end(); }
        res.writeHead(302, { ...SAFE_HEADERS, Location: '/index.html', 'Set-Cookie': auth.login(req.headers['x-forwarded-proto'] === 'https'), 'Cache-Control': 'no-store' });
        return res.end();
      }
      res.writeHead(302, { Location: isLocal(req) ? '/index.html' : '/play' }); return res.end();
    }
    if (path === '/play') return sendFile(req, res, join(PUBLIC, 'play.html'));
    if (/^\/[a-z0-9-]+\.(css|js)$/.test(path) && ['/play.css', '/play.js', '/sound.js'].includes(path)) return sendFile(req, res, join(PUBLIC, path.slice(1)));
    if (path === '/index.html' || path === '/host') {
      if (!isLocal(req)) { res.writeHead(302, { Location: '/play' }); return res.end(); } // điện thoại vào nhầm màn MC
      return sendFile(req, res, join(GAME, 'index.html'));
    }
    const rel = decodeURIComponent(path.slice(1));
    if (GAME_FILE.test(rel)) return sendFile(req, res, join(GAME, rel));
    return send(res, 404, 'Không tìm thấy', 'text/plain; charset=utf-8');
  } catch (e) {
    if (res.headersSent) return res.end();
    if (e.status) return send(res, e.status, { error: e.message });
    send(res, 404, 'Không tìm thấy', 'text/plain; charset=utf-8'); // file không có / đường dẫn hỏng
  }
}).on('error', err => {
  if (err.code !== 'EADDRINUSE') throw err;
  // Đã có một trò chơi đang chạy ở cổng này: không chạy thêm bản thứ hai, chỉ mở lại màn MC
  console.log(`\nℹ️  Trò chơi ĐÃ chạy sẵn ở cổng ${PORT} (trong một cửa sổ Terminal khác). Không cần chạy lại.`);
  console.log(`   Đang mở màn MC: http://localhost:${PORT}`);
  console.log(`   Muốn khởi động lại: vào cửa sổ đang chạy trò chơi, nhấn Ctrl+C, rồi chạy lại.\n`);
  openHostScreen(`http://localhost:${PORT}/index.html`);
}).listen(PORT, '0.0.0.0', () => {
  if (PUBLIC_MODE) {
    const base = PUBLIC_URL || `http://<địa-chỉ-máy-chủ>:${PORT}`;
    console.log(`\n🧟 Cây Xanh Đại Chiến Zombie — đang chạy công khai ở cổng ${PORT}`);
    console.log(`   Màn MC (giữ bí mật link này): ${base}/?key=${process.env.HOST_KEY ? '<HOST_KEY trong file .env>' : auth.key}`);
    console.log(`   Học sinh vào:                 ${base}/play\n`);
    if (!process.env.HOST_KEY) console.log('   ⚠️  Chưa đặt HOST_KEY nên mã MC được tạo ngẫu nhiên, sẽ đổi mỗi lần khởi động lại.\n');
    return;
  }
  console.log(`\n🧟 Cây Xanh Đại Chiến Zombie — chế độ đua điện thoại đang chạy`);
  console.log(`   Màn MC (mở trên laptop này): http://localhost:${PORT}`);
  console.log(`   Điện thoại (cùng wifi):         ${lanUrls().join('  |  ') || '(không tìm thấy mạng wifi/LAN)'}`);
  console.log(`   Nhấn Ctrl+C để tắt.\n`);
  openHostScreen(`http://localhost:${PORT}/index.html`);
});

/* Tự mở màn MC trên trình duyệt của laptop (tắt bằng NO_OPEN=1, ví dụ khi chạy kiểm thử) */
function openHostScreen(url) {
  if (process.env.NO_OPEN) return;
  const cmd = { darwin: ['open', [url]], win32: ['cmd', ['/c', 'start', '', url]] }[process.platform] || ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* không mở được thì MC tự mở */ }
}
