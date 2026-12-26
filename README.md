# Sala za Kikatoliki – iPhone

The iPhone version of the app. The app itself is the `www` folder, the same as in the
Android project. GitHub builds it on a Mac, so you do not need Xcode.

## Make a new IPA

1. Copy the new `www` folder from the Android project over the `www` folder here.
   (On github.com: open `www`, **Add file → Upload files**, drag the changed files in, **Commit changes**.)
2. That is all: the build starts by itself. Open the **Actions** tab to watch it.
3. When it has a green tick, open it, go down to **Artifacts** and download **iphone-app**.
   Unzip it: inside is `SalaZaKikatoliki-unsigned.ipa`.

To build without changing anything: **Actions → Build the iPhone app → Run workflow**.
Tick *pictures* to also get pictures of the app on a simulated iPhone.

Mac minutes count ten times against the free monthly minutes of a private repository,
so upload all the changed files together, in one commit.

## Test the app

**Actions → Test the iPhone app → Run workflow.** It taps through the app on a large and a small
simulated iPhone: a new person, somebody who comes from version 4, somebody who has version 5, the
menu, and every reminder. It takes about 10 minutes on two Macs,
so start it only before a release.

- A green tick means that every check passed. A red cross means that at least one failed.
- To see what failed, open the run and read the step **Tap through the app**: look for `CHECK FAILED`.
- Under **Artifacts**, **test-results-big** and **test-results-small** have the pictures and the full logs.
  The `manifest.json` beside the pictures tells which picture is which.
- The tests are in `tests/ios/TapTests/TapTests.swift`. If you change a word on a button or in a
  prayer that they look for, change it there too.

They cannot test signing, sending a picture to another app, or how smooth the app feels. Try those
on a real iPhone.

## Put it on an iPhone

The IPA is not signed. For testing, install it with Sideloadly and an Apple ID (it works for 7 days).
For TestFlight and the App Store you need an Apple Developer account; then this build can also sign
the app and send it to Apple.

## New version number

In `ios/App/App.xcodeproj/project.pbxproj` change `MARKETING_VERSION` (for example 5.1) and
`CURRENT_PROJECT_VERSION` (one higher each time). Both appear twice.

## What is different from Android

- `ios/App/App/VerseImagePlugin.swift` shares and saves the verse picture.
- `ios/App/App/vibrate.wav` is silent on purpose. An iPhone vibrates for a reminder only when it has a
  sound, so do not remove it: without the file the iPhone plays its usual tone.
- `IS_IOS` in `www/script.js`: 10 days of reminders instead of 14, because an iPhone keeps
  at most 64 waiting, and the name screen is lifted above the keyboard.
