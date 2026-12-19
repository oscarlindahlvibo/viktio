import Foundation
import Capacitor
#if canImport(AlarmKit)
import AlarmKit
import AppIntents
import SwiftUI
#endif

/// Real system alarms on iOS 26 and later (AlarmKit). They ring through silent mode and Focus.
/// The web layer decides what to schedule; this file only mirrors it into AlarmKit.
/// An alarm with a wake-up mission rings again 30 seconds after "Stopp" until the mission is done in Viktio, for up to an hour.
@objc(ViktioAlarmPlugin)
public class ViktioAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ViktioAlarmPlugin"
    public let jsName = "ViktioAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "armRepeat", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeStopped", returnType: CAPPluginReturnPromise),
    ]

    @objc func status(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            call.resolve(["available": true, "authorization": ViktioAlarmStore.authorizationName()])
            return
        }
        #endif
        call.resolve(["available": false, "authorization": "unavailable"])
    }

    @objc func requestAuthorization(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                _ = try? await AlarmManager.shared.requestAuthorization()
                call.resolve(["available": true, "authorization": ViktioAlarmStore.authorizationName()])
            }
            return
        }
        #endif
        call.resolve(["available": false, "authorization": "unavailable"])
    }

    /// alarms: [{ key, alarmId, title, sound, mission, hour, minute, weekdays?: [0-6, 0 = Sunday], at?: ms }]
    @objc func sync(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let specs = (call.getArray("alarms") as? [[String: Any]] ?? []).compactMap(ViktioAlarmSpec.init)
            Task {
                do {
                    try await ViktioAlarmStore.sync(specs)
                    call.resolve()
                } catch {
                    call.reject("Larmet kunde inte schemaläggas: \(error.localizedDescription)")
                }
            }
            return
        }
        #endif
        call.resolve()
    }

    /// While Viktio's own ring screen is open: ring again at `at` if the app is left before the mission is done.
    @objc func armRepeat(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *), let spec = ViktioAlarmSpec(call.getObject("alarm") ?? [:]) {
            let at = Date(timeIntervalSince1970: (call.getDouble("at") ?? 0) / 1000)
            Task {
                ViktioAlarmStore.stopAlerting()
                try? await ViktioAlarmStore.scheduleRepeat(spec, at: at)
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }

    /// The mission is solved or the alarm was dismissed in Viktio: silence and drop any repeat.
    @objc func finish(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            ViktioAlarmStore.stopAlerting()
            ViktioAlarmStore.cancelRepeat()
            UserDefaults.standard.removeObject(forKey: ViktioAlarmKeys.repeatCount)
        }
        #endif
        call.resolve()
    }

    /// Alarms without a mission that were stopped from the lock screen: [{ alarmId, at }].
    @objc func takeStopped(_ call: CAPPluginCall) {
        let stopped = UserDefaults.standard.array(forKey: ViktioAlarmKeys.stopped) ?? []
        UserDefaults.standard.removeObject(forKey: ViktioAlarmKeys.stopped)
        call.resolve(["stopped": stopped])
    }
}

enum ViktioAlarmKeys {
    static let scheduled = "viktio.alarmkit.scheduled"   // key -> UUID string
    static let specs = "viktio.alarmkit.specs"           // UUID string -> spec dictionary
    static let repeatId = "viktio.alarmkit.repeat"       // UUID string of the mission repeat
    static let stopped = "viktio.alarmkit.stopped"
    static let repeatCount = "viktio.alarmkit.repeatCount"
}

struct ViktioAlarmSpec {
    let key: String
    let alarmId: String
    let title: String
    let sound: String
    let mission: Bool
    let hour: Int
    let minute: Int
    let weekdays: [Int]
    let at: Double?

    init?(_ raw: [String: Any]) {
        guard let key = raw["key"] as? String, let alarmId = raw["alarmId"] as? String else { return nil }
        self.key = key
        self.alarmId = alarmId
        self.title = (raw["title"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? "Väckarklocka"
        self.sound = raw["sound"] as? String ?? "klang.wav"
        self.mission = raw["mission"] as? Bool ?? false
        self.hour = (raw["hour"] as? NSNumber)?.intValue ?? 7
        self.minute = (raw["minute"] as? NSNumber)?.intValue ?? 0
        self.weekdays = (raw["weekdays"] as? [NSNumber])?.map(\.intValue) ?? []
        self.at = (raw["at"] as? NSNumber)?.doubleValue
    }

    var dictionary: [String: Any] {
        var value: [String: Any] = ["key": key, "alarmId": alarmId, "title": title, "sound": sound, "mission": mission,
                                    "hour": hour, "minute": minute, "weekdays": weekdays]
        if let at { value["at"] = at }
        return value
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct ViktioAlarmData: AlarmMetadata {}

@available(iOS 26.0, *)
enum ViktioAlarmStore {
    static var manager: AlarmManager { AlarmManager.shared }

    static func authorizationName() -> String {
        switch manager.authorizationState {
        case .authorized: return "authorized"
        case .denied: return "denied"
        case .notDetermined: return "notDetermined"
        @unknown default: return "notDetermined"
        }
    }

    static func sync(_ specs: [ViktioAlarmSpec]) async throws {
        guard manager.authorizationState == .authorized else { return }
        let defaults = UserDefaults.standard
        var scheduled = defaults.dictionary(forKey: ViktioAlarmKeys.scheduled) as? [String: String] ?? [:]
        var stored = defaults.dictionary(forKey: ViktioAlarmKeys.specs) as? [String: [String: Any]] ?? [:]
        let wanted = Set(specs.map(\.key))
        let live = Set((try? manager.alarms.map(\.id.uuidString)) ?? [])

        for (key, uuid) in scheduled where !wanted.contains(key) || !live.contains(uuid) {
            if let id = UUID(uuidString: uuid) { try? manager.cancel(id: id) }
            scheduled.removeValue(forKey: key)
            stored.removeValue(forKey: uuid)
        }
        for spec in specs where scheduled[spec.key] == nil {
            if let at = spec.at, at / 1000 < Date().timeIntervalSince1970 { continue }
            let id = UUID()
            try await schedule(spec, id: id, schedule: alarmSchedule(spec))
            scheduled[spec.key] = id.uuidString
            stored[id.uuidString] = spec.dictionary
        }
        defaults.set(scheduled, forKey: ViktioAlarmKeys.scheduled)
        defaults.set(stored, forKey: ViktioAlarmKeys.specs)
    }

    static func alarmSchedule(_ spec: ViktioAlarmSpec) -> Alarm.Schedule {
        if let at = spec.at { return .fixed(Date(timeIntervalSince1970: at / 1000)) }
        let days: [Locale.Weekday] = [.sunday, .monday, .tuesday, .wednesday, .thursday, .friday, .saturday]
        let time = Alarm.Schedule.Relative.Time(hour: spec.hour, minute: spec.minute)
        return .relative(.init(time: time, repeats: .weekly(spec.weekdays.compactMap { days.indices.contains($0) ? days[$0] : nil })))
    }

    static func schedule(_ spec: ViktioAlarmSpec, id: UUID, schedule: Alarm.Schedule) async throws {
        let stop = AlarmButton(text: spec.mission ? "Pausa 30 sekunder" : "Stopp", textColor: .white, systemImageName: "stop.circle")
        let open = AlarmButton(text: "Gör uppdraget", textColor: .white, systemImageName: "checkmark.circle")
        let alert = AlarmPresentation.Alert(
            title: LocalizedStringResource(stringLiteral: spec.title),
            stopButton: stop,
            secondaryButton: spec.mission ? open : nil,
            secondaryButtonBehavior: spec.mission ? .custom : nil)
        let attributes = AlarmAttributes<ViktioAlarmData>(
            presentation: AlarmPresentation(alert: alert), tintColor: Color(red: 0.16, green: 0.36, blue: 0.29))
        let configuration = AlarmManager.AlarmConfiguration<ViktioAlarmData>(
            schedule: schedule,
            attributes: attributes,
            stopIntent: StopViktioAlarmIntent(alarmID: id.uuidString),
            secondaryIntent: spec.mission ? OpenViktioMissionIntent(alarmID: id.uuidString) : nil,
            sound: .named(spec.sound))
        _ = try await manager.schedule(id: id, configuration: configuration)
    }

    static func scheduleRepeat(_ spec: ViktioAlarmSpec, at: Date) async throws {
        cancelRepeat()
        let id = UUID()
        var stored = UserDefaults.standard.dictionary(forKey: ViktioAlarmKeys.specs) as? [String: [String: Any]] ?? [:]
        stored[id.uuidString] = spec.dictionary
        UserDefaults.standard.set(stored, forKey: ViktioAlarmKeys.specs)
        UserDefaults.standard.set(id.uuidString, forKey: ViktioAlarmKeys.repeatId)
        try await schedule(spec, id: id, schedule: .fixed(max(at, Date().addingTimeInterval(5))))
    }

    static func cancelRepeat() {
        guard let raw = UserDefaults.standard.string(forKey: ViktioAlarmKeys.repeatId) else { return }
        if let id = UUID(uuidString: raw) { try? manager.cancel(id: id) }
        UserDefaults.standard.removeObject(forKey: ViktioAlarmKeys.repeatId)
    }

    static func stopAlerting() {
        for alarm in (try? manager.alarms) ?? [] where alarm.state == .alerting {
            try? manager.stop(id: alarm.id)
        }
    }

    static func spec(for uuid: String) -> ViktioAlarmSpec? {
        let stored = UserDefaults.standard.dictionary(forKey: ViktioAlarmKeys.specs) as? [String: [String: Any]]
        return stored?[uuid].flatMap(ViktioAlarmSpec.init)
    }

    /// Runs when "Stopp" is pressed on the system alarm.
    static func stopped(_ uuid: String) async {
        guard let spec = spec(for: uuid) else { return }
        let count = UserDefaults.standard.integer(forKey: ViktioAlarmKeys.repeatCount)
        if spec.mission && count < 120 {
            // Rings again after 30 seconds until the mission is done in Viktio, for up to an hour (RING_GRACE in the web layer).
            UserDefaults.standard.set(count + 1, forKey: ViktioAlarmKeys.repeatCount)
            try? await scheduleRepeat(spec, at: Date().addingTimeInterval(30))
        } else {
            var list = UserDefaults.standard.array(forKey: ViktioAlarmKeys.stopped) ?? []
            list.append(["alarmId": spec.alarmId, "at": Date().timeIntervalSince1970 * 1000])
            UserDefaults.standard.set(list, forKey: ViktioAlarmKeys.stopped)
        }
    }
}

@available(iOS 26.0, *)
struct StopViktioAlarmIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Stoppa larmet"
    static var isDiscoverable = false
    @Parameter(title: "Larm") var alarmID: String

    init() {}
    init(alarmID: String) { self.alarmID = alarmID }

    func perform() async throws -> some IntentResult {
        if let id = UUID(uuidString: alarmID) { try? AlarmManager.shared.stop(id: id) }
        await ViktioAlarmStore.stopped(alarmID)
        return .result()
    }
}

@available(iOS 26.0, *)
struct OpenViktioMissionIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Gör väckningsuppdraget"
    static var isDiscoverable = false
    static var openAppWhenRun = true
    @Parameter(title: "Larm") var alarmID: String

    init() {}
    init(alarmID: String) { self.alarmID = alarmID }

    func perform() async throws -> some IntentResult {
        // Viktio's ring screen takes over the sound; a repeat keeps ringing if the app is left early.
        if let spec = ViktioAlarmStore.spec(for: alarmID) {
            try? await ViktioAlarmStore.scheduleRepeat(spec, at: Date().addingTimeInterval(120))
        }
        if let id = UUID(uuidString: alarmID) { try? AlarmManager.shared.stop(id: id) }
        return .result()
    }
}
#endif
