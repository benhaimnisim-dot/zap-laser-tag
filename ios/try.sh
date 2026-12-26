#!/bin/bash
# Builds the iPhone app without signing, opens it on a simulator and leaves screenshots in the given folder. Runs on a Mac.
set -uo pipefail
out=$1; cd "$(dirname "$0")"; app=io.github.benhaimnisimdot.zap
rm -rf www && mkdir www && (cd .. && git ls-files | grep -vE '^(android|ios|tests|\.github)/|\.md$|^\.(nojekyll|gitignore)$' | tar cf - -T -) | tar xf - -C www
command -v xcodegen >/dev/null || brew install -q xcodegen >/dev/null 2>&1; xcodegen -q || exit 1
xcodebuild -version
xcodebuild -project ZAP.xcodeproj -scheme ZAP -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/build CODE_SIGNING_ALLOWED=NO build 2>&1 | grep -E 'error:|warning:.*swift|BUILD' | head -40
built=/tmp/build/Build/Products/Debug-iphonesimulator/ZAP.app; [ -d "$built" ] || exit 1
id=$(xcrun simctl list devices available | grep -E 'iPhone 1[67] Pro Max' | head -1 | grep -oE '[0-9A-F-]{36}'); [ -n "$id" ] || id=$(xcrun simctl list devices available | grep -m1 iPhone | grep -oE '[0-9A-F-]{36}')
xcrun simctl bootstatus "$id" -b >/dev/null; xcrun simctl install "$id" "$built" || exit 1
for page in index arena; do # the camera game first: it is lighter, and the simulator is slow in its first minutes
  xcrun simctl launch --terminate-running-process "$id" "$app" -page "$([ $page = arena ] && echo arena/index.html || echo index.html)"
  sleep $([ $page = arena ] && echo 75 || echo 35); xcrun simctl io "$id" screenshot "$out/iphone-$page.png" 2>/dev/null
done
xcrun simctl spawn "$id" log show --last 5m --style compact --predicate 'process == "ZAP" AND eventMessage CONTAINS "zap "' | tee /tmp/zap.log | cut -c1-500
grep -q 'zap report: \[.*arena' /tmp/zap.log
