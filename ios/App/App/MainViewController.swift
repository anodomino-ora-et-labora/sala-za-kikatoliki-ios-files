import Capacitor

class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VerseImagePlugin())
        #if DEBUG
        // Lets the test on GitHub open a page of the app before it takes a picture
        if let script = UserDefaults.standard.string(forKey: "openPage") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) { self.webView?.evaluateJavaScript(script) }
        }
        #endif
    }
}
