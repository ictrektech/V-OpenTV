#!/usr/bin/env bash
# Bump ictrek.app/VERSION, commit it, create the VOS CI trigger tag and push both.
#
# Usage:
#   ./ictrek.app/scripts/update_version.sh [patch|minor|major] [--dry-run]
#   ./ictrek.app/scripts/update_version.sh X.Y.Z [--dry-run]
#
# Auto-bump skips any version whose trigger tag (vos-v-opentv-vX.Y.Z) or public tag
# (vX.Y.Z) already exists locally or on origin (e.g. inherited upstream tags).
set -euo pipefail

APP_LABEL="v-opentv"
TAG_PREFIX="vos-v-opentv-v"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION_FILE="$APP_DIR/VERSION"

usage() { sed -n '2,10p' "$0"; }

part="patch"
explicit=""
dry_run=0
for arg in "$@"; do
  case "$arg" in
    -h|--help) usage; exit 0 ;;
    --dry-run) dry_run=1 ;;
    patch|minor|major)
      if [[ -n "$explicit" || "$part" != "patch" || "${arg_seen:-0}" == "1" ]]; then
        usage >&2; exit 1
      fi
      part="$arg"; arg_seen=1 ;;
    *)
      if [[ "$arg" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ && -z "$explicit" ]]; then
        explicit="$arg"
      else
        usage >&2; exit 1
      fi ;;
  esac
done

ROOT="$(git -C "$APP_DIR" rev-parse --show-toplevel)"
cd "$ROOT"

if [[ "$dry_run" -eq 0 ]]; then
  [[ -z "$(git status --porcelain)" ]] || { echo "Commit all code changes before releasing." >&2; exit 1; }
  branch="$(git branch --show-current)"
  [[ -n "$branch" ]] || { echo "Release requires a named branch." >&2; exit 1; }
else
  branch="$(git branch --show-current || true)"
fi

current="$(tr -d '[:space:]' < "$VERSION_FILE")"
[[ "$current" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || { echo "Invalid VERSION: $current" >&2; exit 1; }

IFS=. read -r major minor patch <<< "$current"
bump() {
  case "$1" in
    patch) patch=$((patch + 1)) ;;
    minor) minor=$((minor + 1)); patch=0 ;;
    major) major=$((major + 1)); minor=0; patch=0 ;;
  esac
}
bump "$part"
version="$major.$minor.$patch"

if [[ -n "$explicit" ]]; then
  version="$explicit"
  tag="${TAG_PREFIX}${version}"
  public_tag="v${version}"
fi

# Fetch remote tag list once; network/auth failure must not be treated as absent tags.
remote_tags="$(git ls-remote --tags origin)" || { echo "Cannot verify remote release tags on origin." >&2; exit 1; }
tag_exists() {
  local t="$1"
  git rev-parse -q --verify "refs/tags/$t" >/dev/null 2>&1 && return 0
  printf '%s\n' "$remote_tags" | awk -v ref="refs/tags/$t" '$2==ref {found=1} END {exit !found}'
}

skipped=0
while tag_exists "${TAG_PREFIX}${version}" || tag_exists "v${version}"; do
  if [[ -n "$explicit" ]]; then
    echo "Version $version already has tag v${version} or ${TAG_PREFIX}${version} (local or origin)." >&2
    exit 1
  fi
  bump "$part"
  version="$major.$minor.$patch"
  skipped=$((skipped + 1))
done

if [[ "$skipped" -gt 0 ]]; then
  echo "Skipped $skipped already-tagged version(s); next available version: $version"
else
  echo "Next version: $version"
fi
echo "Trigger tag: ${TAG_PREFIX}${version} -> GitHub release v${version}"

if [[ "$dry_run" -eq 1 ]]; then
  echo "Dry run: nothing written, committed, or pushed."
  exit 0
fi

printf '%s\n' "$version" > "$VERSION_FILE"
git add "$VERSION_FILE"
git commit -m "chore: release VOS ${APP_LABEL} ${version}"
git tag "${TAG_PREFIX}${version}"
git push --atomic origin "$branch" "${TAG_PREFIX}${version}" || {
  echo "Push failed; retain the prepared commit/tag and retry that push, without bumping again." >&2
  exit 1
}
echo "Pushed ${TAG_PREFIX}${version}; check GitHub Actions and release v${version} for publication results."
