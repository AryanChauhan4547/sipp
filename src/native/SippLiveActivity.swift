import ActivityKit
import Foundation
import WidgetKit
import UserNotifications

#if canImport(ExpoModulesCore)
internal import ExpoModulesCore
import AVFoundation
#endif

struct DrinkSegment: Codable, Hashable {
  let colorHex: String
  let ratio: Double
}

struct SippActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    let rawMl: Int
    let effectiveMl: Int
    let goalMl: Int
    let percent: Int
    let paceStatus: String
    let mood: String
    let drinkSegments: [DrinkSegment]
    var nextReminderAt: Date?
    let updatedAt: Date
    var currentMl: Int { effectiveMl }

    init(currentMl: Int, goalMl: Int, volumes: [Int], nextReminderAt: Date?) {
      self.goalMl = max(1, goalMl)
      self.effectiveMl = max(0, currentMl)
      let total = volumes.reduce(0, +)
      rawMl = total
      let fraction = Double(effectiveMl) / Double(self.goalMl)
      percent = fraction >= 1 ? 100 : min(99, Int((100 * Double(total) / Double(self.goalMl)).rounded()))
      paceStatus = HydrationSharedStore.pace(effectiveMl, self.goalMl)
      mood = fraction >= 1 ? "goal" : (fraction >= 0.25 ? "happy" : "thirsty")
      let colors = ["4A8BAE", "DFCEB9", "74A892", "BA7B57", "D6A566", "C96D68"]
      drinkSegments = zip(colors, volumes).compactMap { color, ml in
        guard ml > 0 else { return nil }
        return DrinkSegment(colorHex: color, ratio: Double(ml) / Double(max(total, 1)))
      }
      self.nextReminderAt = nextReminderAt
      updatedAt = Date()
    }
  }
  var dayKey: String
}

#if canImport(ExpoModulesCore)
final class SippLiveActivity: Module {
  private var cues: [String: AVAudioPlayer] = [:]
  private let currentIntakeKey = "dailyIntakeMl"
  private let dailyGoalKey = "dailyGoalMl"
  private let nextReminderKey = "nextReminderEpochMs"
  private let snapshotDayKey = "hydrationDayKey"

  func definition() -> ModuleDefinition {
    Name("SippLiveActivity")

    Function("playCue") { (name: String) -> Bool in
      guard let player = self.cues[name] else { return false }
      player.currentTime = 0
      return player.play()
    }

    OnCreate {
      for name in ["drop", "tab", "dial", "open", "select", "pip", "pot"] {
        if let url = Bundle.main.url(forResource: name, withExtension: "wav", subdirectory: "assets/assets"),
           let player = try? AVAudioPlayer(contentsOf: url) {
          player.volume = 0.95
          player.prepareToPlay()
          self.cues[name] = player
        }
      }
      // iOS resolves local notification sounds from Library/Sounds.
      let files = FileManager.default
      guard let source = Bundle.main.url(forResource: "drop", withExtension: "wav", subdirectory: "assets/assets"),
            let library = files.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
      let folder = library.appendingPathComponent("Sounds", isDirectory: true)
      let destination = folder.appendingPathComponent("sipp-water.wav")
      guard !files.fileExists(atPath: destination.path) else { return }
      do {
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
        try files.copyItem(at: source, to: destination)
      } catch {
        NSLog("Sipp reminder sound unavailable. Using iOS default.")
      }
    }

    AsyncFunction("prepare") { (options: [String: Int]) async throws -> Double? in
      let prefs = try HydrationSharedStore.defaults()
      let preserve = ["interval", "sleep", "wake", "quiet", "enabled", "goal", "pause"].allSatisfy {
        prefs.integer(forKey: $0) == options[$0]
      } && prefs.string(forKey: self.snapshotDayKey) == Self.localDayKey(Date())
      prefs.set(preserve, forKey: "preserve")
      try HydrationSharedStore.locked { store in
        for (key, value) in options { store.set(value, forKey: key) }
      }
      let next = await HydrationSharedStore.schedule(prefs, current: options["current"] ?? 0,
        goal: options["goal"] ?? 3000, manual: options["manual"] == 1)
      return next.map { $0.timeIntervalSince1970 * 1000 }
    }

    AsyncFunction("timeSensitive") { () async -> Bool in
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      return settings.timeSensitiveSetting == .enabled
    }

    AsyncFunction("isAvailable") { () -> Bool in
      if #available(iOS 16.1, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      return false
    }

    AsyncFunction("start") { (currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) async throws -> String? in
      guard #available(iOS 16.1, *) else { return nil }
      guard let state = try self.commit(currentMl, goalMl, nextReminderEpochMs) else { return nil }

      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
      if let activity = Activity<SippActivityAttributes>.activities.first {
        await activity.update(using: state)
        for duplicate in Activity<SippActivityAttributes>.activities.dropFirst() {
          await duplicate.end(using: state, dismissalPolicy: .immediate)
        }
        return activity.id
      }

      let attributes = SippActivityAttributes(dayKey: Self.localDayKey(Date()))
      let activity = try Activity.request(attributes: attributes, contentState: state, pushType: nil)
      try HydrationSharedStore.defaults().set(true, forKey: "activityStarted")
      return activity.id
    }

    AsyncFunction("update") { (currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) async throws -> Bool in
      guard #available(iOS 16.1, *) else { return false }
      guard let state = try self.commit(currentMl, goalMl, nextReminderEpochMs) else { return false }
      let activities = Activity<SippActivityAttributes>.activities
      guard !activities.isEmpty else { return false }
      var updated = false
      for activity in activities {
        if activity.attributes.dayKey != Self.localDayKey(Date()) {
          await activity.end(using: state, dismissalPolicy: .immediate)
        } else {
          await activity.update(using: state)
          updated = true
        }
      }
      return updated
    }

    AsyncFunction("end") { () async in
      guard #available(iOS 16.1, *) else { return }
      for activity in Activity<SippActivityAttributes>.activities {
        await activity.end(using: nil, dismissalPolicy: .immediate)
      }
    }

    Function("clearSharedData") { () throws -> Void in
      try HydrationSharedStore.locked { defaults in
        defaults.removePersistentDomain(forName: hydrationDomain)
      }
      WidgetCenter.shared.reloadAllTimelines()
    }

    Function("getPendingHydrationLogs") { () throws -> String in
      try HydrationSharedStore.locked { defaults in
        let logs = try HydrationSharedStore.pending(defaults)
        return String(decoding: try JSONEncoder().encode(logs), as: UTF8.self)
      }
    }

    Function("acknowledgePendingHydrationLogs") { (ids: [String]) throws -> Void in
      try HydrationSharedStore.locked { defaults in
        let acknowledged = Set(ids)
        let remaining = try HydrationSharedStore.pending(defaults).filter { !acknowledged.contains($0.id) }
        defaults.set(try JSONEncoder().encode(remaining), forKey: pendingHydrationLogsKey)
        defaults.removeObject(forKey: "pendingHydrationLogs")
      }
    }
  }

  private func commit(_ current: Int, _ goal: Int, _ next: Double?) throws -> SippActivityAttributes.ContentState? {
    let result: SippActivityAttributes.ContentState? = try HydrationSharedStore.locked { defaults in
      // A tap during reminder scheduling must win over an older JS snapshot.
      guard try HydrationSharedStore.pending(defaults).isEmpty else { return nil }
      let enabled = defaults.integer(forKey: "live") == 1
      let volumes = HydrationSharedStore.drinks.map { defaults.integer(forKey: $0) }
      defaults.set(enabled ? volumes : [], forKey: "drinkVolumes")
      defaults.set(enabled ? current : 0, forKey: currentIntakeKey)
      defaults.set(goal, forKey: dailyGoalKey)
      defaults.set(next, forKey: nextReminderKey)
      defaults.set(Self.localDayKey(Date()), forKey: snapshotDayKey)
      return SippActivityAttributes.ContentState(currentMl: current, goalMl: goal, volumes: volumes,
        nextReminderAt: next.map { Date(timeIntervalSince1970: $0 / 1000) })
    }
    WidgetCenter.shared.reloadAllTimelines()
    return result
  }

  private static func localDayKey(_ date: Date) -> String {
    HydrationSharedStore.localDayKey(date)
  }
}
#endif
