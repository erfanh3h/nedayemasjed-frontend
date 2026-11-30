# ==========================================================
# Nedayemasjed Frontend (No Nginx — Built-in Node Server :4001)
# ==========================================================
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY . ./
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production     PORT=4001     BACKEND_URL=http://backend:8000
COPY --from=builder /app/dist ./dist
COPY server.mjs ./server.mjs
EXPOSE 4001
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3   CMD wget -qO- http://127.0.0.1:4001/ > /dev/null || exit 1
CMD ["node", "server.mjs"]
