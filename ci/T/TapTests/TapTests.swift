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
    func testFirstStart() {
        continueAfterFailure = true
        app.launchArguments = []; app.launch(); sleep(8); shot("01-start")
        let name = web.textFields.firstMatch
        print("RESULT name field \(name.waitForExistence(timeout: 10))"); name.tap(); sleep(2); shot("02-keyboard")
        name.typeText("Anna"); sleep(1)
        press("Save"); sleep(2); shot("03-size"); print("RESULT keyboard closed \(!app.keyboards.firstMatch.exists)")
        print("RESULT asked too early \(home.alerts.firstMatch.exists)")
        press("Kubwa zaidi"); sleep(1); shot("04-size-largest")
        press("Endelea")
        let ok = home.alerts.buttons["Allow"]; print("RESULT permission after size \(ok.waitForExistence(timeout: 10))"); shot("05-permission"); if ok.exists { ok.tap() }
        usleep(1200000); shot("06-welcome")
        print("RESULT guide \(web.buttons["Ruka"].waitForExistence(timeout: 15))"); sleep(1); shot("07-guide1")
        for n in 2...4 { press("Endelea"); sleep(1); shot("08-guide\(n)") }
        press("Sawa"); sleep(1); shot("09-home")
        app.terminate(); app.launch(); sleep(6); shot("10-second-start")
        print("RESULT no guide again \(!web.buttons["Ruka"].exists)")
        open("const L=Capacitor.Plugins.LocalNotifications;L.schedule({notifications:[{id:1e6+Math.floor(Date.now()/864e5),title:'TAP',body:'test',schedule:{at:new Date(Date.now()+7000)}}]})"); sleep(7); app.terminate()
        let banner = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'TAP'")).firstMatch
        if banner.waitForExistence(timeout: 15) { banner.tap(); sleep(7) } else { print("RESULT no banner") }
        shot("11-reminder")
    }
}
