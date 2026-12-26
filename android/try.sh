#!/bin/bash
# Installs zap.apk from the given folder on an Android emulator and leaves screenshots and the log beside it.
set -uo pipefail
export ANDROID_AVD_HOME=$HOME/.android/avd; mkdir -p "$ANDROID_AVD_HOME"
out=$1; image="system-images;android-34;google_apis;x86_64"; app=io.github.benhaimnisimdot.zap
bin=$(ls -d "$ANDROID_HOME"/cmdline-tools/*/bin | sort -V | tail -1); PATH="$bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
(yes 2>/dev/null || true) | sdkmanager --licenses >/dev/null 2>&1; sdkmanager emulator platform-tools "$image" >/dev/null || exit 1
echo no | avdmanager create avd -n zap -k "$image" -d pixel_6 --force || exit 1
emulator -avd zap -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back emulated -memory 4096 >/tmp/emulator.txt 2>&1 &
timeout 240 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { tail -20 /tmp/emulator.txt; exit 1; }
adb install "$out/zap.apk" || exit 1
adb logcat -c; adb shell wm size 540x1140; adb shell wm density 210 # the emulator draws without a graphics card, so give it fewer pixels
look() { timeout 60 adb exec-out screencap -p > "$out/android-$1.png" || echo "no picture of $1"; }
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d https://benhaimnisim-dot.github.io/zap-laser-tag/ -n "$app/zap.MainActivity"; sleep 25; look camera
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d https://benhaimnisim-dot.github.io/zap-laser-tag/arena/ -n "$app/zap.MainActivity"; sleep 45; look arena
echo "still running: $(timeout 20 adb shell pidof "$app")"
timeout 30 adb logcat -d | grep -E 'chromium|AndroidRuntime|FATAL' | tail -60
timeout 20 adb emu kill
