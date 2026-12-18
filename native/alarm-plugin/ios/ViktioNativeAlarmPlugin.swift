import AlarmKit
import Capacitor
import Foundation

@objc(ViktioNativeAlarmPlugin)
public final class ViktioNativeAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ViktioNativeAlarmPlugin"
    public let jsName = "ViktioNativeAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getCapabilities", returnType: CAPPluginReturnPromise)
    ]

    @objc func getCapabilities(_ call: CAPPluginCall) {
        guard #available(iOS 26.0, *) else {
            call.resolve(["backend": "unavailable"])
            return
        }

        let authorization: String
        switch AlarmManager.shared.authorizationState {
        case .authorized:
            authorization = "granted"
        case .denied:
            authorization = "denied"
        case .notDetermined:
            authorization = "prompt"
        @unknown default:
            authorization = "unknown"
        }

        call.resolve(["backend": "alarmKit", "authorization": authorization])
    }
}
