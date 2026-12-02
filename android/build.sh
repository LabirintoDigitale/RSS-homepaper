#!/usr/bin/env bash
# Builds the RSS Paper APK without Gradle, using the Android tools packaged by Debian/Ubuntu:
#
#   sudo apt install aapt apksigner zipalign dalvik-exchange openjdk-17-jdk-headless zip curl
#   ./build.sh
#
# The APK lands in build/RSSPaper-<version>.apk. android.jar (API 33) is downloaded once into
# build/ unless ANDROID_JAR points to one. The signing key is keystore/rsspaper.jks with its
# password in keystore/rsspaper.pass; both are created on the first build and are NOT in git.
# Keep them: an update installs over the old app only if it is signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"

# Version: from the environment, otherwise from the VERSION file ("<name> <code>").
read -r FILE_VERSION_NAME FILE_VERSION_CODE < VERSION
VERSION_NAME="${VERSION_NAME:-$FILE_VERSION_NAME}"
VERSION_CODE="${VERSION_CODE:-$FILE_VERSION_CODE}"
OUT=build
JAR="${ANDROID_JAR:-$OUT/android-33.jar}"
KS="${KEYSTORE:-keystore/rsspaper.jks}"
KS_PASS_FILE="${KEYSTORE_PASS_FILE:-keystore/rsspaper.pass}"

rm -rf "$OUT/classes" "$OUT/stage" "$OUT/res.zip" "$OUT"/*.apk "$OUT/classes.dex"
mkdir -p "$OUT/classes" "$OUT/stage/assets/web" "$(dirname "$KS")"

if [ ! -f "$JAR" ]; then
  echo "Downloading android.jar (API 33)…"
  curl -fsSL -o "$JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-33/android.jar
fi

# Web pages of the app, plus a copy of the card for when Home Assistant does not serve one.
cp assets/web/* "$OUT/stage/assets/web/"
cp ../rss-news-paper.js "$OUT/stage/assets/web/"

aapt2 compile --dir res -o "$OUT/res.zip"
aapt2 link -o "$OUT/unsigned.apk" -I "$JAR" \
  --manifest AndroidManifest.xml -A "$OUT/stage/assets" "$OUT/res.zip" \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME"

javac -source 8 -target 8 -bootclasspath "$JAR" -Xlint:-options -encoding UTF-8 \
  -d "$OUT/classes" $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && zip -q -j unsigned.apk classes.dex)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

if [ ! -f "$KS" ] && [ -n "${REQUIRE_KEYSTORE:-}" ]; then
  echo "Missing signing key $KS (in GitHub: secrets ANDROID_KEYSTORE_BASE64 and ANDROID_KEYSTORE_PASSWORD)" >&2
  exit 1
fi
if [ ! -f "$KS" ]; then
  echo "Creating a new signing key in $KS"
  head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' > "$KS_PASS_FILE"
  keytool -genkeypair -keystore "$KS" -storepass "$(cat "$KS_PASS_FILE")" -keypass "$(cat "$KS_PASS_FILE")" \
    -alias rsspaper -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=RSS Paper, O=LabirintoDigitale" >/dev/null 2>&1
fi
apksigner sign --ks "$KS" --ks-key-alias rsspaper --ks-pass "file:$KS_PASS_FILE" \
  --out "$OUT/RSSPaper-$VERSION_NAME.apk" "$OUT/aligned.apk"
apksigner verify "$OUT/RSSPaper-$VERSION_NAME.apk"
rm -f "$OUT/unsigned.apk" "$OUT/aligned.apk" "$OUT"/*.idsig
cp "$OUT/RSSPaper-$VERSION_NAME.apk" "$OUT/RSSPaper.apk"
echo "Built $OUT/RSSPaper-$VERSION_NAME.apk"
