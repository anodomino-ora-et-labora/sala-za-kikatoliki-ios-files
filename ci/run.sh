APP=com.salazakikatoliki.oraetlabora
BIG=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; p=[x for k in sorted(d) if 'iOS' in k for x in d[k] if 'Pro' in x['name'] and x['name'].startswith('iPhone')]; print(p[-1]['udid'])")
SE=$(xcrun simctl create small com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation) || echo "no SE"
(cd ci/T && xcodegen -q)
for D in big:$BIG small:$SE; do N=${D%%:*}; ID=${D#*:}; [ -n "$ID" ] || continue
  xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
  xcrun simctl install "$ID" build/sim/Build/Products/Debug-iphonesimulator/App.app
  xcodebuild test -project ci/T/TapTest.xcodeproj -scheme TapTests -destination "id=$ID" -resultBundlePath $N.xcresult -parallel-testing-enabled NO > out/$N.log 2>&1 || echo "$N: xcodebuild failed"
  echo "== $N"; grep -E 'RESULT|error:| passed| failed' out/$N.log
  xcrun xcresulttool export attachments --path $N.xcresult --output-path out/$N
  xcrun simctl shutdown "$ID"
done
