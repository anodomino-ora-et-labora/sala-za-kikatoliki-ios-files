import XCTest

final class TapTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.salazakikatoliki.oraetlabora")
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func open(_ js: String) { app.launchArguments = ["-openPage", "void 0;" + js]; app.launch() }
    func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    func allow() { let b = home.alerts.buttons["Allow"]; if b.waitForExistence(timeout: 3) { b.tap(); print("RESULT allowed") } }

    var web: XCUIElement { app.webViews.firstMatch }
    func press(_ label: String, _ wait: TimeInterval = 10) {
        let b = web.buttons[label].firstMatch
        guard b.waitForExistence(timeout: wait) else { print("RESULT MISSING button \(label)"); shot("missing-\(label)"); return }
        print("RESULT button \(label) at \(b.frame) screen \(app.frame.height) hittable \(b.isHittable)"); b.tap()
    }
    func testUpdate() {
        continueAfterFailure = true
        // The user's phone: first set up without a name (installType new), 5.1 closed, guide seen
        app.launchArguments = []; app.launch(); sleep(7)
        open("localStorage.userName='Anna';localStorage.language='sw';localStorage.releaseNotesVersion5_1Seen='true';localStorage.newDesignGuideSeen='true';location.reload()"); sleep(12); allow(); sleep(1); shot("1-notice")
        press("Sawa"); print("RESULT guide after notice \(web.buttons["Ruka"].waitForExistence(timeout: 5))"); sleep(6); shot("2-guide")
        for n in 2...4 { press("Endelea"); sleep(1); shot("2-guide\(n)") }
        press("Sawa"); sleep(1); shot("3-home")
        app.terminate(); app.launchArguments = []; app.launch(); sleep(6); shot("4-again")
        print("RESULT quiet on second start \(!web.buttons["Ruka"].exists && !web.buttons["Sawa"].exists)")
        open("localStorage.clear();location.reload()"); sleep(10)
        web.textFields.firstMatch.tap(); web.textFields.firstMatch.typeText("Anna"); press("Save"); sleep(1); press("Endelea"); allow()
        print("RESULT new user guide \(web.buttons["Ruka"].waitForExistence(timeout: 15))")
        for _ in 2...4 { press("Endelea"); sleep(1) }
        shot("6-new-user-guide4"); press("Sawa"); sleep(1)
        for tab in ["Muhimu", "Rozari"] { press(tab); sleep(1); shot("5-\(tab)") }
    }
}
