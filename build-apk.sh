#!/usr/bin/env bash
# Spot Showdown - Linux counterpart of build-apk.ps1.
# Uses only the Android SDK command line tools + JDK. No Gradle required.
#
#   ./build-apk.sh            signed release -> dist/SpotShowdown-<version>.apk
#   ./build-apk.sh --unsigned unsigned       -> dist/SpotShowdown-<version>-unsigned.apk
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID="$ROOT/android"
WEB="$ROOT/web"
BUILD="$ROOT/build"
DIST="$ROOT/dist"
UNSIGNED=0
[[ "${1:-}" == "--unsigned" || "${1:-}" == "-Unsigned" ]] && UNSIGNED=1

SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
BUILD_TOOLS="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34"
ANDROID_JAR="$PLATFORM/android.jar"

JAVA_HOME="${JAVA_HOME:-$HOME/.jdks/jbr-21.0.11}"
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"
JAVAC="$JAVA_HOME/bin/javac"
KEYTOOL="$JAVA_HOME/bin/keytool"

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"

APP_NAME="SpotShowdown"
MANIFEST="$ANDROID/AndroidManifest.xml"
VERSION="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$MANIFEST" | head -1)"
VERSION_CODE="$(sed -n 's/.*android:versionCode="\([^"]*\)".*/\1/p' "$MANIFEST" | head -1)"
[[ -n "$VERSION" && -n "$VERSION_CODE" ]] || { echo "ERROR: manifest versionName/versionCode must be set"; exit 1; }
APK_NAME="$APP_NAME-$VERSION.apk"
KEYSTORE="$ROOT/keystore/spotshowdown.jks"
KS_ALIAS="spotshowdown"

step() { echo; echo "==> $*"; }
fail() { echo "ERROR: $*" >&2; exit 1; }

for tool in "$AAPT2" "$ANDROID_JAR" "$JAVAC" "$D8" "$ZIPALIGN"; do
  [[ -e "$tool" ]] || fail "missing tool: $tool"
done
[[ -d "$WEB" ]] || fail "missing web source: $WEB"
if [[ $UNSIGNED -eq 0 ]]; then
  for tool in "$APKSIGNER" "$KEYTOOL"; do [[ -e "$tool" ]] || fail "missing tool: $tool"; done
fi
command -v python3 >/dev/null || fail "python3 is required"

# ---------------------------------------------------------------- clean
step "Cleaning build output"
rm -rf "$BUILD"
mkdir -p "$BUILD" "$DIST"

# ---------------------------------------------------------------- assets
step "Staging web assets"
ASSETS="$BUILD/assets"
WWW="$ASSETS/www"
mkdir -p "$WWW"
cp -R "$WEB/." "$WWW/"
[[ -f "$WWW/index.html" ]] || fail "index.html missing from staged assets"
printf 'window.SS_VERSION = { name: "%s", code: %s };\n' "$VERSION" "$VERSION_CODE" > "$WWW/version.js"
grep -q "$VERSION" "$WWW/version.js" || fail "version.js was not generated correctly"
if [[ -n "${SPOT_RELAY_URL:-}" ]]; then
  [[ "$SPOT_RELAY_URL" =~ ^wss://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~/-]*)?$ ]] \
    || fail "SPOT_RELAY_URL must look like wss://host[:port][/path]"
  printf 'window.SPOTSHOWDOWN_MULTIPLAYER_URL = "%s";\n' "$SPOT_RELAY_URL" > "$WWW/multiplayer-config.js"
  echo "    relay URL baked in: $SPOT_RELAY_URL"
fi
echo "    $(find "$WWW" -type f | wc -l) web files staged"

# ---------------------------------------------------------------- resources
step "Compiling resources (aapt2 compile)"
RES_ZIP="$BUILD/resources.zip"
"$AAPT2" compile --dir "$ANDROID/res" -o "$RES_ZIP" || fail "aapt2 compile failed"

step "Linking resources (aapt2 link)"
GEN_DIR="$BUILD/gen"
mkdir -p "$GEN_DIR"
BASE_APK="$BUILD/base.apk"
"$AAPT2" link \
  -o "$BASE_APK" \
  -I "$ANDROID_JAR" \
  --manifest "$MANIFEST" \
  -A "$ASSETS" \
  --java "$GEN_DIR" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION" \
  "$RES_ZIP" || fail "aapt2 link failed"
echo "    base.apk $(stat -c%s "$BASE_APK") bytes"

# ---------------------------------------------------------------- java
step "Compiling Java sources"
CLASSES="$BUILD/classes"
mkdir -p "$CLASSES"
mapfile -t JAVA_FILES < <(find "$ANDROID/src" "$GEN_DIR" -name '*.java' -type f)
[[ ${#JAVA_FILES[@]} -gt 0 ]] || fail "no Java sources found"
echo "    ${#JAVA_FILES[@]} source files"
"$JAVAC" --release 8 -classpath "$ANDROID_JAR" -encoding UTF-8 -nowarn \
  -d "$CLASSES" "${JAVA_FILES[@]}" || fail "javac failed"

# d8 crashes on the empty-name MethodParameters attribute JDK 21 writes onto
# synthetic inner-class constructors, so drop that metadata before dexing.
STRIP="$ROOT/tools/strip_method_parameters.py"
[[ -f "$STRIP" ]] || fail "missing $STRIP"
python3 "$STRIP" "$CLASSES" || fail "failed to strip MethodParameters"

# ---------------------------------------------------------------- dex
step "Dexing (d8)"
DEX_DIR="$BUILD/dex"
mkdir -p "$DEX_DIR"
mapfile -t CLASS_FILES < <(find "$CLASSES" -name '*.class' -type f)
[[ ${#CLASS_FILES[@]} -gt 0 ]] || fail "no class files produced"
"$D8" --min-api 26 --release --lib "$ANDROID_JAR" --output "$DEX_DIR" "${CLASS_FILES[@]}" || fail "d8 failed"
DEX_FILE="$DEX_DIR/classes.dex"
[[ -f "$DEX_FILE" ]] || fail "d8 produced no classes.dex"
echo "    classes.dex $(stat -c%s "$DEX_FILE") bytes"

# ---------------------------------------------------------------- package
step "Packaging classes.dex into the APK"
UNSIGNED_APK="$BUILD/unsigned.apk"
cp "$BASE_APK" "$UNSIGNED_APK"
python3 - "$UNSIGNED_APK" "$DEX_FILE" <<'PY' || fail "failed to add classes.dex"
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
print("classes.dex added")
PY

# ---------------------------------------------------------------- align
step "Aligning (zipalign)"
ALIGNED_APK="$BUILD/aligned.apk"
"$ZIPALIGN" -f -p 4 "$UNSIGNED_APK" "$ALIGNED_APK" || fail "zipalign failed"

if [[ $UNSIGNED -eq 1 ]]; then
  FINAL_APK="$DIST/$APP_NAME-$VERSION-unsigned.apk"
  cp "$ALIGNED_APK" "$FINAL_APK"
  step "Checking unsigned APK alignment"
  "$ZIPALIGN" -c -p 4 "$FINAL_APK" || fail "zipalign check failed"
else
  step "Preparing signing key"
  mkdir -p "$(dirname "$KEYSTORE")"
  KS_PASS="${SPOTSHOWDOWN_KEYSTORE_PASSWORD:-}"
  if [[ -z "$KS_PASS" && -f "$ROOT/keystore/KEYSTORE_PASSWORD.txt" ]]; then
    KS_PASS="$(cat "$ROOT/keystore/KEYSTORE_PASSWORD.txt")"
  fi
  if [[ ! -f "$KEYSTORE" ]]; then
    if [[ -z "$KS_PASS" ]]; then
      KS_PASS="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
    fi
    "$KEYTOOL" -genkeypair -keystore "$KEYSTORE" -storetype JKS -alias "$KS_ALIAS" \
      -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass "$KS_PASS" -keypass "$KS_PASS" \
      -dname "CN=Spot Showdown, OU=Games, O=Spot Showdown, L=Offline, S=Offline, C=US" \
      || fail "keytool failed"
    printf '%s\n' "$KS_PASS" > "$ROOT/keystore/KEYSTORE_PASSWORD.txt"
    chmod 600 "$KEYSTORE" "$ROOT/keystore/KEYSTORE_PASSWORD.txt"
    echo "    new keystore created"
  else
    [[ -n "$KS_PASS" ]] || fail "set SPOTSHOWDOWN_KEYSTORE_PASSWORD (or keystore/KEYSTORE_PASSWORD.txt)"
    echo "    reusing existing keystore"
  fi

  step "Signing APK (apksigner)"
  FINAL_APK="$DIST/$APK_NAME"
  rm -f "$FINAL_APK"
  "$APKSIGNER" sign \
    --ks "$KEYSTORE" \
    --ks-key-alias "$KS_ALIAS" \
    --ks-pass "pass:$KS_PASS" \
    --key-pass "pass:$KS_PASS" \
    --v1-signing-enabled true \
    --v2-signing-enabled true \
    --v3-signing-enabled true \
    --out "$FINAL_APK" \
    "$ALIGNED_APK" || fail "apksigner sign failed"

  step "Verifying signature"
  "$APKSIGNER" verify --verbose --print-certs "$FINAL_APK" || fail "apksigner verify failed"
fi

step "APK summary"
"$AAPT2" dump badging "$FINAL_APK" | grep -E '^package:|^application-label|^sdkVersion|^targetSdkVersion|launchable-activity|uses-permission' || true
echo
echo "    $FINAL_APK"
echo "    $(stat -c%s "$FINAL_APK") bytes"
