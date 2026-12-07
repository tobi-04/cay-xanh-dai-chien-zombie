/* IP thật của người dùng.
   Sau reverse proxy (nginx/Caddy cho tên miền), mọi kết nối đều đến từ IP của proxy → phải đọc X-Forwarded-For.
   Chỉ tin header này khi bật TRUST_PROXY (máy chủ chỉ nhận kết nối từ proxy), vì ai cũng tự gửi được header đó.
   Lấy địa chỉ CUỐI: proxy luôn nối IP nó thấy vào cuối; phần đứng trước do người dùng tự khai, không tin được. */
export function clientIp(req, trustProxy) {
  if (trustProxy) {
    const last = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean).pop();
    if (last) return last;
  }
  return req.socket.remoteAddress || '?';
}
