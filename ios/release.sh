#!/bin/bash
# Builds a signed app and uploads it to TestFlight. Runs on a Mac. Needs an App Store Connect key:
# ASC_KEY (the text of the .p8 file), ASC_KEY_ID, ASC_ISSUER, and APPLE_TEAM (the ten-character team id).
set -euo pipefail
: "${ASC_KEY:?}" "${ASC_KEY_ID:?}" "${ASC_ISSUER:?}" "${APPLE_TEAM:?}"
cd "$(dirname "$0")"; bash prepare.sh
w=$(mktemp -d); trap 'rm -rf "$w"' EXIT; umask 077; printf '%s\n' "$ASC_KEY" > "$w/key.p8"
auth=(-allowProvisioningUpdates -authenticationKeyPath "$w/key.p8" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER")
xcodebuild -project ZAP.xcodeproj -scheme ZAP -configuration Release -destination 'generic/platform=iOS' -archivePath "$w/ZAP.xcarchive" DEVELOPMENT_TEAM="$APPLE_TEAM" CODE_SIGN_STYLE=Automatic CURRENT_PROJECT_VERSION="$(date -u +%Y%m%d%H%M)" "${auth[@]}" -quiet archive
cat > "$w/options.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>upload</string><key>teamID</key><string>$APPLE_TEAM</string><key>signingStyle</key><string>automatic</string></dict></plist>
P
xcodebuild -exportArchive -archivePath "$w/ZAP.xcarchive" -exportOptionsPlist "$w/options.plist" -exportPath "$w/out" "${auth[@]}"
