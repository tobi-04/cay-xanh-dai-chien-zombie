# 🚀 Triển khai lên VPS bằng Docker (cổng 2809)

## Cần có trên VPS
- Docker + Docker Compose (`docker compose version` chạy được).
- Mở cổng **2809/TCP** trên tường lửa (ví dụ `sudo ufw allow 2809/tcp`, và trong bảng điều khiển của nhà cung cấp VPS nếu có tường lửa riêng).
  Có tên miền (mục 6) thì mở **80** và **443** thay cho 2809.

## 1. Đưa code lên VPS
Chọn một cách:

**Cách 1 — chép thẳng thư mục** (từ máy bạn, trong thư mục `Downloads`):
```bash
rsync -av --exclude '.env' cay-xanh-dai-chien-zombie/ user@IP-CUA-VPS:~/cay-xanh-dai-chien-zombie/
```

**Cách 2 — qua git**: đưa thư mục lên một repo (nên để **private**, vì có hình/nhạc bản quyền của Plants vs. Zombies), rồi trên VPS chạy `git clone ...`.
File `.env` đã nằm trong `.gitignore`, không bị đưa lên.

## 2. Cấu hình trên VPS
```bash
cd ~/cay-xanh-dai-chien-zombie
cp .env.example .env
openssl rand -base64 18        # tạo mã MC ngẫu nhiên, dán vào HOST_KEY
nano .env                      # sửa HOST_KEY và PUBLIC_URL
```
- `HOST_KEY`: mã MC bí mật, **ít nhất 12 ký tự**. Ai có mã này là MC. File mẫu để trống — chưa điền thì `docker compose` báo lỗi và không chạy.
- `PUBLIC_URL`: địa chỉ học sinh dùng, ví dụ `http://203.0.113.5:2809` (hoặc `https://quiz.ten-mien.vn` nếu bạn đặt sau nginx/HTTPS). Địa chỉ này được in vào mã QR.

## 3. Chạy
```bash
docker compose up -d --build
docker compose logs -f          # xem log, Ctrl+C để thoát xem log (game vẫn chạy)
```
Kiểm tra: `docker compose ps` phải thấy trạng thái `healthy` sau khoảng 30 giây.

## 4. Dùng trong lớp
- **MC (máy chiếu):** mở `http://IP-CUA-VPS:2809/?key=HOST_KEY_CUA_BAN` **một lần**. Máy chủ cấp cho trình duyệt đó một phiên MC riêng (cookie không chứa mã), dùng được 1 ngày; sau đó chỉ cần mở `http://IP-CUA-VPS:2809`.
  Nếu màn MC báo "chưa có quyền MC" (phiên hết hạn, hoặc container vừa khởi động lại) thì mở lại link có mã.
  Đừng chiếu thanh địa chỉ lúc mở link có mã, và đừng gửi link có mã cho ai.
- **Học sinh:** quét mã QR trên màn chiếu, hoặc vào `http://IP-CUA-VPS:2809/play`. Dùng 4G hay wifi nào cũng được.
- Ai mở trang gốc mà không có mã MC sẽ tự được đưa sang màn người chơi; không ai điều khiển được trò chơi nếu không có mã.
- Mỗi điện thoại được cấp một mã bí mật riêng khi vào phòng, nên không ai trả lời hay chọn hoa thay người khác được. Mỗi địa chỉ IP vào phòng tối đa 60 lần/phút (cả lớp chung wifi vẫn thoải mái).

## 5. Cập nhật / dừng
```bash
docker compose up -d --build    # sau khi chép code mới lên
docker compose restart          # khởi động lại (mất điểm và danh sách người chơi của buổi đang chơi)
docker compose down             # dừng hẳn
```

## Lưu ý
- **Dữ liệu chỉ nằm trong RAM**: khởi động lại container là mất phòng và điểm. Đừng restart giữa buổi.
- **HTTPS:** với `http://` thuần, mã MC đi trên mạng không mã hoá — ai cùng wifi có thể bắt được. Có tên miền thì làm theo mục 6.
- **Bản quyền:** hình và nhạc trong game là của Plants vs. Zombies (EA/PopCap). Chỉ dùng cho lớp học; không nên quảng bá link công khai lâu dài.
- Chạy kiểm thử trước khi đưa lên (trên máy có Node 22+): `node --test server/tests/*.test.mjs`.

## 6. Nối tên miền (HTTPS)

**B1 — Trỏ DNS:** ở nơi quản lý tên miền, tạo bản ghi `A` cho `quiz.ten-mien-cua-ban.vn` → IP của VPS. Đợi `ping quiz.ten-mien-cua-ban.vn` ra đúng IP.
Dùng Cloudflare thì để **DNS only** (mây xám) lúc lấy chứng chỉ; bật proxy (mây cam) sau cũng được, Cloudflare tự giữ kết nối realtime.

**B2 — Sửa `.env`:**
```bash
PUBLIC_URL=https://quiz.ten-mien-cua-ban.vn   # không có / ở cuối, không có :2809
BIND_IP=127.0.0.1                             # chỉ proxy trên VPS vào được cổng 2809
TRUST_PROXY=1                                 # giới hạn vào phòng theo IP thật của từng học sinh
```
Rồi `docker compose up -d --build`. Phải đặt `BIND_IP=127.0.0.1`: Docker tự mở cổng và **bỏ qua ufw**, nên chặn bằng ufw không có tác dụng.

**B3 — Reverse proxy.** Chọn một:

*Caddy (dễ nhất, tự lấy và gia hạn chứng chỉ HTTPS)* — cài theo https://caddyserver.com/docs/install, rồi sửa `/etc/caddy/Caddyfile`:
```
quiz.ten-mien-cua-ban.vn {
    reverse_proxy 127.0.0.1:2809 {
        flush_interval -1
    }
}
```
`sudo systemctl reload caddy`. Caddy tự gửi `X-Forwarded-For` và `X-Forwarded-Proto`.

*nginx + certbot* — tạo `/etc/nginx/sites-available/zombie-quiz`:
```nginx
server {
  server_name quiz.ten-mien-cua-ban.vn;
  location / {
    proxy_pass http://127.0.0.1:2809;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;              # bắt buộc cho /events (cập nhật realtime)
    proxy_read_timeout 1h;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/zombie-quiz /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d quiz.ten-mien-cua-ban.vn   # lấy HTTPS, tự sửa file cấu hình
```

**B4 — Mở tường lửa và kiểm tra:**
```bash
sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw delete allow 2809/tcp     # nếu trước đó đã mở
curl -sI https://quiz.ten-mien-cua-ban.vn/play | head -1   # phải ra HTTP/2 200 hoặc HTTP/1.1 200
```
Dùng: MC mở `https://quiz.ten-mien-cua-ban.vn/?key=HOST_KEY_CUA_BAN`, học sinh vào `https://quiz.ten-mien-cua-ban.vn/play` (mã QR tự dùng địa chỉ này).
Nếu bảng xếp hạng không tự cập nhật thì proxy đang gom dữ liệu: kiểm tra lại `proxy_buffering off` / `flush_interval -1`.

## 7. Chạy trên máy ở nhà (IP nhà, không dùng tunnel)

Mạng nhà khác VPS ở hai điểm: phải **chuyển cổng 80, 443** trên modem về máy chạy game, và **IP nhà thường đổi** khi modem khởi động lại. Bật DDNS để bản ghi tên miền tự cập nhật theo IP mới, khoảng 1–2 phút sau là vào lại được:

1. Cloudflare → **My Profile → API Tokens → Create Token** → chọn mẫu **Edit zone DNS**. Ở mục Zone Resources chỉ chọn tên miền của bạn rồi tạo token.
2. Trong `.env`:
   ```bash
   CLOUDFLARE_API_TOKEN=token-vừa-tạo
   DDNS_DOMAIN=quiz.ten-mien-cua-ban.vn
   ```
3. Chạy `docker compose --profile ddns up -d`. Xem nó đã cập nhật chưa bằng `docker logs zombie-quiz-ddns`.

Bản ghi `quiz` để **DNS only** (mây xám). DDNS sẽ tự tạo hoặc sửa bản ghi `A` theo IP hiện tại, TTL 60 giây.
Lưu ý: modem phải nhận IP công khai thật. Nếu IP trên trang quản trị modem khác với `curl ifconfig.me` thì nhà mạng đang dùng CGNAT, cách này không chạy được. Khi đó dùng Cloudflare Tunnel.
