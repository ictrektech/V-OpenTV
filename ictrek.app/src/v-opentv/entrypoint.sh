#!/bin/sh
# VOS app entrypoint.
#
# VOS_MODE is the single deployment switch:
#   VOS_MODE=false (default) — standalone / local mode. Behaves like the image
#     CMD, so local runs and development are unaffected.
#   VOS_MODE=true — VOS mode. Persist runtime config and projects under the VOS
#     app storage mount and serve same-origin through the VOS gateway.
#
# Keep this script dependency-free: it runs before anything else in the image.
set -eu

if [ "${VOS_MODE:-false}" != "true" ]; then
  echo "v-opentv: VOS_MODE=${VOS_MODE:-false}, starting standalone server"
  exec node --experimental-strip-types server/index.ts
fi

# VOS_APP_STORAGE_PATH is a host path; compose mounts its data/ subdirectory at
# /data, so the container-side storage root is always /data.
storage="/data"
mkdir -p "${storage}" "${storage}/home" "${storage}/projects"
# /data holds the provider config with API keys; the container runs as root, so
# this makes the host-side bind target root-only.
chmod 700 "${storage}" 2>/dev/null || true
export HOME="${HOME:-${storage}/home}"
export OPENTV_PROJECTS_DIR="${OPENTV_PROJECTS_DIR:-${storage}/projects}"
export OPENTV_CONFIG_PATH="${OPENTV_CONFIG_PATH:-${storage}/config.json}"
export OPENTV_TEMPLATES_PATH="${OPENTV_TEMPLATES_PATH:-${storage}/templates.json}"
export OPENTV_BASE_PATH="${OPENTV_BASE_PATH:-/app/com.ictrek.v-opentv}"
export OPENTV_BIND_HOST="${OPENTV_BIND_HOST:-0.0.0.0}"
export OPENTV_PORT="${OPENTV_PORT:-41730}"

echo "v-opentv: VOS_MODE=true, storage=${storage}, port=${OPENTV_PORT}"
exec node --experimental-strip-types server/index.ts
