import Capacitor
import WebKit

class MainViewController: CAPBridgeViewController, WKScriptMessageHandler {
    // True while the name screen is open: it moves above the keyboard by itself
    private var holdsPage = false
    private var pageOffset: NSKeyValueObservation?

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VerseImagePlugin())
        webView?.configuration.userContentController.add(self, name: "holdPage")
        pageOffset = webView?.scrollView.observe(\.contentOffset) { [weak self] scroll, _ in
            if self?.holdsPage == true, scroll.contentOffset != .zero { scroll.contentOffset = .zero }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardMoves),
                                               name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        #if DEBUG
        // Lets the test on GitHub open a page of the app before it takes a picture
        if let script = UserDefaults.standard.string(forKey: "openPage") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) { self.webView?.evaluateJavaScript(script) }
        }
        #endif
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        holdsPage = message.body as? Bool ?? false
    }

    // Tells the page how high the keyboard will be, and in how many milliseconds
    @objc private func keyboardMoves(_ note: Notification) {
        guard holdsPage, let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let seconds = note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0.25
        let height = max(0, view.bounds.maxY - view.convert(frame, from: nil).minY)
        webView?.evaluateJavaScript("window.keyboardMoves && keyboardMoves(\(height), \(Int(seconds * 1000)))")
    }
}
