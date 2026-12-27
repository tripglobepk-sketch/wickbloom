#!/usr/bin/env bash
# Build the Wickbloom Android APK without Gradle: aapt2 + javac + d8 + zipalign + apksigner.
# Requirements: JDK 17 (JAVA_HOME or javac/keytool on PATH) and Android SDK
#   (ANDROID_HOME with platforms/android-34 and build-tools/34.0.0).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$ANDROID_HOME" ]; then echo "ERROR: set ANDROID_HOME (Android SDK path)" >&2; exit 1; fi
BT_VERSION="${BUILD_TOOLS_VERSION:-34.0.0}"
PLATFORM="${PLATFORM_VERSION:-android-34}"
BT="$ANDROID_HOME/build-tools/$BT_VERSION"
PLATFORM_JAR="$ANDROID_HOME/platforms/$PLATFORM/android.jar"
JAVA_BIN=""
if [ -n "${JAVA_HOME:-}" ]; then JAVA_BIN="$JAVA_HOME/bin/"; fi
for t in javac keytool; do
  command -v "${JAVA_BIN}${t}" >/dev/null 2>&1 || { echo "ERROR: ${t} not found (install JDK 17 and set JAVA_HOME)" >&2; exit 1; }
done
for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$PLATFORM_JAR"; do
  [ -e "$f" ] || { echo "ERROR: missing $f (install it with sdkmanager)" >&2; exit 1; }
done

VERSION="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$ROOT/android/AndroidManifest.xml" | head -1)"
BUILD="$ROOT/build/apk"
OUT_DIR="$ROOT/dist"
OUT="$OUT_DIR/Wickbloom-v${VERSION}.apk"
rm -rf "$BUILD"
mkdir -p "$BUILD/assets/www/assets/fonts" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$OUT_DIR"

echo "[1/7] Copy web game assets"
cp "$ROOT/index.html" "$BUILD/assets/www/"
cp -r "$ROOT/css" "$BUILD/assets/www/css"
cp -r "$ROOT/js" "$BUILD/assets/www/js"
cp "$ROOT/assets/menu-bg.jpg" "$BUILD/assets/www/assets/"
cp "$ROOT/assets/fonts/"*.ttf "$BUILD/assets/www/assets/fonts/"

echo "[2/7] Compile resources"
"$BT/aapt2" compile --dir "$ROOT/android/res" -o "$BUILD/res.zip"

echo "[3/7] Link resources and assets"
"$BT/aapt2" link -o "$BUILD/base.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$ROOT/android/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  -R "$BUILD/res.zip" \
  --java "$BUILD/gen" \
  --auto-add-overlay

echo "[4/7] Compile Java"
find "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
find "$ROOT/android/java" -name '*.java' >> "$BUILD/sources.txt"
"${JAVA_BIN}javac" -Xlint:-options -encoding UTF-8 -source 8 -target 8 \
  -bootclasspath "$PLATFORM_JAR" -classpath "$PLATFORM_JAR" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "[5/7] Convert to DEX"
find "$BUILD/classes" -name '*.class' > "$BUILD/classes.txt"
"$BT/d8" --release --min-api 24 --lib "$PLATFORM_JAR" --output "$BUILD/dex" @"$BUILD/classes.txt"
( cd "$BUILD/dex" && zip -q -u "$BUILD/base.apk" classes.dex )

echo "[6/7] Align"
"$BT/zipalign" -f -p 4 "$BUILD/base.apk" "$BUILD/aligned.apk"

echo "[7/7] Sign"
KEYSTORE="${KEYSTORE_FILE:-$ROOT/build/dev.keystore}"
if [ -z "${KEYSTORE_FILE:-}" ]; then
  echo "      using a generated development keystore (sideloading only — not for Google Play release)"
  mkdir -p "$(dirname "$KEYSTORE")"
  if [ ! -f "$KEYSTORE" ]; then
    "${JAVA_BIN}keytool" -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -alias wickbloom \
      -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass wickbloom -keypass wickbloom \
      -dname "CN=Wickbloom Dev, OU=Games, O=Wickbloom, L=Internet, C=US" >/dev/null 2>&1
  fi
fi
KEY_ALIAS="${KEY_ALIAS:-wickbloom}"
KS_PASS="${KEYSTORE_PASSWORD:-wickbloom}"
KEY_PASS="${KEY_PASSWORD:-$KS_PASS}"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KEY_PASS" \
  --out "$OUT" "$BUILD/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT" | head -n 4
rm -f "$OUT.idsig"
( cd "$OUT_DIR" && sha256sum "$(basename "$OUT")" > "$(basename "$OUT").sha256" )

echo
echo "APK: $OUT ($(du -h "$OUT" | cut -f1))"
"$BT/aapt2" dump badging "$OUT" | grep -E "^(package|sdkVersion|targetSdkVersion|application-label:|launchable-activity)" || true
