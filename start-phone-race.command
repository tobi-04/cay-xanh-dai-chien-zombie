#!/bin/bash
# Bấm đúp file này (macOS) để chơi Cây Xanh Đại Chiến Zombie có đua giành quyền bằng điện thoại.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Máy chưa cài Node.js. Tải tại https://nodejs.org rồi chạy lại file này."
  read -r -p "Nhấn Enter để đóng..."
  exit 1
fi
node server/server.mjs
