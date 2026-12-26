import XCTest

// Each test starts by setting what the phone has saved, through "-openPage", which only
// test builds of the app understand (MainViewController.swift).
final class TapTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.salazakikatoliki.oraetlabora")
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    var web: XCUIElement { app.webViews.firstMatch }

    // The New Year wish comes in January, and on the home page from 1 to 7 January
    let january = Calendar.current.component(.month, from: Date()) == 1
    let newYearWeek = Calendar.current.component(.month, from: Date()) == 1 && Calendar.current.component(.day, from: Date()) <= 7

    override func setUp() { continueAfterFailure = true }

    // Starts the app and runs a script in it about six seconds later
    func open(_ js: String) { app.launchArguments = ["-openPage", "void 0;" + js]; app.launch(); sleep(9) }
    func start() { app.terminate(); app.launchArguments = []; app.launch(); sleep(7) }
    func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways; add(a)
    }
    func check(_ ok: Bool, _ what: String) {
        print("CHECK \(ok ? "ok" : "FAILED"): \(what)")
        if !ok { shot("failed \(what)") }
        XCTAssertTrue(ok, what)
    }
    func allow() { let b = home.alerts.buttons["Allow"]; if b.waitForExistence(timeout: 4) { b.tap() } }
    func press(_ label: String) {
        let b = web.buttons[label].firstMatch
        let there = b.waitForExistence(timeout: 15) && b.isHittable
        check(there, "button \(label) can be pressed")
        if there { b.tap(); sleep(1) }
    }
    func text(_ part: String) -> XCUIElement {
        web.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
    }
    var guide: XCUIElement { web.buttons["Ruka"].firstMatch }
    func person(_ keys: String) {
        let js = "localStorage.clear();Object.assign(localStorage,{userName:'Anna',language:'sw'\(keys)});location.reload()"
        open(js)
        // The very first start on a new phone can be so slow that the script came too early
        if web.buttons["Save"].exists { print("Set the person again"); open(js) }
        allow()
    }
    func readGuide(contacts: Bool, _ name: String) {
        for page in 2...4 { press("Endelea"); shot("\(name) guide \(page)") }
        check(text("WhatsApp").exists == contacts, contacts ? "the guide ends with the contacts" : "the guide has no contacts")
        press("Sawa")
        check(!web.staticTexts["4 / 4"].exists, "the guide closes")
    }
    func quietStart() {
        start()
        check(web.buttons["Nyumbani"].firstMatch.isHittable && !guide.exists && !web.buttons["Sawa"].exists,
              "the next start shows neither the notice nor the guide")
    }

    func testNewPerson() {
        open("localStorage.clear();location.reload()")
        let name = web.textFields.firstMatch
        check(name.waitForExistence(timeout: 10), "the name is asked"); shot("new name")
        name.tap(); name.typeText("Anna"); press("Save"); shot("new text size")
        press("Endelea"); allow()
        if january {
            check(text("Hesabu 6:24-26").waitForExistence(timeout: 10), "the welcome has the New Year wish"); shot("new welcome")
            press("Sawa")
        }
        check(guide.waitForExistence(timeout: 20), "a new person gets the guide"); shot("new guide 1")
        readGuide(contacts: true, "new")
        for tab in ["Muhimu", "Maalumu", "Watakatifu", "Rozari", "Nyumbani"] { press(tab); shot("menu \(tab)") }
        quietStart()
    }

    func testFromVersion4() {
        person(",releaseNotesVersion4_4Seen:'true'")
        check(web.buttons["Sawa"].firstMatch.waitForExistence(timeout: 10), "the notice comes"); shot("old notice")
        check(text("Hesabu 6:24-26").exists == january, january ? "the notice has the New Year wish" : "no New Year wish outside January")
        press("Sawa")
        check(guide.waitForExistence(timeout: 10), "the guide follows the notice"); shot("old guide 1")
        readGuide(contacts: false, "old")
        check(text("Anna").exists, "the name is kept")
        check(text("Heri ya Mwaka Mpya, Anna").exists == newYearWeek, "the home page greets by the day"); shot("old home")
        quietStart()
    }

    // A made-up earlier version 5: its notice was closed, and the present one was not
    func testFromVersion5() {
        person(",releaseNotesVersion5_00Seen:'true'")
        press("Sawa"); sleep(3)
        check(!guide.exists, "no guide for somebody who knows version 5"); shot("later home")
        quietStart()
    }

    // Taps and pinches on a novena: the page keeps its size, the menu stays in reach, and it scrolls
    func testNoZoom() {
        person("")
        open("localStorage['releaseNotesVersion'+RELEASE.version.replace(/\\./g,'_')+'Seen']='true';document.getElementById('releaseNotesModal').classList.remove('show');showCategory('Saints');Novenas.open('10')")
        let day = web.buttons.matching(NSPredicate(format: "label CONTAINS 'Siku ya 1'")).firstMatch
        let tab = web.buttons["Rozari"].firstMatch
        check(day.waitForExistence(timeout: 10) && tab.isHittable, "the novena opens")
        let before = tab.frame
        func same(_ what: String) {
            sleep(1)
            let now = tab.frame
            check(abs(now.width - before.width) < 1 && abs(now.minX - before.minX) < 1 && tab.isHittable, "no zoom after \(what)")
        }
        let empty = web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.55))
        day.doubleTap(); same("two taps on a day")
        day.tap(withNumberOfTaps: 3, numberOfTouches: 1); same("three taps on a day")
        empty.doubleTap(); same("two taps on the page")
        empty.tap(); empty.tap(); empty.tap(); same("three taps on the page")
        web.pinch(withScale: 2.5, velocity: 2); same("two fingers"); shot("novena after taps")
        let place = day.frame.minY
        web.swipeUp(); sleep(1)
        check(abs(day.frame.minY - place) > 20, "the page still scrolls"); shot("novena scrolled")
        press("Rozari")
    }

    // Three reminders of yesterday and one of today come while the app is closed. When it opens,
    // yesterday's leave the phone's list, today's stays, and no message about them is written.
    func testOldReminders() {
        person("")
        open("const day=Math.floor(Date.now()/864e5);Capacitor.Plugins.LocalNotifications.schedule({notifications:[[1,1],[2,1],[3,1],[4,0]].map(([slot,ago])=>({id:slot*1e6+day-ago,title:'OLD '+slot,body:'test',schedule:{at:new Date(Date.now()+8000)}}))})")
        app.terminate(); sleep(12); start()
        open("Capacitor.Plugins.LocalNotifications.getDeliveredNotifications().then(r=>{document.body.textContent='LIST '+r.notifications.map(n=>n.title).sort().join(',')+' END'})")
        sleep(2)
        check(text("LIST OLD 4 END").exists, "only today's reminder is left"); shot("old reminders")
    }

    func testReminders() {
        person("")
        open("localStorage['releaseNotesVersion'+RELEASE.version.replace(/\\./g,'_')+'Seen']='true'")
        let opens = [1: ["Umenilinda usiku huu"], 2: ["alimpasha habari", "leluya"], 3: ["Jana"],
                     4: ["alimpasha habari", "leluya"], 5: ["Tunakushukuru ee Mungu kwa mema"], 6: ["Noeli"]]
        for (mode, slot) in [("closed", 1), ("closed", 2), ("closed", 3), ("closed", 4), ("closed", 5), ("closed", 6),
                             ("background", 3), ("background", 5), ("open", 1)] {
            let title = "TAP \(mode) \(slot)"
            let day = slot == 6 ? "Date.UTC(new Date().getFullYear(),11,25)" : "Date.now()"
            open("Capacitor.Plugins.LocalNotifications.schedule({notifications:[{id:\(slot)*1e6+Math.floor(\(day)/864e5),title:'\(title)',body:'test',schedule:{at:new Date(Date.now()+8000)}}]})")
            if mode == "closed" { app.terminate() }
            if mode == "background" { XCUIDevice.shared.press(.home) }
            let banner = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", title)).firstMatch
            guard banner.waitForExistence(timeout: 20) else { check(false, "\(title): the reminder comes"); continue }
            banner.tap()
            check(app.wait(for: .runningForeground, timeout: 15), "\(title): the app opens")
            sleep(mode == "closed" ? 7 : 4)
            let found = opens[slot]!.contains { text($0).exists }
            let window = slot != 6 || web.buttons["Funga / Close"].firstMatch.isHittable
            check(found && window, "\(title): shows the right page"); shot("reminder \(mode) \(slot)")
        }
    }
}
