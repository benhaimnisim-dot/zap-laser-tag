#!/bin/bash
# Copies the site into the app's folder and makes the Xcode project. Runs on a Mac.
set -uo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir www && (cd .. && git ls-files | grep -vE '^(android|ios|tests|\.github)/|\.md$|^\.(nojekyll|gitignore)$' | tar cf - -T -) | tar xf - -C www
command -v xcodegen >/dev/null || brew install -q xcodegen >/dev/null 2>&1; xcodegen -q || exit 1
