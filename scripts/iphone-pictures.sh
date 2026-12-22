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
page 3-home "localStorage.userName='Maria';localStorage.language='sw';localStorage.releaseNotesVersion5_0Seen='true';location.reload()" 16
page 4-story "openFeast(LIT_FIXED_DATA['6-3'].name_sw,LIT_FIXED_DATA['6-3'].info_sw,'6-3')"
page 5-way "document.querySelector('.main-nav [data-category-id=\"Special prayers\"]').click();document.querySelector('[data-en=\"Way of the Cross\"]').parentElement.click();setTimeout(()=>{const e=document.querySelectorAll('.prayer.open .part')[4];scrollBy(0,e.getBoundingClientRect().top-260)},800)"
page 6-share "void 0;const w=console.warn;console.warn=(...a)=>{w(...a);const d=document.createElement('div');d.style.cssText='position:fixed;top:60px;z-index:999;background:#fff;color:#000';d.textContent=a.join(' ');document.getElementById('shareDialog').append(d)};document.getElementById('shareVerse').click()"
xcrun simctl spawn "$ID" launchctl list | grep $APP
