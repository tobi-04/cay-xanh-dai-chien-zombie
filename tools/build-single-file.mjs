/* Đóng gói cả game thành MỘT file HTML: nhúng CSS, JS, ảnh và âm thanh (dạng data URI).
   Chạy:  node tools/build-single-file.mjs   (trong thư mục cay-xanh-dai-chien-zombie)
   Kết quả: ../cay-xanh-dai-chien-zombie-1-file.html
   Mỗi ảnh/âm thanh chỉ nhúng một lần vào window.ASSET_DATA; HTML và CSS lấy lại từ đó khi trang mở. */
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve, dirname, extname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, '..', 'cay-xanh-dai-chien-zombie-1-file.html');
const read = p => readFileSync(join(root, p), 'utf8');
const MIME = { '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.m4a': 'audio/mp4' };

let html = read('index.html');
const cssFiles = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(m => m[1]);
const jsFiles = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
const sources = [html, ...cssFiles.map(read), ...jsFiles.map(read)].join('\n');

/* Chỉ nhúng file thật sự được nhắc tới trong mã nguồn (âm thanh được gọi theo tên không đuôi) */
const assets = {};
const tmp = mkdtempSync(join(tmpdir(), 'pvz-build-'));
try {
  for (const dir of ['img', 'sound']) {
    for (const file of readdirSync(join(root, 'assets', dir))) {
      const ext = extname(file).toLowerCase();
      if (!MIME[ext]) continue;
      const key = dir === 'sound' ? basename(file, ext) : file;
      if (!sources.includes(key)) continue;
      let path = join(root, 'assets', dir, file), mime = MIME[ext];
      // Ảnh nền PNG lớn mà không có kênh trong suốt → nén sang JPEG cho nhẹ (chỉ trong bản đóng gói)
      if (ext === '.png' && readFileSync(path).length > 600_000) {
        const alpha = execFileSync('sips', ['-g', 'hasAlpha', path], { encoding: 'utf8' });
        if (/hasAlpha: no/.test(alpha)) {
          const jpg = join(tmp, file + '.jpg');
          execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', path, '--out', jpg], { stdio: 'ignore' });
          path = jpg; mime = 'image/jpeg';
        }
      }
      assets[`${dir}/${file}`] = `data:${mime};base64,${readFileSync(path).toString('base64')}`;
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

/* CSS: url(../assets/img/x) → biến CSS, gán giá trị lúc trang mở để không nhúng trùng */
const cssVars = {};
const css = cssFiles.map(read).join('\n').replace(/url\(\.\.\/assets\/(img\/[^)]+)\)/g, (_, p) => {
  const name = '--asset-' + p.replace(/[^a-z0-9]/gi, '-');
  cssVars[name] = p;
  return `var(${name})`;
});

/* HTML: <img src="assets/img/x"> → data-asset="img/x", gán src lúc trang mở */
html = html.replace(/src="assets\/(img\/[^"]+)"/g, 'data-asset="$1"');
for (const ref of [...html.matchAll(/data-asset="([^"]+)"/g)].map(m => m[1])) {
  if (!assets[ref]) throw new Error('Thiếu ảnh: ' + ref);
}

const boot = `
for (const [name, path] of Object.entries(${JSON.stringify(cssVars)})) document.documentElement.style.setProperty(name, 'url("' + window.ASSET_DATA[path] + '")');
document.querySelectorAll('[data-asset]').forEach(el => { el.src = window.ASSET_DATA[el.dataset.asset]; });`;

html = html
  .replace(/<link rel="stylesheet" href="css\/[^"]+">\n?/g, '')
  .replace('</head>', `<style>\n${css}\n</style>\n</head>`)
  .replace(/<script src="js\/[^"]+"><\/script>\n?/g, '')
  .replace('</body>', `<script>window.ASSET_DATA = ${JSON.stringify(assets)};${boot}</script>\n`
    + jsFiles.map(f => `<script>/* ${f} */\n${read(f).replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n') + '\n</body>');

writeFileSync(out, html);
const mb = (Buffer.byteLength(html) / 1048576).toFixed(1);
console.log(`Đã tạo ${out} — ${mb} MB, ${Object.keys(assets).length} file ảnh/âm thanh, ${jsFiles.length} script, ${cssFiles.length} stylesheet`);
