FROM node:24-bookworm-slim AS web
WORKDIR /src
RUN npm install -g pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
RUN pnpm build

FROM rust:1-trixie AS backend
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY apps/server apps/server
COPY crates crates
COPY migrations migrations
RUN cargo build --locked --release -p server

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o 10001 -g 10001 /data
WORKDIR /app
COPY --from=backend /src/target/release/server /app/server
COPY --from=web /src/apps/web/dist /app/web
ENV HOST=0.0.0.0 PORT=3000 STATIC_DIR=/app/web DATABASE_PATH=/data/tracker.sqlite
USER 10001:10001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT}/api/v1/ready" || exit 1
ENTRYPOINT ["/app/server"]
