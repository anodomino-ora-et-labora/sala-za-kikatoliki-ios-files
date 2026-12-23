#!/bin/bash
# Taps through the app on a large iPhone (run.sh big) or on a small one, iPhone SE (run.sh small).
# Without a word it does both, one after the other.
# Needs the app built for the simulator in build/sim. Ends with an error when a check fails.
SMALL_TYPE=com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation
BIG=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; p=[x for k in sorted(d) if 'iOS' in k for x in d[k] if 'Pro' in x['name'] and x['name'].startswith('iPhone')]; print(p[-1]['udid'])")
[ "$1" = big ] || SMALL=$(xcrun simctl create small $SMALL_TYPE)
mkdir -p out
(cd tests/ios && xcodegen -q) || exit 1
FAILED=0
for D in "big:$BIG" "small:$SMALL"; do N=${D%%:*}; ID=${D#*:}
  if [ -n "$1" ] && [ "$1" != "$N" ]; then continue; fi
  if [ -z "$ID" ]; then echo "$N: no such iPhone here"; FAILED=1; continue; fi
  xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
  xcrun simctl install "$ID" build/sim/Build/Products/Debug-iphonesimulator/App.app || FAILED=1
  xcodebuild test -project tests/ios/TapTest.xcodeproj -scheme TapTests -destination "id=$ID" \
    -resultBundlePath "$N.xcresult" -parallel-testing-enabled NO > "out/$N.log" 2>&1 || FAILED=1
  echo "== $N"; grep -E 'CHECK|error:|Test Case.*(passed|failed)' "out/$N.log"
  grep -q 'TEST SUCCEEDED' "out/$N.log" || FAILED=1
  xcrun xcresulttool export attachments --path "$N.xcresult" --output-path "out/$N"
  xcrun simctl shutdown "$ID"
done
exit $FAILED
