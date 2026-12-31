#!/usr/bin/env bash
# Build and push one single-architecture image for a VOS release, then record
# the tag in the Feishu release table.
#
# The Feishu release table uses one service column per image. The same release
# tag is written to the v-opentv column of each target sheet:
#   swr.cn-southwest-2.myhuaweicloud.com/ictrek/v-opentv:<tag>
#
# package.sh composes image references from that table, so a tag that is not
# recorded in Feishu never reaches a release package.
#
# Run this on a matching native build host: --target amd on x86_64, --target arm
# on aarch64.
#
# Usage: build_image.sh [options]
# Env:   FEISHU_CONFIG_FILE   Feishu credential JSON (default ~/.feishu.json)
#        FEISHU_SHEET_TITLE   optional default for --sheet
# Options:
#   --target amd|arm   build target tag prefix (default: detect current machine)
#   --sheet SHEET      override Feishu sheet title list; comma-separated
#   --tag TAG          use TAG as-is instead of the generated date tag
#   --suffix SUFFIX    append SUFFIX to the generated tag (amd_YYYYMMDDSUFFIX)
#   --no-push          build locally without docker push
#   --no-feishu        do not update Feishu after push
#   --feishu-only      do not build or push; only write the tag to Feishu
#   --dry-run          print the plan without building or writing Feishu
#   -h, --help         show this help
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
app_dir="$(cd "${script_dir}/.." && pwd)"
repo_root="$(cd "${app_dir}/.." && pwd)"

IMAGE_REPO="swr.cn-southwest-2.myhuaweicloud.com/ictrek/v-opentv"
COMPONENT_NAME="v-opentv"
COMPONENT="app"
BASE_PATH="$(tr -d '[:space:]' < "${app_dir}/src/v-opentv/base-path")"

FEISHU_CONFIG_FILE="${FEISHU_CONFIG_FILE:-${HOME}/.feishu.json}"
FEISHU_SPREADSHEET_TOKEN="${FEISHU_SPREADSHEET_TOKEN:-}"
TARGET="${V_OPENTV_BUILD_TARGET:-}"
TARGET_SHEET_SPEC="${FEISHU_SHEET_TITLE:-}"
TARGET_SHEET_TITLES=()
PROFILE_TAG=""

PUSH_IMAGES=1
UPDATE_FEISHU=1
DRY_RUN=0
SKIP_BUILD=0
TAG_OVERRIDE=""
TAG_SUFFIX=""

log() { echo "[INFO] $*"; }
err() { echo "[ERROR] $*" >&2; }
die() { err "$*"; exit 1; }

usage() {
  sed -n '2,27p' "$0"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --component) COMPONENT="${2:-}"; shift 2 ;;
    --target) TARGET="${2:-}"; shift 2 ;;
    --sheet) TARGET_SHEET_SPEC="${2:-}"; shift 2 ;;
    --tag) TAG_OVERRIDE="${2:-}"; shift 2 ;;
    --suffix) TAG_SUFFIX="${2:-}"; shift 2 ;;
    --no-push) PUSH_IMAGES=0; shift ;;
    --no-feishu) UPDATE_FEISHU=0; shift ;;
    --feishu-only) SKIP_BUILD=1; PUSH_IMAGES=0; UPDATE_FEISHU=1; shift ;;
    --dry-run) DRY_RUN=1; PUSH_IMAGES=0; UPDATE_FEISHU=0; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

case "${COMPONENT}" in
  app) ;;
  *) die "unknown component: ${COMPONENT}" ;;
esac

ARCH="$(uname -m)"
if [[ -z "${TARGET}" ]]; then
  case "${ARCH}" in
    x86_64) TARGET="amd" ;;
    aarch64|arm64) TARGET="arm" ;;
    *) die "unable to infer build target from architecture ${ARCH}; pass --target amd or --target arm" ;;
  esac
fi

case "${TARGET}" in
  amd)
    PROFILE_TAG="amd"
    TARGET_SHEET_SPEC="${TARGET_SHEET_SPEC:-AMD_with_cuda,AMD_with_mxn100}"
    ;;
  arm)
    PROFILE_TAG="arm"
    TARGET_SHEET_SPEC="${TARGET_SHEET_SPEC:-ARM_without_cuda,ARM_with_cuda,thor_spark,SOPHON_bm1688}"
    ;;
  *) die "unsupported target: ${TARGET}; expected amd or arm" ;;
esac

IFS=',' read -r -a TARGET_SHEET_TITLES <<< "${TARGET_SHEET_SPEC}"
[[ "${#TARGET_SHEET_TITLES[@]}" -gt 0 ]] || die "no Feishu sheet titles configured"

if [[ "${DRY_RUN}" != "1" && "${SKIP_BUILD}" != "1" ]]; then
  case "${TARGET}:${ARCH}" in
    amd:x86_64|amd:amd64|arm:aarch64|arm:arm64) ;;
    *) die "target ${TARGET} does not match native architecture ${ARCH}; use a matching build host" ;;
  esac
fi

DATE="$(date +%Y%m%d)"
BASE_TAG="${PROFILE_TAG}_${DATE}"

# A rebuild on the same day must not overwrite a tag already in the release
# table or cached by deployments: a tag counts as taken when the registry serves
# a manifest for it or this host already holds the image. Same-day rebuilds
# therefore step aside to _2, _3, ... unless the caller names the tag explicitly.

tag_taken() {
  local tag="$1"
  if docker image inspect "${IMAGE_REPO}:${tag}" >/dev/null 2>&1; then
    return 0
  fi
  if command -v timeout >/dev/null 2>&1; then
    if timeout 20 docker manifest inspect "${IMAGE_REPO}:${tag}" >/dev/null 2>&1; then
      return 0
    fi
  elif docker manifest inspect "${IMAGE_REPO}:${tag}" >/dev/null 2>&1; then
    return 0
  fi
  return 1
}

next_free_tag() {
  local base="$1" candidate="$1" n=1
  while tag_taken "${candidate}"; do
    n=$((n + 1))
    if [[ "${n}" -gt 99 ]]; then
      die "No free tag left for ${base} (_2.._99 are all taken)"
    fi
    candidate="${base}_${n}"
  done
  printf '%s\n' "${candidate}"
}

if [[ -n "${TAG_OVERRIDE}" ]]; then
  TAG="${TAG_OVERRIDE}"
elif [[ -n "${TAG_SUFFIX}" ]]; then
  TAG="${BASE_TAG}${TAG_SUFFIX}"
elif [[ "${SKIP_BUILD}" == "1" || "${DRY_RUN}" == "1" ]]; then
  TAG="${BASE_TAG}"
else
  TAG="$(next_free_tag "${BASE_TAG}")"
  if [[ "${TAG}" != "${BASE_TAG}" ]]; then
    log "Tag ${BASE_TAG} is taken; building ${TAG} instead"
  fi
fi

log "TARGET=${TARGET}"
log "TARGET_SHEETS=${TARGET_SHEET_TITLES[*]}"
log "TAG=${TAG}"
log "IMAGE=${IMAGE_REPO}:${TAG}"

if [[ "${DRY_RUN}" == "1" ]]; then
  exit 0
fi

if [[ "${UPDATE_FEISHU}" == "1" ]]; then
  command -v curl >/dev/null 2>&1 || die "missing command: curl"
fi

platform="$([[ ${TARGET} == amd ]] && echo amd64 || echo arm64)"

if [[ "${SKIP_BUILD}" != "1" ]]; then
  command -v docker >/dev/null 2>&1 || die "missing command: docker"
  echo "build_image.sh: platform=linux/${platform} image=${IMAGE_REPO}:${TAG}"
  cd "${repo_root}"
  BUILD_ARGS=(--build-arg "VITE_BASE_PATH=${BASE_PATH}/")
  docker buildx build \
    --platform "linux/${platform}" \
    --target "${COMPONENT}" \
    --load \
    --provenance=false \
    --sbom=false \
    "${BUILD_ARGS[@]}" \
    --tag "${IMAGE_REPO}:${TAG}" \
    .

  actual="$(docker image inspect "${IMAGE_REPO}:${TAG}" --format '{{.Architecture}}')"
  [[ "${actual}" == "${platform}" ]] || die "built ${actual}, expected ${platform}"
  docker run --rm --entrypoint node "${IMAGE_REPO}:${TAG}" \
    --experimental-strip-types -e "import('./server/index.ts').then(() => console.log('ok'))" \
    || die "image cannot import the V-OpenTV server"
fi

if [[ "${PUSH_IMAGES}" == "1" ]]; then
  docker push "${IMAGE_REPO}:${TAG}"
  docker manifest inspect "${IMAGE_REPO}:${TAG}" >/dev/null
  log "pushed ${IMAGE_REPO}:${TAG}"
fi

# --- Feishu release table ----------------------------------------------------
column_letter() {
  python3 - "$1" <<'PY'
import sys
n = int(sys.argv[1])
s = ""
while n > 0:
    n, r = divmod(n - 1, 26)
    s = chr(ord("A") + r) + s
print(s)
PY
}

read_feishu_field() {
  local field="$1"
  python3 - "${FEISHU_CONFIG_FILE}" "${field}" <<'PY'
import json, sys
path, field = sys.argv[1], sys.argv[2]
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)
val = data.get(field, "")
print(val if isinstance(val, str) else str(val))
PY
}

get_feishu_token() {
  local app_id="$1"
  local app_secret="$2"
  local resp
  resp="$(
    curl --fail -sS -X POST "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal" \
      -H "Content-Type: application/json" \
      -d "{\"app_id\":\"${app_id}\",\"app_secret\":\"${app_secret}\"}"
  )" || die "get_feishu_token: curl failed"
  python3 - "${resp}" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
if data.get("code") != 0:
    raise SystemExit(f"get_feishu_token failed: {data}")
print(data["tenant_access_token"])
PY
}

feishu_api_json() {
  local method="$1"
  local url="$2"
  local token="$3"
  local body="${4:-}"
  if [[ -n "${body}" ]]; then
    curl --fail -sS -X "${method}" "${url}" \
      -H "Authorization: Bearer ${token}" \
      -H "Content-Type: application/json" \
      --data "${body}"
  else
    curl --fail -sS -X "${method}" "${url}" \
      -H "Authorization: Bearer ${token}"
  fi
}

get_sheet_id_by_title() {
  local token="$1"
  local target_title="$2"
  local resp
  resp="$(
    feishu_api_json "GET" \
      "https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${FEISHU_SPREADSHEET_TOKEN}/sheets/query" \
      "${token}"
  )"
  python3 - "${target_title}" "${resp}" <<'PY'
import json, sys
target = sys.argv[1]
data = json.loads(sys.argv[2])
if data.get("code") != 0:
    raise SystemExit(f"query sheets failed: {data}")
for sheet in data.get("data", {}).get("sheets", []):
    if sheet.get("title") == target:
        print(sheet["sheet_id"])
        raise SystemExit(0)
raise SystemExit(f"sheet title not found: {target}")
PY
}

get_range_values() {
  local token="$1"
  local range="$2"
  feishu_api_json "GET" \
    "https://open.feishu.cn/open-apis/sheets/v2/spreadsheets/${FEISHU_SPREADSHEET_TOKEN}/values/${range}" \
    "${token}"
}

write_cell() {
  local token="$1"
  local sheet_id="$2"
  local cell="$3"
  local value="$4"
  local resp
  resp="$(
    feishu_api_json "PUT" \
      "https://open.feishu.cn/open-apis/sheets/v2/spreadsheets/${FEISHU_SPREADSHEET_TOKEN}/values" \
      "${token}" \
      "{\"valueRange\":{\"range\":\"${sheet_id}!${cell}:${cell}\",\"values\":[[\"${value}\"]]}}"
  )"
  python3 - "${resp}" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
if data.get("code") != 0:
    raise SystemExit(f"write_cell failed: {data}")
PY
}

find_or_create_component_column() {
  local token="$1"
  local sheet_id="$2"
  local component_name="$3"
  local repo_uri="$4"
  local resp_file
  resp_file="$(mktemp)"
  get_range_values "${token}" "${sheet_id}!A1:ZZ2" > "${resp_file}"
  python3 - "${component_name}" "${resp_file}" <<'PY'
import json, sys
target = sys.argv[1]
with open(sys.argv[2], "r", encoding="utf-8") as f:
    data = json.load(f)
if data.get("code") != 0:
    raise SystemExit(f"read header failed: {data}")
values = data.get("data", {}).get("valueRange", {}).get("values", [])
row = values[0] if values else []
repo_row = values[1] if len(values) > 1 else []

def cell_text(v):
    if v is None:
        return ""
    if isinstance(v, str):
        return v.strip()
    if isinstance(v, dict):
        return str(v.get("text") or v.get("link") or "").strip()
    if isinstance(v, list):
        return "".join(cell_text(x) for x in v).strip()
    return str(v).strip()

max_len = max(len(row), len(repo_row))

for i in range(2, max_len + 1):
    header = cell_text(row[i - 1]) if i <= len(row) else ""
    repo = cell_text(repo_row[i - 1]) if i <= len(repo_row) else ""
    if header == target:
        print(i)
        raise SystemExit(0)

for i in range(2, max_len + 2):
    header = cell_text(row[i - 1]) if i <= len(row) else ""
    repo = cell_text(repo_row[i - 1]) if i <= len(repo_row) else ""
    if not header and not repo:
        print(i)
        raise SystemExit(0)
print(max_len + 1)
PY
  rm -f "${resp_file}"
}

find_date_row() {
  local token="$1"
  local sheet_id="$2"
  local target_date="$3"
  local resp
  resp="$(get_range_values "${token}" "${sheet_id}!A4:A2000")"
  python3 - "${target_date}" "${resp}" <<'PY'
import json, sys
target = sys.argv[1]
data = json.loads(sys.argv[2])
if data.get("code") != 0:
    raise SystemExit(f"read date column failed: {data}")
values = data.get("data", {}).get("valueRange", {}).get("values", [])
for idx, row in enumerate(values, start=4):
    if row and str(row[0]).strip() == target:
        print(idx)
        raise SystemExit(0)
print("")
PY
}

prepend_date_row() {
  local token="$1"
  local sheet_id="$2"
  local today="$3"
  local resp
  resp="$(
    feishu_api_json "POST" \
      "https://open.feishu.cn/open-apis/sheets/v2/spreadsheets/${FEISHU_SPREADSHEET_TOKEN}/values_prepend" \
      "${token}" \
      "{\"valueRange\":{\"range\":\"${sheet_id}!A4:A4\",\"values\":[[\"${today}\"]]}}"
  )"
  python3 - "${resp}" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
if data.get("code") != 0:
    raise SystemExit(f"prepend_date_row failed: {data}")
PY
}

update_feishu_cell() {
  local token="$1"
  local sheet_id="$2"
  local sheet_title="$3"
  local component_name="$4"
  local repo_uri="$5"
  local row="$6"
  local tag="$7"
  local component_col_idx component_col
  component_col_idx="$(find_or_create_component_column "${token}" "${sheet_id}" "${component_name}" "${repo_uri}")"
  component_col="$(column_letter "${component_col_idx}")"
  write_cell "${token}" "${sheet_id}" "${component_col}1" "${component_name}"
  write_cell "${token}" "${sheet_id}" "${component_col}2" "${repo_uri}"
  write_cell "${token}" "${sheet_id}" "${component_col}${row}" "${tag}"
  log "Feishu updated: ${sheet_title}!${component_col}${row} = ${tag} (${component_name})"
}

update_feishu() {
  local tag="$1"
  if [[ -z "${FEISHU_SPREADSHEET_TOKEN}" && -f "${FEISHU_CONFIG_FILE}" ]]; then
    FEISHU_SPREADSHEET_TOKEN="$(read_feishu_field "feishu_spreadsheet_token" 2>/dev/null || true)"
  fi
  [[ -n "${FEISHU_SPREADSHEET_TOKEN}" ]] || die "FEISHU_SPREADSHEET_TOKEN is not set in env or feishu_spreadsheet_token in ${FEISHU_CONFIG_FILE} (use --no-feishu to skip)"
  local app_id app_secret token sheet_id date_row sheet_title

  if [[ ! -f "${FEISHU_CONFIG_FILE}" ]]; then
    die "Feishu config not found: ${FEISHU_CONFIG_FILE} (use --no-feishu to skip)"
  fi
  app_id="$(read_feishu_field "feishu_app_id")"
  app_secret="$(read_feishu_field "feishu_app_secret")"
  [[ -n "${app_id}" && -n "${app_secret}" ]] \
    || die "feishu_app_id or feishu_app_secret missing in ${FEISHU_CONFIG_FILE}"

  for sheet_title in "${TARGET_SHEET_TITLES[@]}"; do
    token="$(get_feishu_token "${app_id}" "${app_secret}")"
    sheet_id="$(get_sheet_id_by_title "${token}" "${sheet_title}")"
    log "Resolved sheet: ${sheet_title} -> ${sheet_id}"

    token="$(get_feishu_token "${app_id}" "${app_secret}")"
    date_row="$(find_date_row "${token}" "${sheet_id}" "${DATE}")"
    if [[ -z "${date_row}" ]]; then
      log "Date ${DATE} not found in ${sheet_title}, creating a new row at top of data area"
      token="$(get_feishu_token "${app_id}" "${app_secret}")"
      prepend_date_row "${token}" "${sheet_id}" "${DATE}"
      date_row=4
    else
      log "Date ${DATE} already exists in ${sheet_title} at row ${date_row}"
    fi

    token="$(get_feishu_token "${app_id}" "${app_secret}")"
    update_feishu_cell "${token}" "${sheet_id}" "${sheet_title}" \
      "${COMPONENT_NAME}" "${IMAGE_REPO}" "${date_row}" "${tag}"
  done
}

if [[ "${UPDATE_FEISHU}" == "1" ]]; then
  update_feishu "${TAG}"
fi

log "Done."
