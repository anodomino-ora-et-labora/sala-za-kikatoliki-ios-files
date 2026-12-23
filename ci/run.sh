set -e
APP=com.salazakikatoliki.oraetlabora
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; p=[x for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')]; q=[x for x in p if 'Pro' in x['name']] or p; print(q[-1]['udid'])")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" build/sim/Build/Products/Debug-iphonesimulator/App.app
cd ci/T; xcodegen -q
xcodebuild test -project TapTest.xcodeproj -scheme TapTests -destination "id=$ID" -resultBundlePath ../../r.xcresult -parallel-testing-enabled NO > ../../out/test.log 2>&1 || echo "xcodebuild failed"
cd ../..; grep -E 'RESULT|error:|passed|failed' out/test.log | sort -u | head -40
xcrun xcresulttool export attachments --path r.xcresult --output-path out/shots || true
