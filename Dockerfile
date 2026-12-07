# Cây Xanh Đại Chiến Zombie — máy chủ chế độ đua điện thoại (không cần cài thêm gói npm nào)
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=2809 \
    NO_OPEN=1

WORKDIR /app

# Chỉ chép những gì máy chủ cần phục vụ: game (màn MC), màn điện thoại, hình, âm thanh
COPY --chown=node:node index.html ./
COPY --chown=node:node css ./css
COPY --chown=node:node js ./js
COPY --chown=node:node assets ./assets
COPY --chown=node:node server/server.mjs ./server/server.mjs
COPY --chown=node:node server/lib ./server/lib
COPY --chown=node:node server/public ./server/public

# Không chạy bằng root
USER node

EXPOSE 2809

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/play" || exit 1

CMD ["node", "server/server.mjs"]
