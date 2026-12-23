import XCTest

final class TapTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.salazakikatoliki.oraetlabora")
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func open(_ js: String) { app.launchArguments = ["-openPage", "void 0;" + js]; app.launch() }
    func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    func allow() { let b = home.alerts.buttons["Allow"]; if b.waitForExistence(timeout: 3) { b.tap(); print("RESULT allowed") } }

    func testTaps() {
        continueAfterFailure = true
        open("localStorage.userName='Anna';localStorage.language='sw';localStorage.releaseNotesVersion5_0Seen='true';location.reload()")
        sleep(12); allow()
        for (mode, slot) in [("closed", 1), ("closed", 2), ("closed", 3), ("closed", 5), ("closed", 6),
                             ("background", 3), ("background", 5), ("background", 6), ("open", 1)] {
            let title = "TAP \(mode) \(slot)"
            let day = slot == 6 ? "Date.UTC(2026,11,25)" : "Date.now()"
            open("const L=Capacitor.Plugins.LocalNotifications;L.requestPermissions().then(()=>L.schedule({notifications:[{id:\(slot)*1e6+Math.floor(\(day)/864e5),title:'\(title)',body:'test',schedule:{at:new Date(Date.now()+7000)}}]}))")
            allow(); sleep(6)
            if mode == "closed" { app.terminate() }
            if mode == "background" { XCUIDevice.shared.press(.home) }
            let banner = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", title)).firstMatch
            guard banner.waitForExistence(timeout: 15) else { print("RESULT \(title): no banner"); shot("\(mode)-\(slot)-nobanner"); continue }
            if slot == 1 { shot("\(mode)-\(slot)-banner") }
            banner.tap()
            let up = app.wait(for: .runningForeground, timeout: 15)
            sleep(mode == "closed" ? 7 : 4)
            print("RESULT \(title): tapped, app in front \(up)"); shot("\(mode)-\(slot)")
        }
    }
}
