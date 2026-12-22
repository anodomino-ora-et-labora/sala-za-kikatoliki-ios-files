#!/bin/bash
# Opens the app on a simulated iPhone and saves pictures of its main pages in out/
set -e
APP=com.salazakikatoliki.oraetlabora
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; p=[x for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')]; q=[x for x in p if 'Pro' in x['name']] or p; print(q[-1]['udid']); print(q[-1]['name'], file=sys.stderr)")
xcrun simctl boot "$ID"
xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" build/sim/Build/Products/Debug-iphonesimulator/App.app
page() {  # name, script to run in the app
  xcrun simctl terminate "$ID" $APP 2>/dev/null || true
  xcrun simctl launch "$ID" $APP -openPage "$2" > /dev/null
  sleep "${3:-12}"
  xcrun simctl io "$ID" screenshot "out/$1.png" > /dev/null 2>&1
}
page 1-welcome "0" 20
page 2-typing "document.getElementById('userNameInput').focus()"
xcrun simctl terminate "$ID" $APP || true
xcrun simctl launch "$ID" $APP -openPage "const L=document.createElement('div');L.style.cssText='position:fixed;top:70px;left:4px;z-index:999;font:11px monospace;color:red';document.body.append(L);const k=window.keyboardMoves;window.keyboardMoves=(h,m)=>{L.textContent+='kb '+h+' '+m+' ';k(h,m)};const n=document.getElementById('userNameInput');setTimeout(()=>{L.textContent+='vv '+innerHeight+' '+visualViewport.height+' '+visualViewport.offsetTop+' '},2500);n.focus();setTimeout(()=>n.blur(),4000);setTimeout(()=>n.focus(),7000);setTimeout(()=>{n.value='Test';document.getElementById('saveUserDetailsBtn').click()},10000)" > /dev/null
sleep 4
xcrun simctl io "$ID" recordVideo --codec h264 --force out/keyboard.mov & V=$!
sleep 17
kill -INT $V; wait $V || true
