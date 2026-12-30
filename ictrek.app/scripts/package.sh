#!/usr/bin/env bash
# Build the pull-mode VOS package: dist/v_opentv_<version>_pull.tar
#
# The package contains only app.tar.gz. Image references are read from the
# Feishu release table (one service column per image, latest tag wins):
#   <row-2 repository>:<latest amd_YYYYMMDD[_N] tag> per profile
#
# Usage: package.sh [--version <version>]
# Env:   PACKAGE_VERSION            version override (CI passes the tag version)
#        V_OPENTV_PACKAGE_AMD_IMAGE local override: skip Feishu lookup for amd
#        V_OPENTV_PACKAGE_ARM_IMAGE local override: skip Feishu lookup for arm
#        FEISHU_SPREADSHEET_TOKEN   override the release spreadsheet token
#        FEISHU_CONFIG_FILE         Feishu credential JSON
#        FEISHU_FALLBACK_CONFIG_FILE fallback credential JSON
set -euo pipefail

APP_NAME="v_opentv"
APP_ID="com.ictrek.v-opentv"
BASE_PATH="/app/com.ictrek.v-opentv"
ROUTER_PAGE_ID="v-opentv"
ROUTER_HASH_PATH="#/app/app-drawer/${APP_ID}/${ROUTER_PAGE_ID}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC_DIR="${ROOT_DIR}/src"
DIST_DIR="${ROOT_DIR}/dist"
STAGE_DIR="${DIST_DIR}/staging"
PACKAGE_ROOT="${DIST_DIR}/package-root"
VERSION_FILE="${ROOT_DIR}/VERSION"
PACKAGE_VERSION="${PACKAGE_VERSION:-}"

# Release spreadsheet: one sheet per hardware profile, one service column per
# image. Row 1 = component name, row 2 = image repository, row 4+ = tags with
# the date in column A (newest first).
SPREADSHEET_TOKEN="${FEISHU_SPREADSHEET_TOKEN:-}"
FEISHU_CONFIG_FILE="${FEISHU_CONFIG_FILE:-${HOME}/.feishu.components.json}"
FEISHU_FALLBACK_CONFIG_FILE="${FEISHU_FALLBACK_CONFIG_FILE:-${HOME}/.feishu.json}"

PROFILES=(
  "amd|AMD_with_cuda"
  "arm|ARM_with_cuda"
)
# One component spec per image: <profile>|<sheet>|<env prefix>|<column>|<repository>.
PROFILE_COMPONENTS=(
  "amd|V_OPENTV|v-opentv|swr.cn-southwest-2.myhuaweicloud.com/ictrek/v-opentv"
  "arm|V_OPENTV|v-opentv|swr.cn-southwest-2.myhuaweicloud.com/ictrek/v-opentv"
)

die() { echo "package.sh: $*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) PACKAGE_VERSION="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

if [[ -n "${PACKAGE_VERSION}" ]]; then
  version="${PACKAGE_VERSION}"
else
  [[ -f "${VERSION_FILE}" ]] || die "missing VERSION file"
  version="$(tr -d '[:space:]' < "${VERSION_FILE}")"
fi
[[ "${version}" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] \
  || die "invalid version: ${version}"

# --- resolve image references from the Feishu release table ------------------
read_feishu_field() {
  local config_file="$1"
  local field="$2"
  python3 - "${config_file}" "${field}" <<'PYJSON'
import json
import sys
path, field = sys.argv[1], sys.argv[2]
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)
val = data.get(field, "")
print(val if isinstance(val, str) else str(val))
PYJSON
}

feishu_api_json() {
  local method="$1"
  local url="$2"
  local token="$3"
  curl --fail -sS -X "${method}" "${url}" -H "Authorization: Bearer ${token}"
}

get_feishu_token() {
  local app_id="$1"
  local app_secret="$2"
  local resp
  resp="$(
    curl --fail -sS -X POST "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal" \
      -H "Content-Type: application/json" \
      -d "{\"app_id\":\"${app_id}\",\"app_secret\":\"${app_secret}\"}"
  )"
  python3 - "${resp}" <<'PYJSON'
import json
import sys
data = json.loads(sys.argv[1])
if data.get("code") != 0:
    raise SystemExit("get_feishu_token failed")
print(data["tenant_access_token"])
PYJSON
}

get_sheet_id_by_title() {
  local token="$1"
  local target_title="$2"
  local resp
  resp="$(
    feishu_api_json "GET" \
      "https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${SPREADSHEET_TOKEN}/sheets/query" \
      "${token}"
  )"
  python3 - "${target_title}" "${resp}" <<'PYJSON'
import json
import sys
target, resp = sys.argv[1], sys.argv[2]
data = json.loads(resp)
if data.get("code") != 0:
    raise SystemExit("query sheets failed")
for sheet in data.get("data", {}).get("sheets", []):
    if sheet.get("title") == target:
        print(sheet["sheet_id"])
        raise SystemExit(0)
raise SystemExit(f"sheet title not found: {target}")
PYJSON
}

get_range_values() {
  local token="$1"
  local range="$2"
  feishu_api_json "GET" \
    "https://open.feishu.cn/open-apis/sheets/v2/spreadsheets/${SPREADSHEET_TOKEN}/values/${range}" \
    "${token}"
}

find_component_column_letter() {
  local token="$1"
  local sheet_id="$2"
  local component="$3"
  local resp
  resp="$(get_range_values "${token}" "${sheet_id}!A1:ZZ1")"
  python3 - "${component}" "${resp}" <<'PYJSON'
import json
import sys
target, resp = sys.argv[1], sys.argv[2]
data = json.loads(resp)
if data.get("code") != 0:
    raise SystemExit("read header failed")
values = data.get("data", {}).get("valueRange", {}).get("values", [])
row = values[0] if values else []

def text(value):
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, dict):
        return str(value.get("text") or value.get("link") or "").strip()
    if isinstance(value, list):
        return "".join(text(v) for v in value).strip()
    return str(value).strip()

def col(num):
    out = ""
    while num > 0:
        num, rem = divmod(num - 1, 26)
        out = chr(ord("A") + rem) + out
    return out

for index, value in enumerate(row, start=1):
    if text(value) == target:
        print(col(index))
        raise SystemExit(0)
raise SystemExit(f"component column not found in row1: {target}")
PYJSON
}

find_latest_tag() {
  local token="$1"
  local sheet_id="$2"
  local column="$3"
  local resp
  resp="$(get_range_values "${token}" "${sheet_id}!${column}4:${column}2000")"
  python3 - "${resp}" <<'PYJSON'
import json
import sys
data = json.loads(sys.argv[1])
if data.get("code") != 0:
    raise SystemExit("read version column failed")
values = data.get("data", {}).get("valueRange", {}).get("values", [])
for row in values:
    if not row:
        continue
    value = row[0]
    if value is None:
        continue
    text = str(value).strip()
    if text:
        print(text)
        raise SystemExit(0)
raise SystemExit("latest version not found")
PYJSON
}

latest_image() {
  local token="$1"
  local sheet_id="$2"
  local component="$3"
  local repository="$4"
  local tag_prefix="${5}"
  local column tag repository_response actual_repository
  column="$(find_component_column_letter "${token}" "${sheet_id}" "${component}")" || return 1
  tag="$(find_latest_tag "${token}" "${sheet_id}" "${column}")" || return 1
  [[ -n "${tag}" ]] || return 1
  [[ "${tag}" =~ ^${tag_prefix}_[0-9]{8}(_[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63})?$ ]] \
    || die "invalid profile image tag: ${tag}"
  repository_response="$(get_range_values "${token}" "${sheet_id}!${column}2:${column}2")"
  actual_repository="$(printf '%s' "${repository_response}" | python3 -c '
import json,sys
def text(value):
    if isinstance(value,str):return value.strip()
    if isinstance(value,list):return "".join(text(item) for item in value).strip()
    if isinstance(value,dict):return text(value.get("text") or "")
    return ""
data=json.load(sys.stdin);assert data.get("code")==0
print(text(data["data"]["valueRange"]["values"][0][0]))')"
  [[ "${actual_repository}" == "${repository}" ]] \
    || die "unexpected component repository in Feishu row 2: ${actual_repository}"
  echo "${actual_repository}:${tag}"
}

load_feishu_auth() {
  local config_file tried=""
  for config_file in "${FEISHU_CONFIG_FILE}" "${FEISHU_FALLBACK_CONFIG_FILE}"; do
    [[ -n "${config_file}" && "${tried}" != *"|"${config_file}"|"* ]] || continue
    tried="${tried}|${config_file}|"
    [[ -r "${config_file}" ]] || { echo "package.sh: skip unreadable Feishu config: ${config_file}" >&2; continue; }
    if FEISHU_APP_ID="$(read_feishu_field "${config_file}" "feishu_app_id")" \
      && FEISHU_APP_SECRET="$(read_feishu_field "${config_file}" "feishu_app_secret")" \
      && [[ -n "${FEISHU_APP_ID}" && -n "${FEISHU_APP_SECRET}" ]] \
      && FEISHU_TOKEN="$(get_feishu_token "${FEISHU_APP_ID}" "${FEISHU_APP_SECRET}")"; then
      echo "package.sh: read component versions with Feishu config: ${config_file}" >&2
      return 0
    fi
    echo "package.sh: cannot read Feishu auth from ${config_file}" >&2
  done
  return 1
}

declare -A resolved_images
if [[ -n "${V_OPENTV_PACKAGE_AMD_IMAGE:-}" && -n "${V_OPENTV_PACKAGE_ARM_IMAGE:-}" ]]; then
  resolved_images[V_OPENTV_amd]="${V_OPENTV_PACKAGE_AMD_IMAGE}"
  resolved_images[V_OPENTV_arm]="${V_OPENTV_PACKAGE_ARM_IMAGE}"
  echo "package.sh: using local image overrides" >&2
else
  if [[ -z "${SPREADSHEET_TOKEN}" ]]; then
    for cfg in "${FEISHU_CONFIG_FILE}" "${FEISHU_FALLBACK_CONFIG_FILE}"; do
      if [[ -r "${cfg}" ]]; then
        SPREADSHEET_TOKEN="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("feishu_spreadsheet_token","") or "")' "${cfg}" 2>/dev/null || true)"
        [[ -n "${SPREADSHEET_TOKEN}" ]] && break
      fi
    done
  fi
  [[ -n "${SPREADSHEET_TOKEN}" ]] || die "FEISHU_SPREADSHEET_TOKEN is not set (or feishu_spreadsheet_token in ~/.feishu.json); cannot resolve image tags"
  load_feishu_auth || die "no usable Feishu credentials; cannot resolve image tags"
  for profile_spec in "${PROFILES[@]}"; do
    IFS='|' read -r profile sheet_title <<< "${profile_spec}"
    sheet_id="$(get_sheet_id_by_title "${FEISHU_TOKEN}" "${sheet_title}")"
    for component_spec in "${PROFILE_COMPONENTS[@]}"; do
      IFS='|' read -r component_profile env_prefix component repository <<< "${component_spec}"
      [[ "${component_profile}" == "${profile}" ]] || continue
      if image="$(latest_image "${FEISHU_TOKEN}" "${sheet_id}" "${component}" "${repository}" "${profile}")"; then
        echo "package.sh: ${profile} (${sheet_title}) ${component} -> ${image}"
        resolved_images["${env_prefix}_${profile}"]="${image}"
      else
        die "failed to resolve image for profile=${profile} component=${component} sheets=${sheet_title}"
      fi
    done
  done
fi
amd_image="${resolved_images[V_OPENTV_amd]:-}"
arm_image="${resolved_images[V_OPENTV_arm]:-}"
[[ -n "${amd_image}" && -n "${arm_image}" ]] \
  || die "image resolution incomplete"

for d in "${STAGE_DIR}" "${PACKAGE_ROOT}"; do
  [[ -d "${d}" ]] && find "${d}" -mindepth 1 -delete
done
mkdir -p "${STAGE_DIR}" "${PACKAGE_ROOT}"

printf 'V_OPENTV_AMD_IMAGE=%s\nV_OPENTV_ARM_IMAGE=%s\n' \
  "${amd_image}" "${arm_image}" > "${STAGE_DIR}/.env"

render_text() {
  python3 - "$1" "$2" "${version}" <<'PY'
import sys
from pathlib import Path
src, dst, version = sys.argv[1], sys.argv[2], sys.argv[3]
Path(dst).write_text(
    Path(src).read_text(encoding="utf-8").replace("__APP_VERSION__", version),
    encoding="utf-8",
)
PY
}

render_compose() {
  python3 - "$1" "$2" "${version}" "${STAGE_DIR}/.env" <<'PY'
import re
import sys
from pathlib import Path

src, dst, version, env_path = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
env = {}
for line in Path(env_path).read_text(encoding="utf-8").splitlines():
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    env[key] = value

text = Path(src).read_text(encoding="utf-8").replace("__APP_VERSION__", version)

def replace_image(match):
    key = match.group(1)
    if key.endswith("_IMAGE") and key in env:
        return env[key]
    return match.group(0)

text = re.sub(r"\$\{([A-Z0-9_]+)(?::-[^}]*)?\}", replace_image, text)
Path(dst).write_text(text, encoding="utf-8")
PY
}

readme_files=(
  README.zh-CN.md README.zh-TW.md README.en.md
  README.ja.md README.ko.md README.fr.md README.ru.md
)
for f in manifest.yml configs.yml routers.yml "${readme_files[@]}"; do
  [[ -f "${SRC_DIR}/${f}" ]] || die "missing source file: src/${f}"
  render_text "${SRC_DIR}/${f}" "${STAGE_DIR}/${f}"
done
render_compose "${SRC_DIR}/docker-compose.yml" "${STAGE_DIR}/docker-compose.yml"

cp "${SRC_DIR}/icon.png" "${STAGE_DIR}/icon.png"
cp -R "${SRC_DIR}/v-opentv" "${STAGE_DIR}/v-opentv"
chmod +x "${STAGE_DIR}/v-opentv/entrypoint.sh"

# --- verify the rendered package -------------------------------------------
text_files=(
  "${STAGE_DIR}/manifest.yml"
  "${STAGE_DIR}/configs.yml"
  "${STAGE_DIR}/routers.yml"
  "${STAGE_DIR}/docker-compose.yml"
  "${STAGE_DIR}/.env"
  "${readme_files[@]/#/${STAGE_DIR}/}"
)
for f in "${text_files[@]}"; do
  if grep -qE '__[A-Z0-9_]+__' "$f"; then
    die "unrendered placeholder in ${f#"${STAGE_DIR}/"}"
  fi
done

grep -qx "version: ${version}" "${STAGE_DIR}/manifest.yml" || die "manifest version mismatch"
grep -qx "  - name: amd-cpu" "${STAGE_DIR}/manifest.yml" || die "manifest is missing the amd-cpu profile"
grep -qx "  - name: arm-cpu" "${STAGE_DIR}/manifest.yml" || die "manifest is missing the arm-cpu profile"
while read -r profile; do
  found=0
  while IFS=',' read -r entry; do
    [[ "${entry}" == "profiles:${profile}" || "${entry}" == "${profile}" ]] && found=1
  done < <(grep -E '^    profiles: \[' "${STAGE_DIR}/docker-compose.yml" | tr -d '"[]' | tr -d ' ')
  [[ "${found}" == "1" ]] \
    || die "compose has no service for the ${profile} profile"
done < <(sed -n 's/^  - name: \(.*\)$/\1/p' "${STAGE_DIR}/manifest.yml")
grep -qx "require-profiles: true" "${STAGE_DIR}/manifest.yml" || die "manifest must require a profile"
grep -qx "  basePath: ${BASE_PATH}" "${STAGE_DIR}/manifest.yml" || die "unexpected frontend.basePath"
grep -qx '^oauth2:' "${STAGE_DIR}/manifest.yml" || die "manifest must declare the VOS OAuth2 client"
grep -qx "id: ${APP_ID}" "${STAGE_DIR}/manifest.yml" || die "manifest app id mismatch"

for image in "${amd_image}" "${arm_image}"; do
  grep -qFx "    image: ${image}" "${STAGE_DIR}/docker-compose.yml" \
    || die "compose image mismatch: expected ${image}"
done
if grep -qE '\$\{[A-Z0-9_]*_IMAGE\}' "${STAGE_DIR}/docker-compose.yml"; then
  die "unresolved image variable in docker-compose.yml"
fi
grep -q 'VOS_MODE: "true"' "${STAGE_DIR}/docker-compose.yml" || die "compose must set VOS_MODE=true"
grep -qF 'HeaderRegexp(`Sec-Fetch-Dest`, `document`)' "${STAGE_DIR}/docker-compose.yml" \
  || die "compose must redirect top-level document opens to the VOS hash route"
grep -qF "${ROUTER_HASH_PATH}" "${STAGE_DIR}/docker-compose.yml" \
  || die "compose redirect must target ${ROUTER_HASH_PATH}"
grep -q 'external: true' "${STAGE_DIR}/docker-compose.yml" || die "compose must join the external vos_default network"

grep -q '^router-type: flatten' "${STAGE_DIR}/routers.yml" \
  || die "routers.yml must declare router-type: flatten (single top-level sidebar entry with the app icon)"
grep -qE "^[[:space:]]*- id: ${ROUTER_PAGE_ID}$" "${STAGE_DIR}/routers.yml" \
  || die "routers.yml must declare page id ${ROUTER_PAGE_ID}"
grep -qF "iframe-src: \"${BASE_PATH}/?v=${version}" "${STAGE_DIR}/routers.yml" \
  || die "routers.yml iframe-src mismatch"
if grep -qE 'iframe-src:[[:space:]]*https?://' "${STAGE_DIR}/routers.yml"; then
  die "routers.yml iframe-src must be a same-origin /app path"
fi
grep -q 'entry-point:[[:space:]]*true' "${STAGE_DIR}/routers.yml" || die "routers.yml needs entry-point: true"
grep -q 'embed:[[:space:]]*true' "${STAGE_DIR}/routers.yml" || die "routers.yml needs embed: true"

head -c 8 "${STAGE_DIR}/icon.png" | grep -q $'\x89PNG' || die "icon.png is not a PNG"
[[ -x "${STAGE_DIR}/v-opentv/entrypoint.sh" ]] || die "entrypoint.sh is not executable"

# --- assemble the package ---------------------------------------------------
tar czf "${DIST_DIR}/app.tar.gz" -C "${STAGE_DIR}" \
  .env manifest.yml docker-compose.yml configs.yml routers.yml icon.png \
  "${readme_files[@]}" v-opentv
cp "${DIST_DIR}/app.tar.gz" "${PACKAGE_ROOT}/app.tar.gz"

package="${DIST_DIR}/${APP_NAME}_${version}_pull.tar"
tar cf "${package}" -C "${PACKAGE_ROOT}" app.tar.gz
[[ "$(tar tf "${package}" | wc -l | tr -d ' ')" == "1" ]] || die "outer tar must hold only app.tar.gz"

echo "package.sh: built ${package}"
echo "package.sh: amd image ${amd_image}"
echo "package.sh: arm image ${arm_image}"
