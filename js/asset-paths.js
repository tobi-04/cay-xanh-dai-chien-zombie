/* Mọi đường dẫn ảnh/âm thanh đi qua đây.
   Bản 1 file (build) nhúng sẵn dữ liệu vào window.ASSET_DATA; bản thư mục thì đọc từ assets/. */
const asset = path => (window.ASSET_DATA && window.ASSET_DATA[path]) || 'assets/' + path;
const img = name => asset('img/' + name);
