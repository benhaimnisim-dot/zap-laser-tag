#!/bin/bash
# Packs the site into an Android app. Needs the Android SDK (ANDROID_HOME) and Java. Usage: build.sh out.apk
# Signed with KEYSTORE/KEYPASS when given, otherwise with a throwaway key, good only for tests.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); root=$(dirname "$here"); out=$(realpath -m "$1"); w=$(mktemp -d)
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); jar=$(ls "$ANDROID_HOME"/platforms/android-3[4-6]/android.jar | sort -V | tail -1)
mkdir -p "$w"/{assets/www,classes,dex}
(cd "$root" && git ls-files | grep -vE '^(android|ios|tests|\.github)/|\.md$|^\.nojekyll$' | tar cf - -T - | tar xf - -C "$w/assets/www")
"$tools/aapt2" compile --dir "$here/res" -o "$w/res.zip"
"$tools/aapt2" link -I "$jar" --manifest "$here/AndroidManifest.xml" --min-sdk-version 28 --target-sdk-version 34 -A "$w/assets" -o "$w/base.apk" "$w/res.zip"
javac -nowarn -source 8 -target 8 -classpath "$jar" -d "$w/classes" "$here"/src/zap/*.java
"$tools/d8" --release --min-api 28 --lib "$jar" --output "$w/dex" $(find "$w/classes" -name '*.class')
(cd "$w/dex" && zip -q "$w/base.apk" classes.dex); "$tools/zipalign" -f 4 "$w/base.apk" "$w/aligned.apk"
if [ -z "${KEYSTORE:-}" ]; then export KEYPASS; KEYSTORE=$w/test.jks; KEYPASS=testtest; keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYPASS" -alias zap -keyalg RSA -validity 9000 -dname CN=test >/dev/null 2>&1; fi
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$out" "$w/aligned.apk"; rm -rf "$w"; ls -la "$out"
