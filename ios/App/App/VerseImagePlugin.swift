import Capacitor
import Photos
import UIKit

/// Shares the verse picture, or saves it to Photos. The Android twin is VerseImagePlugin.java.
@objc(VerseImagePlugin)
public class VerseImagePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VerseImagePlugin"
    public let jsName = "VerseImage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    private func picture(_ call: CAPPluginCall) -> Data? {
        guard let text = call.getString("data") else { return nil }
        return Data(base64Encoded: text)
    }

    @objc func share(_ call: CAPPluginCall) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("mstari-wa-leo.png")
        guard let data = picture(call), (try? data.write(to: file)) != nil else {
            call.reject("Could not share the picture")
            return
        }
        DispatchQueue.main.async {
            guard let screen = self.bridge?.viewController else {
                call.reject("Could not share the picture")
                return
            }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            // An iPad needs to know where the sheet points
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = screen.view
                popover.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 0, height: 0)
                popover.permittedArrowDirections = []
            }
            screen.present(sheet, animated: true) { call.resolve() }
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let data = picture(call) else {
            call.reject("Could not save the picture")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("Permission to save was not given", "DENIED")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }, completionHandler: { saved, error in
                if saved { call.resolve() } else { call.reject("Could not save the picture", nil, error) }
            })
        }
    }
}
