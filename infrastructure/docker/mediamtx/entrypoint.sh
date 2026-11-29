#!/bin/sh
# Render mediamtx.yml: substitute only MEDIAMTX_WEBRTC_ADDITIONAL_HOSTS.
set -eu
YML=/config/mediamtx.yml
RENDERED=/tmp/mediamtx.rendered.yml
HOSTS="${MEDIAMTX_WEBRTC_ADDITIONAL_HOSTS:-}"
# Validate: comma-separated IPs/hostnames only; empty => commented out
case "$HOSTS" in
  "") sed 's|^webrtcAdditionalHosts:.*|# webrtcAdditionalHosts: []|' "$YML" > "$RENDERED" ;;
  *[!0-9a-zA-Z.,:_\-]*) echo "invalid MEDIAMTX_WEBRTC_ADDITIONAL_HOSTS" >&2; exit 1 ;;
  *) awk -v h="$HOSTS" '{gsub(/\$\{MEDIAMTX_WEBRTC_ADDITIONAL_HOSTS:-\}/, h); print}' "$YML" > "$RENDERED" ;;
esac
exec /usr/local/bin/mediamtx "$RENDERED"
