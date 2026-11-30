#!/bin/sh
set -eu

[ "${CONFIGURATION:-}" = Release ] || exit 0

manifest="$SRCROOT/App/public/version.json"
if [ -f "$manifest" ] && grep -q '"internalTools":false' "$manifest"; then
  exit 0
fi
if [ "${EASYCODEC_ALLOW_INTERNAL_ASSETS:-NO}" = YES ] &&
   [ -f "$manifest" ] && grep -q '"internalTools":true' "$manifest"; then
  exit 0
fi

echo "error: Release requires production assets. Run npm run ios, or explicitly allow internal assets for a TestFlight test archive." >&2
exit 1
