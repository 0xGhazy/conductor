#
# conductor:server - Conductor Server + UI
#
# Build args:
#   PREBUILT=true:  Skips both JAR and UI builds, uses pre-built artifacts (CI multi-arch)
#   SKIP_UI=true:   Skips only the UI build (E2E CI — tests serve UI from the host)
#   Default:        Builds JAR and UI from source (docker-compose, local dev)
#

# ===========================================================================================================
# 0. Builder stage
# ===========================================================================================================
FROM azul/zulu-openjdk-debian:21 AS builder

ARG PREBUILT=false
ARG INDEXING_BACKEND=elasticsearch

LABEL maintainer="Hossam Hamdy <hossam.tawfik@vodafone.com>"

COPY . /conductor
WORKDIR /conductor

RUN if [ "$PREBUILT" = "true" ]; then \
  rm -rf server/target && mkdir -p server/target && \
  cp docker/server/libs/*server*.jar server/target/conductor-server.jar && \
  echo "Using pre-built server JAR"; \
  else \
  sed -i 's/\r$//' ./mvnw && \
  sh ./mvnw clean package -DskipTests -B --no-transfer-progress && \
  cp server/target/*server*.jar server/target/conductor-server.jar; \
  fi


# ===========================================================================================================
# 1. UI builder stage
# ===========================================================================================================
FROM node:lts AS ui-builder

ARG PREBUILT=false
ARG SKIP_UI=false

LABEL maintainer="Hossam Hamdy <hossam.tawfik@vodafone.com>"

COPY ui-next /conductor/ui-next
WORKDIR /conductor/ui-next

RUN if [ "$SKIP_UI" = "true" ]; then \
  mkdir -p dist && echo "UI build skipped (SKIP_UI=true)"; \
  elif [ "$PREBUILT" = "false" ]; then \
  npm install -g pnpm && \
  pnpm install && \
  NODE_OPTIONS=--max-old-space-size=4096 pnpm build; \
  else \
  echo "Using pre-built UI assets"; \
  fi


# ===========================================================================================================
# 1b. Weaver UI builder stage (ui)
# ===========================================================================================================
FROM node:22-alpine AS weaver-ui-builder

ARG PREBUILT=false
ARG SKIP_UI=false
ARG WEAVER_UI_API_BASE_URL=""
ARG WEAVER_UI_KEYCLOAK_URL="http://localhost:8085"
ARG WEAVER_UI_KEYCLOAK_REALM="weaver"
ARG WEAVER_UI_KEYCLOAK_CLIENT_ID="weaver"

ENV WEAVER_UI_API_BASE_URL=${WEAVER_UI_API_BASE_URL}
ENV WEAVER_UI_KEYCLOAK_URL=${WEAVER_UI_KEYCLOAK_URL}
ENV WEAVER_UI_KEYCLOAK_REALM=${WEAVER_UI_KEYCLOAK_REALM}
ENV WEAVER_UI_KEYCLOAK_CLIENT_ID=${WEAVER_UI_KEYCLOAK_CLIENT_ID}

LABEL maintainer="Hossam Hamdy <hossam.tawfik@vodafone.com>"

COPY ui /conductor/ui
WORKDIR /conductor/ui

RUN if [ "$SKIP_UI" = "true" ]; then \
  mkdir -p dist && echo "Weaver UI build skipped (SKIP_UI=true)"; \
  elif [ "$PREBUILT" = "false" ]; then \
  npm ci --no-audit --no-fund && \
  NODE_OPTIONS=--max-old-space-size=4096 npm run build; \
  else \
  mkdir -p dist && echo "Using pre-built Weaver UI assets"; \
  fi


# ===========================================================================================================
# 2. Final stage
# ===========================================================================================================
FROM debian:stable-slim

LABEL maintainer="Hossam Hamdy <hossam.tawfik@vodafone.com>"

RUN apt-get -o Acquire::http::Pipeline-Depth=0 update \
  && apt-get install -y --no-install-recommends openjdk-21-jre-headless nginx curl ca-certificates \
  && rm -f /etc/nginx/sites-enabled/default \
  && rm -rf /var/lib/apt/lists/*

# Make app folders
RUN mkdir -p /app/config /app/logs /app/libs

# Copy the compiled output to new image
COPY docker/server/bin /app
COPY docker/server/config /app/config
COPY --from=builder /conductor/server/target/conductor-server.jar /app/libs/conductor-server.jar

# Copy compiled UI assets to nginx www directories
WORKDIR /usr/share/nginx/html
RUN rm -rf ./*
COPY --from=ui-builder /conductor/ui-next/dist .
COPY --from=weaver-ui-builder /conductor/ui/dist /usr/share/nginx/weaver-ui
COPY docker/server/nginx/nginx.conf  /etc/nginx/conf.d/default.conf

# Copy the files for the server into the app folders
RUN sed -i 's/\r$//' /app/startup.sh && chmod +x /app/startup.sh

HEALTHCHECK --interval=60s --timeout=30s --retries=10 CMD curl -I -XGET http://localhost:8080/health || exit 1

CMD [ "/app/startup.sh" ]
ENTRYPOINT [ "/bin/sh"]
