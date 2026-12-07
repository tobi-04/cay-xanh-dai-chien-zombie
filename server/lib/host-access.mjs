/* Ai được làm MC: chỉ chính laptop chạy trò chơi.
   Laptop có thể tự mở bằng localhost hoặc bằng địa chỉ wifi của mình (vd 192.168.0.102) — cả hai đều tính là laptop. */
import { networkInterfaces } from 'node:os';

const LOOPBACK = ['127.0.0.1', '::1'];

export function ownAddresses() {
  return Object.values(networkInterfaces()).flat().filter(Boolean).map(n => n.address);
}

export function isHostAddress(remote, own = ownAddresses()) {
  const addr = String(remote || '').replace(/^::ffff:/, ''); // IPv4 viết dưới dạng IPv6
  return LOOPBACK.includes(addr) || own.includes(addr);
}
