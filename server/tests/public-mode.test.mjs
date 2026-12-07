/* Kiểm thử chế độ chạy công khai (VPS/Docker): chỉ người có mã MC mới điều khiển được,
   kể cả khi mọi request đều đến từ 127.0.0.1 (giống khi đi qua reverse proxy hoặc tunnel).
   Chạy (trong thư mục cay-xanh-dai-chien-zombie): node --test server/tests/*.test.mjs */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHostAuth } from '../lib/host-auth.mjs';
import { connect } from 'node:net';

const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));
const PORT = 19000 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'test-key-thật-dài-123';
const PUBLIC_URL = 'https://quiz.example.vn';
let server;

before(async () => {
  server = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(PORT), HOST_KEY: KEY, PUBLIC_URL, NO_OPEN: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => server.stdout.on('data', d => { if (String(d).includes('đang chạy')) r(); }));
});
after(() => server.kill());

const hostPost = (action, cookie) => fetch(`${BASE}/api/host/${action}`, { method: 'POST', body: '{}', headers: cookie ? { cookie, 'X-MC': '1' } : { 'X-MC': '1' } });
const cookieOf = res => (res.headers.get('set-cookie') || '').split(';')[0];

test('từ 127.0.0.1 nhưng không có mã MC: không điều khiển được, không mở được màn MC', async () => {
  assert.equal((await hostPost('start')).status, 403);
  assert.equal((await hostPost('reset')).status, 403);
  const page = await fetch(BASE + '/index.html', { redirect: 'manual' });
  assert.equal(page.status, 302);
  assert.equal(page.headers.get('location'), '/play');
  const root = await fetch(BASE + '/', { redirect: 'manual' });
  assert.equal(root.headers.get('location'), '/play', 'trang gốc đưa người lạ tới màn người chơi');
});

test('sai mã MC: không được cấp cookie, chuyển sang màn người chơi', async () => {
  for (const bad of ['', 'sai', KEY + 'x', KEY.slice(0, -1), KEY.toUpperCase()]) {
    const res = await fetch(`${BASE}/?key=${encodeURIComponent(bad)}`, { redirect: 'manual' });
    assert.equal(res.status, 302, bad);
    assert.equal(res.headers.get('location'), '/play', bad);
    assert.equal(res.headers.get('set-cookie'), null, bad);
  }
  assert.equal((await hostPost('start', 'mc_session=sai')).status, 403, 'cookie sai cũng bị chặn');
  assert.equal((await hostPost('start', `mc_session=${encodeURIComponent(KEY)}`)).status, 403, 'đặt thẳng mã vào cookie cũng không được');
});

test('đúng mã MC: nhận cookie HttpOnly + SameSite=Strict, vào màn MC và điều khiển được', async () => {
  const res = await fetch(`${BASE}/?key=${encodeURIComponent(KEY)}`, { redirect: 'manual' });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/index.html');
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.doesNotMatch(setCookie, /Secure/, 'http thường thì không đặt Secure');
  assert.ok(!setCookie.includes(KEY) && !setCookie.includes(encodeURIComponent(KEY)), 'cookie là phiên ngẫu nhiên, không chứa mã MC');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer', 'link có mã không bị lộ qua Referer');
  const cookie = cookieOf(res);
  assert.equal((await fetch(BASE + '/index.html', { headers: { cookie } })).status, 200);
  const root = await fetch(BASE + '/', { headers: { cookie }, redirect: 'manual' });
  assert.equal(root.headers.get('location'), '/index.html');
  assert.equal((await hostPost('start', cookie)).status, 200);
  assert.equal((await hostPost('idle', cookie)).status, 200);
});

test('đi qua HTTPS (reverse proxy báo x-forwarded-proto): cookie có Secure', async () => {
  const res = await fetch(`${BASE}/?key=${encodeURIComponent(KEY)}`, { redirect: 'manual', headers: { 'x-forwarded-proto': 'https' } });
  assert.match(res.headers.get('set-cookie'), /Secure/);
});

test('mã QR dùng địa chỉ public, không dùng IP nội bộ', async () => {
  const info = await (await fetch(BASE + '/api/info')).json();
  assert.deepEqual(info.urls, [`${PUBLIC_URL}/play`]);
});

test('người chơi vẫn vào phòng và chơi bình thường không cần mã', async () => {
  const join = await fetch(BASE + '/api/join', { method: 'POST', body: JSON.stringify({ name: 'Khách' }) });
  assert.equal(join.status, 200);
  assert.equal((await fetch(BASE + '/play')).status, 200);
  assert.equal((await fetch(BASE + '/assets/img/sunflower.png')).status, 200);
});

test('HOST_KEY quá ngắn: máy chủ từ chối khởi động', () => {
  const r = spawnSync(process.execPath, [SERVER], { env: { ...process.env, PORT: String(PORT + 600), HOST_KEY: 'ngan', NO_OPEN: '1' }, encoding: 'utf8', timeout: 5000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ít nhất 12 ký tự/);
});

test('createHostAuth: mã rỗng / không phải chuỗi không bao giờ khớp', () => {
  const a = createHostAuth({ key: KEY, trustLocal: false });
  assert.equal(a.checkKey(''), false);
  assert.equal(a.checkKey(null), false);
  assert.equal(a.checkKey(undefined), false);
  assert.equal(a.checkKey(12345), false);
  assert.equal(a.checkKey(KEY), true);
  const fakeReq = (cookie, ip = '127.0.0.1') => ({ headers: { cookie }, socket: { remoteAddress: ip } });
  assert.equal(a.isHost(fakeReq('')), false, 'chế độ công khai không tin địa chỉ 127.0.0.1');
  assert.equal(a.isHost(fakeReq(`mc_session=${KEY}`)), false, 'mã MC không dùng làm cookie được');
  assert.equal(a.isHost(fakeReq(a.login(false).split(';')[0])), true);
  assert.equal(a.isHost(fakeReq('mc_session=%E0%A4%A')), false, 'cookie hỏng không làm sập máy chủ');
  const local = createHostAuth({ key: KEY, trustLocal: true });
  assert.equal(local.isHost(fakeReq('')), true, 'chạy trên laptop: chính laptop vẫn là MC');
  assert.equal(local.isHost(fakeReq('', '10.9.8.7')), false);
});

/* Gửi một request thô (không qua fetch, vì fetch tự chuẩn hóa đường dẫn) */
function rawRequest(line) {
  return new Promise((resolve, reject) => {
    const sock = connect(PORT, '127.0.0.1', () => sock.write(`${line}\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`));
    let out = '';
    sock.on('data', d => { out += d; });
    sock.on('end', () => resolve(out));
    sock.on('error', reject);
  });
}

test('request có đường dẫn lạ ("//", ký tự hỏng) không làm sập máy chủ', async () => {
  for (const line of ['GET // HTTP/1.1', 'GET //%%% HTTP/1.1', 'GET /%E0%A4%A HTTP/1.1']) {
    const reply = await rawRequest(line).catch(() => '');
    assert.match(reply, /^HTTP\/1\.1 (400|404)/, line);
  }
  assert.equal((await fetch(BASE + '/play')).status, 200, 'máy chủ vẫn sống sau các request lạ');
});

test('phiên MC hết hạn sau 1 ngày', () => {
  let t = 1_000_000;
  const a = createHostAuth({ key: KEY, trustLocal: false, now: () => t });
  const cookie = a.login(false).split(';')[0];
  const req = { headers: { cookie }, socket: { remoteAddress: '1.2.3.4' } };
  assert.equal(a.isHost(req), true);
  t += 24 * 3600 * 1000 + 1;
  assert.equal(a.isHost(req), false);
});

test('NODE_ENV=production mà quên đặt HOST_KEY: không coi 127.0.0.1 là MC', async () => {
  const port = PORT + 700;
  const env = { ...process.env, PORT: String(port), NO_OPEN: '1', NODE_ENV: 'production', HOST_KEY: '', PUBLIC_URL: '' };
  const srv = spawn(process.execPath, [SERVER], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise(r => srv.stdout.on('data', d => { if (String(d).includes('đang chạy')) r(); }));
    const r = await fetch(`http://127.0.0.1:${port}/api/host/reset`, { method: 'POST', body: '{}', headers: { 'X-MC': '1' } });
    assert.equal(r.status, 403);
  } finally { srv.kill(); }
});

test('header an toàn có trên mọi phản hồi', async () => {
  for (const p of ['/play', '/api/info', '/assets/img/sunflower.png']) {
    assert.equal((await fetch(BASE + p)).headers.get('x-content-type-options'), 'nosniff', p);
  }
});
