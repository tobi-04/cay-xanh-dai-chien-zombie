/* Kiểm thử khi chạy sau reverse proxy (nginx/Caddy với tên miền): mọi request đến từ cùng một IP của proxy,
   nên giới hạn vào phòng phải tính theo IP thật của học sinh (X-Forwarded-For) khi bật TRUST_PROXY=1.
   Chạy (trong thư mục cay-xanh-dai-chien-zombie): node --test server/tests/*.test.mjs */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clientIp } from '../lib/client-ip.mjs';

const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));
const PORT = 20000 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
let server;

before(async () => {
  const env = { ...process.env, PORT: String(PORT), HOST_KEY: 'test-key-thật-dài-123', PUBLIC_URL: 'https://quiz.example.vn', TRUST_PROXY: '1', NO_OPEN: '1' };
  server = spawn(process.execPath, [SERVER], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => server.stdout.on('data', d => { if (String(d).includes('đang chạy')) r(); }));
});
after(() => server.kill());

const join = ip => fetch(BASE + '/api/join', { method: 'POST', headers: { 'X-Forwarded-For': ip }, body: JSON.stringify({ name: 'HS' }) });

test('clientIp: chỉ tin X-Forwarded-For khi bật TRUST_PROXY, lấy địa chỉ proxy ghi cuối cùng', () => {
  const req = (xff, ip = '172.18.0.1') => ({ headers: xff === undefined ? {} : { 'x-forwarded-for': xff }, socket: { remoteAddress: ip } });
  assert.equal(clientIp(req('1.2.3.4'), false), '172.18.0.1', 'không bật thì bỏ qua header (chống giả IP)');
  assert.equal(clientIp(req('1.2.3.4'), true), '1.2.3.4');
  assert.equal(clientIp(req('6.6.6.6, 1.2.3.4'), true), '1.2.3.4', 'phần đầu do người dùng tự gửi, không tin');
  assert.equal(clientIp(req(' 1.2.3.4 , 5.6.7.8 '), true), '5.6.7.8');
  assert.equal(clientIp(req(undefined), true), '172.18.0.1', 'thiếu header thì dùng IP kết nối');
  assert.equal(clientIp(req(''), true), '172.18.0.1');
  assert.equal(clientIp(req(', ,'), true), '172.18.0.1');
  assert.equal(clientIp({ headers: {}, socket: {} }, true), '?');
});

test('sau proxy: mỗi học sinh có giới hạn riêng, một người spam không chặn cả lớp', async () => {
  for (let i = 0; i < 60; i++) assert.equal((await join('203.0.113.9')).status, 200, `lần ${i + 1}`);
  assert.equal((await join('203.0.113.9')).status, 429, 'IP spam bị chặn');
  assert.equal((await join('198.51.100.7')).status, 200, 'học sinh khác vẫn vào được');
});
