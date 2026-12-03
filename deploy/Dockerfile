# 외부 공개용 이미지. compose.tunnel.yaml이 target별로 빌드한다.
FROM node:24-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

# 패키지 내려받기와 잠금 파일의 공급망 검증은 요청이 수천 건이라 느린 네트워크에서는 10분 넘게 걸리거나 끊긴다.
# 코드보다 먼저 별도 층에서 받아, 잠금 파일이 바뀌지 않으면 다음 배포 때 다시 하지 않는다(검증은 끄지 않는다).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --network-concurrency=8 --fetch-retries=5 --fetch-timeout=120000

COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm build

# NestJS 서버와 마이그레이션(prisma CLI는 devDependency라 전체 의존성을 둔다)
FROM build AS app
ENV NODE_ENV=production
WORKDIR /app/server
CMD ["node", "dist/main"]

# React 정적 파일 + /api, /socket.io 프록시
FROM nginx:1.29-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
