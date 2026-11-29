# syntax=docker/dockerfile:1.7
# MediaMTX streaming node image (pinned). Configuration is mounted at runtime.
# Do not embed secrets or environment-specific endpoints in this image.

ARG MEDIAMTX_VERSION=1.21.3
FROM bluenviron/mediamtx:${MEDIAMTX_VERSION} AS mediamtx

FROM alpine:3.21.3
RUN apk add --no-cache ca-certificates curl wget tzdata \
  && addgroup -S mediamtx && adduser -S mediamtx -G mediamtx \
  && mkdir -p /mediamtx /config /var/lib/mediamtx /var/log/mediamtx \
  && chown -R mediamtx:mediamtx /mediamtx /config /var/lib/mediamtx /var/log/mediamtx

COPY --from=mediamtx /mediamtx /usr/local/bin/mediamtx
COPY --from=mediamtx /LICENSE /usr/share/licenses/mediamtx/LICENSE

USER mediamtx
WORKDIR /mediamtx

# Default ports (documented): 8554 RTSP, 1935 RTMP (opt), 8888 HLS, 8889 WebRTC HTTP, 8189 WebRTC UDP/ICE, 9997 API (internal), 9998 metrics (internal)
EXPOSE 8554/tcp 1935/tcp 8888/tcp 8889/tcp 8189/udp 9997/tcp 9998/tcp

# /mediamtx.yml expected via bind mount/configmap; health uses API liveness when enabled (internal only)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:9997/v3/config/global/get >/dev/null 2>&1 || exit 1

COPY --chmod=755 entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
