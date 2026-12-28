#!/usr/bin/env bash
set -euo pipefail

if [[ -n "${JAVA_HOME:-}" ]]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi

ANDROID_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$ANDROID_DIR/.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BUILD_TOOLS="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
BUILD="$ANDROID_DIR/build"
DIST="$ROOT_DIR/dist"

if [[ ! -f "$PLATFORM" || ! -x "$BUILD_TOOLS/aapt2" ]]; then
  echo "Set ANDROID_HOME to an SDK with platforms;android-34 and build-tools;34.0.0." >&2
  exit 1
fi

rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/dex" "$BUILD/apk" "$DIST"
find "$ANDROID_DIR/src" -name '*.java' -print > "$BUILD/sources.txt"
javac -source 8 -target 8 -encoding UTF-8 -cp "$PLATFORM" -d "$BUILD/classes" @"$BUILD/sources.txt"
jar cf "$BUILD/classes.jar" -C "$BUILD/classes" .
"$BUILD_TOOLS/d8" --lib "$PLATFORM" --min-api 23 --output "$BUILD/dex" "$BUILD/classes.jar"
"$BUILD_TOOLS/aapt2" compile --dir "$ANDROID_DIR/res" -o "$BUILD/compiled-resources.zip"
"$BUILD_TOOLS/aapt2" link -o "$BUILD/base.apk" -I "$PLATFORM" --manifest "$ANDROID_DIR/AndroidManifest.xml" -R "$BUILD/compiled-resources.zip" --auto-add-overlay --min-sdk-version 23 --target-sdk-version 34 --version-code 2 --version-name 1.0.1
cp "$BUILD/base.apk" "$BUILD/unsigned.apk"
cp -R "$ANDROID_DIR/assets" "$BUILD/apk/assets"
cp "$BUILD/dex/classes.dex" "$BUILD/apk/classes.dex"
(
  cd "$BUILD/apk"
  zip -q -r "$BUILD/unsigned.apk" assets classes.dex
)
"$BUILD_TOOLS/zipalign" -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"
KEYSTORE="$ROOT_DIR/.depth-debug.keystore"
if [[ ! -f "$KEYSTORE" ]]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android -alias depth -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Depth Debug, OU=Depth, O=Depth, L=Local, ST=Local, C=US" >/dev/null 2>&1
fi
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android --v4-signing-enabled false --out "$DIST/Depth.apk" "$BUILD/aligned.apk"
"$BUILD_TOOLS/zipalign" -c 4 "$DIST/Depth.apk"
"$BUILD_TOOLS/apksigner" verify --verbose "$DIST/Depth.apk"
"$BUILD_TOOLS/aapt2" dump badging "$DIST/Depth.apk" | head -5
printf '\nAPK: %s\n' "$DIST/Depth.apk"
