import Capacitor
import WebKit

class MainViewController: CAPBridgeViewController, WKScriptMessageHandler {
    // True while the name screen is open: it moves above the keyboard by itself
    private var holdsPage = false
    private var pageOffset: NSKeyValueObservation?

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VerseImagePlugin())
        // ONLY IN THE TEST COPY, never in main: the app believes it is ten days later,
        // so 23 December 2026 is 2 January 2027
        let later = """
        (() => { const Real = Date, now = Real.now.bind(Real), shift = 10 * 864e5; Real.now = () => now() + shift;
        window.Date = new Proxy(Real, { construct: (T, a) => a.length ? new T(...a) : new T(now() + shift), apply: T => new T(now() + shift).toString() }); })();
        """
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: later, injectionTime: .atDocumentStart, forMainFrameOnly: true))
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
