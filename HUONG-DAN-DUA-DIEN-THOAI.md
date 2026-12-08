# 📱 Chơi Cây Xanh Đại Chiến Zombie có đua giành quyền bằng điện thoại

## Chạy
- Bấm đúp `start-phone-race.command` (macOS), hoặc trong thư mục này gõ: `node server/server.mjs`.
- Trình duyệt trên laptop tự mở game (màn MC). Chiếu màn này lên.
- Học sinh dùng điện thoại **cùng wifi với laptop**, quét mã QR ở góc phải màn giới thiệu / chọn vòng (hoặc bấm nút 📱 ở góc trên để mở mã QR to), gõ tên, bấm **VÀO PHÒNG**.

## Mỗi câu hỏi
1. Mở câu hỏi như bình thường — 4 ô đáp án bị khóa, giữa màn có nút **⚡ ĐUA GIÀNH QUYỀN** (hoặc phím Space).
2. Đếm ngược 3‑2‑1, điện thoại hiện một phép tính (2 phép tính, số đến 20). Ai bấm đúng **nhanh nhất** thắng; thời gian đo bằng đồng hồ laptop.
3. Màn chiếu hiện tên người thắng → bấm **🙋 Mời … trả lời** (hoặc Enter). Người đó nói đáp án, MC bấm ô tương ứng.
   - **Sai** → người giữ quyền bị **trừ 10 điểm** (điện thoại báo ngay), quyền tự chuyển cho người đúng nhanh thứ hai, thứ ba… Hết người thì hiện **⚡ Đua lại**.
   - **Đúng** → cây hạ zombie, tên người trả lời tự điền vào ô "Ai trả lời đúng?", rồi hiện **🌻 Vườn hoa may mắn**: 5 bông hướng dương giấu điểm ngẫu nhiên (có bông bị trừ điểm). Bạn trả lời đúng chạm để ngắm một bông trên điện thoại — màn chiếu hiện ngay bông đang được ngắm cho cả lớp xem — rồi bấm **CHỐT**. Cả 5 bông lật ra, điểm bông đã chọn được cộng (hoặc trừ) cho bạn đó. Điện thoại lỗi thì MC bấm "MC chọn giúp" rồi chọn bông trên màn chiếu.
   - Cuối game, bảng **VINH DANH** xếp top 3 theo tổng điểm hoa may mắn.
   - Không ai trả lời được → **🏳 Lộ đáp án** như cũ.
4. Không muốn đua câu nào thì bấm **MC tự chọn người trả lời** để mở khóa đáp án.

## Bảng xếp hạng & kết thúc
- Góc trái trên màn MC luôn hiện **top 3** (thanh dài nhất là hạng 1). Bấm vào đó hoặc nút 🏆 ở góc phải để xem **bảng xếp hạng đầy đủ**: điểm, số lần thắng đua, đúng, sai, điểm hoa. Nút **✕** ở mỗi dòng để mời người đó ra khỏi phòng (điểm bị xóa; bạn đó vẫn vào lại được như người chơi mới).
- Học sinh bấm 🏆 trên điện thoại để xem thứ hạng bất cứ lúc nào.
- Khi MC vào màn chiến thắng, mọi điện thoại tự chuyển sang **Kết quả chung cuộc**: hạng, điểm, thống kê của mình và cả bảng xếp hạng. MC bấm **📊 Bảng điểm chi tiết** để chiếu bảng đầy đủ.
- **↻ Chơi lại từ đầu** đưa điểm của cả phòng về 0 (có hỏi xác nhận).

## Lưu ý
- Mở game bằng cách bấm đúp `index.html` hoặc dùng bản 1 file thì **không có** phần điện thoại — game chạy như cũ.
- Wifi trường có thể chặn điện thoại kết nối tới laptop. Khi đó phát wifi từ laptop hoặc dùng bộ phát wifi riêng. Nên thử trước với 2–3 điện thoại ở đúng phòng học.
- Mã QR cần Internet để tạo; không có mạng thì học sinh gõ địa chỉ hiện bên dưới mã.
- Tắt máy chủ (Ctrl+C) là mất điểm và danh sách người chơi.
- Kiểm thử máy chủ: `node --test server/tests/*.test.mjs`.
