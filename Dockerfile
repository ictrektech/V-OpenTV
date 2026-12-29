# syntax=docker/dockerfile:1
# V-OpenTV VOS image: builds the web bundle under the VOS application prefix and
# serves it together with the Node API server from a single container.

FROM node:24-bookworm-slim AS builder
WORKDIR /app
ENV CI=true \
    OPENTV_SKIP_YTDLP_DOWNLOAD=1

COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=optional --no-audit --no-fund

COPY . .
ARG VITE_BASE_PATH=/
ENV VITE_BASE_PATH=$VITE_BASE_PATH
RUN npm run build

FROM node:24-bookworm-slim AS app
WORKDIR /app
ENV NODE_ENV=production \
    CI=true \
    OPENTV_SKIP_YTDLP_DOWNLOAD=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --include=optional --no-audit --no-fund

COPY --from=builder /app/web/dist ./web/dist
COPY server ./server
COPY shared ./shared
COPY mcp ./mcp
COPY cli ./cli
COPY scripts ./scripts
COPY skills ./skills
COPY templates ./templates
COPY examples ./examples
COPY ictrek.app/src/v-opentv/entrypoint.sh /etc/v-opentv/entrypoint.sh
RUN chmod +x /etc/v-opentv/entrypoint.sh

EXPOSE 41730
CMD ["/bin/sh", "/etc/v-opentv/entrypoint.sh"]
