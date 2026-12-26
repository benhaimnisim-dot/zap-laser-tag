#!/bin/bash
# Installs zap.apk from the given folder on an Android emulator and leaves screenshots and the log beside it.
set -uo pipefail
export ANDROID_AVD_HOME=$HOME/.android/avd; mkdir -p "$ANDROID_AVD_HOME"
out=$1; image="system-images;android-34;google_apis;x86_64"; app=io.github.benhaimnisimdot.zap
bin=$(ls -d "$ANDROID_HOME"/cmdline-tools/*/bin | sort -V | tail -1); PATH="$bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
(yes 2>/dev/null || true) | sdkmanager --licenses >/dev/null 2>&1; sdkmanager emulator platform-tools "$image" >/dev/null || exit 1
echo no | avdmanager create avd -n zap -k "$image" -d pixel_6 --force || exit 1
# The emulator's own drawing without a graphics card can crash on a 3D page, so go through its ways of drawing until one holds.
look() { timeout 40 adb exec-out screencap -p > "$out/android-$1.png" && [ -s "$out/android-$1.png" ]; }
visit() { timeout 40 adb shell am start -W -a android.intent.action.VIEW -d "https://benhaimnisim-dot.github.io/zap-laser-tag/$1" -n "$app/zap.MainActivity" | grep Status; }
for gpu in "swangle_indirect -feature -Vulkan" "guest -feature -Vulkan" "swiftshader_indirect -feature -Vulkan"; do
  echo "== $gpu"
  emulator -avd zap -no-window -no-audio -no-boot-anim -no-snapshot -wipe-data -skin 480x1000 -camera-back emulated -memory 4096 -gpu $gpu >/tmp/emulator.txt 2>&1 & emu=$!
  if timeout 120 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' && timeout 60 adb install --no-incremental "$out/zap.apk"; then
    adb shell wm density 180; adb shell settings put secure immersive_mode_confirmations confirmed # a phone's proportions, without the first-time notice
    adb logcat -c; visit ""; sleep 20; look camera; visit arena/; sleep 40; look arena && break
  fi
  tail -5 /tmp/emulator.txt; kill -9 $emu; adb kill-server; sleep 2
done
echo "still running: $(timeout 20 adb shell pidof "$app")"
timeout 30 adb logcat -d | grep -E 'chromium|AndroidRuntime|FATAL' | tail -60
timeout 20 adb emu kill
