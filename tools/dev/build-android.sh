#!/usr/bin/env bash
# Linux/macOS equivalent of tools/dev/build-android.ps1.
#
# Web build + cap sync + Gradle assemble for the chosen variant.
# The Capacitor variant (transport policy, see docs/android.md) is selected ONLY through
# the CAPACITOR_VARIANT env consumed by capacitor.config.ts during `cap sync`:
#   debug   -> androidScheme http, WebView debugging on, cleartext via debug source set
#   release -> default https://localhost origin, no cleartext, wss-only
#
# Usage (from repo root):
#   bash tools/dev/build-android.sh --variant debug
#   bash tools/dev/build-android.sh --variant release
#   bash tools/dev/build-android.sh --variant debug --sync-only
#   bash tools/dev/build-android.sh --variant debug --skip-web-build
#   bash tools/dev/build-android.sh --variant release --bundle

set -euo pipefail

VARIANT="debug"
SKIP_WEB_BUILD=0
SYNC_ONLY=0
BUNDLE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --variant|-v)
      VARIANT="${2:-}"
      shift 2
      ;;
    --skip-web-build)
      SKIP_WEB_BUILD=1
      shift
      ;;
    --sync-only)
      SYNC_ONLY=1
      shift
      ;;
    --bundle)
      BUNDLE=1
      shift
      ;;
    -h|--help)
      sed -n '2,15p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

if [[ "$VARIANT" != "debug" && "$VARIANT" != "release" ]]; then
  echo "Invalid variant: $VARIANT (expected debug or release)" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

# Resolve Android SDK location if not already set in the environment.
if [[ -z "${ANDROID_HOME:-}" ]]; then
  if [[ -n "${ANDROID_SDK_ROOT:-}" ]]; then
    export ANDROID_HOME="$ANDROID_SDK_ROOT"
  elif [[ -d "$HOME/Android/Sdk" ]]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  fi
fi
if [[ -n "${ANDROID_HOME:-}" ]]; then
  export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
  export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
fi

# google-services.json is git-ignored; the Gradle google-services plugin applies only when the
# copy next to build.gradle exists. Its source is secrets/ (or GOOGLE_SERVICES_JSON_PATH in .env.local).
GOOGLE_SERVICES_TARGET="apps/mobile/android/app/google-services.json"
GOOGLE_SERVICES_SOURCE="secrets/google-services.json"
if [[ ! -f "$GOOGLE_SERVICES_SOURCE" && -f ".env.local" ]]; then
  env_line="$(grep -E '^GOOGLE_SERVICES_JSON_PATH=.+' .env.local | head -n 1 || true)"
  if [[ -n "$env_line" ]]; then
    GOOGLE_SERVICES_SOURCE="${env_line#GOOGLE_SERVICES_JSON_PATH=}"
    GOOGLE_SERVICES_SOURCE="${GOOGLE_SERVICES_SOURCE%\"}"
    GOOGLE_SERVICES_SOURCE="${GOOGLE_SERVICES_SOURCE#\"}"
  fi
fi
if [[ -f "$GOOGLE_SERVICES_SOURCE" ]]; then
  cp -f "$GOOGLE_SERVICES_SOURCE" "$GOOGLE_SERVICES_TARGET"
else
  echo "WARN: no google-services.json in secrets/; building without Firebase (push will not work)"
  rm -f "$GOOGLE_SERVICES_TARGET"
fi

if [[ "$SKIP_WEB_BUILD" -eq 0 ]]; then
  VITE_DROID_BUILD="$VARIANT" npm run build -w @droidmobile/mobile
fi

(
  cd apps/mobile
  CAPACITOR_VARIANT="$VARIANT" npx cap sync android
)

if [[ "$SYNC_ONLY" -eq 1 ]]; then
  exit 0
fi

BUILD_TYPE="$(tr '[:lower:]' '[:upper:]' <<< "${VARIANT:0:1}")${VARIANT:1}"
TASKS=("assemble${BUILD_TYPE}")
if [[ "$BUNDLE" -eq 1 ]]; then
  TASKS+=("bundle${BUILD_TYPE}")
fi

(
  cd apps/mobile/android
  chmod +x ./gradlew
  ./gradlew "${TASKS[@]}" --no-daemon -Pkotlin.compiler.execution.strategy=in-process
)

APK="apps/mobile/android/app/build/outputs/apk/${VARIANT}/app-${VARIANT}.apk"
APP_VERSION="$(node -p "require('./apps/mobile/package.json').version")"
mkdir -p dist
DIST_APK="dist/droid-mobile-${APP_VERSION}-${VARIANT}.apk"
cp -f "$APK" "$DIST_APK"
echo "android ${VARIANT} build OK: ${DIST_APK}"
echo "  (gradle output: ${APK})"
if [[ "$VARIANT" == "release" && "$BUNDLE" -eq 1 ]]; then
  AAB="apps/mobile/android/app/build/outputs/bundle/release/app-release.aab"
  DIST_AAB="dist/droid-mobile-${APP_VERSION}-release.aab"
  cp -f "$AAB" "$DIST_AAB"
  echo "bundle: ${DIST_AAB}"
fi
