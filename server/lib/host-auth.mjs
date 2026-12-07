/* Xác thực MC.
   - Chạy công khai (VPS/Docker, có PUBLIC_URL hoặc HOST_KEY): CHỈ người có mã MC mới điều khiển được.
     MC mở  https://địa-chỉ/?key=MÃ  một lần → máy chủ cấp một PHIÊN ngẫu nhiên (cookie HttpOnly, không chứa mã)
     → các lệnh sau tự mang theo cookie. Lộ cookie cũng không lộ mã; phiên hết hạn sau 1 ngày.
   - Chạy trên laptop (không cấu hình gì): như trước — chính laptop là MC, ngoài ra ai có mã cũng làm MC được. */
import { timingSafeEqual, randomBytes, createHash } from 'node:crypto';
import { isHostAddress } from './host-access.mjs';

export const COOKIE = 'mc_session';
export const MIN_KEY_LENGTH = 12;
const SESSION_MS = 24 * 3600 * 1000;
const MAX_SESSIONS = 20; // MC thường chỉ 1–2 máy; giữ tối đa 20 phiên, bỏ phiên cũ nhất

export const newKey = () => randomBytes(12).toString('base64url'); // 16 ký tự, ~96 bit ngẫu nhiên
export const newToken = () => randomBytes(18).toString('base64url');

/* So sánh hai bí mật trong thời gian cố định: băm trước để không lộ cả độ dài */
export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const h = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/* key: mã MC; trustLocal: có coi chính máy chạy game là MC không (chỉ bật khi chạy trên laptop) */
export function createHostAuth({ key, trustLocal, now = Date.now }) {
  if (!key || String(key).length < MIN_KEY_LENGTH) throw new Error(`Mã MC (HOST_KEY) phải dài ít nhất ${MIN_KEY_LENGTH} ký tự`);
  const sessions = new Map(); // phiên → hạn dùng
  const alive = s => { const exp = sessions.get(s); if (exp && exp > now()) return true; sessions.delete(s); return false; };
  return {
    key,
    trustLocal,
    checkKey: candidate => sameSecret(candidate, key),
    /* Đúng mã → tạo phiên mới, trả về chuỗi Set-Cookie. Secure khi đi qua HTTPS; SameSite=Strict để trang khác không mượn được quyền MC */
    login(secure) {
      if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
      const s = newToken();
      sessions.set(s, now() + SESSION_MS);
      return `${COOKIE}=${s}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure ? '; Secure' : ''}`;
    },
    isHost(req) {
      const c = readCookie(req, COOKIE);
      if (c && alive(c)) return true;
      return trustLocal && isHostAddress(req.socket.remoteAddress);
    }
  };
}
