#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node bundle.mjs
tools=${BUILD_TOOLS:-${ANDROID_HOME:?}/build-tools/35.0.0}
android=${ANDROID_JAR:-${ANDROID_HOME:?}/platforms/android-35/android.jar}
out=$(mktemp -d "$PWD/build/apk-XXXXXXXX")
mkdir -p "$out/classes" "$out/dex"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$android:$tools/core-lambda-stubs.jar" -d "$out/classes" android/MainActivity.java
"$tools/d8" --min-api 26 --lib "$android" --output "$out/dex" "$out"/classes/io/github/demetri3/superbench/*.class
"$tools/aapt2" compile --dir android/res -o "$out/res.zip"
"$tools/aapt2" link -o "$out/app.apk" -I "$android" --manifest android/AndroidManifest.xml -A build/assets "$out/res.zip"
(cd "$out/dex"; zip -q ../app.apk classes.dex)
"$tools/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
# Local test key, kept out of the checkout and artifacts. Do not use for a store release.
key=${ANDROID_TEST_KEY:-$HOME/.android/superbench-test.jks}
if [[ ! -f "$key" ]]; then
  mkdir -p "$(dirname "$key")"
  (umask 077; keytool -genkeypair -keystore "$key" -alias superbench-test -keyalg RSA -keysize 3072 -validity 3650 -storepass android -keypass android -dname "CN=SuperBench Development Test")
fi
apk=build/SuperBench-Android-test.apk
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose "$apk"
