#!/usr/bin/env bash
# Build and push the four recipes images to Docker Hub for the GCE deployment.
#
# Mirrors the build contexts in the repo's Taskfiles, but always targets
# linux/amd64 (the e2-medium VM is x86_64) via buildx — important when building
# on an Apple Silicon / arm64 Mac.
#
# Usage:
#   ./scripts/push-images.sh [TAG]
#
#   TAG defaults to "latest". If a non-"latest" TAG is given (e.g. a version),
#   the images are ALSO pushed as :latest, matching `task release:images`.
#
# Environment overrides:
#   DOCKER_USER   Docker Hub namespace            (default: juancavallotti)
#   PLATFORM      target platform(s) for buildx   (default: linux/amd64)
#
# Prerequisite: `docker login` first.
set -euo pipefail

# Run from the repo root regardless of where the script is invoked.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DOCKER_USER="${DOCKER_USER:-juancavallotti}"
PLATFORM="${PLATFORM:-linux/amd64}"
TAG="${1:-latest}"

IMAGE_DB="$DOCKER_USER/recipes-db"
IMAGE_API="$DOCKER_USER/recipes-api"
IMAGE_AGENT="$DOCKER_USER/recipes-agent"
IMAGE_WEB="$DOCKER_USER/recipes-web"

# Build the -t flag list: always :TAG, plus :latest when TAG isn't already latest.
tags_for() {
  local image="$1"
  printf -- '-t %s:%s ' "$image" "$TAG"
  if [ "$TAG" != "latest" ]; then
    printf -- '-t %s:%s ' "$image" "latest"
  fi
}

# build_push <image> <dockerfile> <context>
build_push() {
  local image="$1" dockerfile="$2" context="$3"
  echo ">> Building and pushing $image:$TAG ($PLATFORM)"
  # shellcheck disable=SC2046
  docker buildx build \
    --platform "$PLATFORM" \
    $(tags_for "$image") \
    -f "$dockerfile" \
    --push \
    "$context"
}

echo "Pushing recipes images to Docker Hub namespace '$DOCKER_USER' (tag: $TAG)"

# Contexts/Dockerfiles match the per-module Taskfiles. The agent image needs the
# repo root as its build context (it compiles agent + backend/cli).
build_push "$IMAGE_DB"    "database/Dockerfile" "database"
build_push "$IMAGE_API"   "backend/Dockerfile"  "backend"
build_push "$IMAGE_AGENT" "agent/Dockerfile"    "."
build_push "$IMAGE_WEB"   "web/Dockerfile"      "web"

echo "Done. Pushed:"
echo "  $IMAGE_DB:$TAG"
echo "  $IMAGE_API:$TAG"
echo "  $IMAGE_AGENT:$TAG"
echo "  $IMAGE_WEB:$TAG"
[ "$TAG" != "latest" ] && echo "  (and each also as :latest)"
