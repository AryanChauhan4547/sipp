import ActivityKit
import Foundation
import WidgetKit

#if canImport(ExpoModulesCore)
import ExpoModulesCore
#endif

struct AquaFlowHydrationAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var currentMl: Int
    var goalMl: Int
    var nextReminderAt: Date?
    var updatedAt: Date
  }

  var dayKey: String
}

private struct SippPendingHydrationLog: Codable {
  let id: String
  let drinkType: String
  let amountMl: Int
  let loggedAt: String
}

#if canImport(ExpoModulesCore)
public final class SippLiveActivity: Module {
  private let appGroupIdentifier = "group.com.sipp.hydration"
  private let pendingLogsKey = "pendingHydrationLogs"
  private let currentIntakeKey = "dailyIntakeMl"
  private let dailyGoalKey = "dailyGoalMl"
  private let nextReminderKey = "nextReminderEpochMs"
  private let snapshotDayKey = "hydrationDayKey"

  public func definition() -> ModuleDefinition {
    Name("SippLiveActivity")

    AsyncFunction("prepare") { (options: [String: Int]) async throws -> Double? in
      let prefs = try HydrationSharedStore.defaults()
      let preserve = ["interval", "sleep", "wake", "quiet", "enabled", "goal", "pause"].allSatisfy {
        prefs.integer(forKey: $0) == options[$0]
      } && prefs.string(forKey: self.snapshotDayKey) == Self.localDayKey(Date())
      prefs.set(preserve, forKey: "preserve")
      for (key, value) in options { prefs.set(value, forKey: key) }
      let next = await HydrationSharedStore.schedule(prefs, current: options["current"] ?? 0,
        goal: options["goal"] ?? 3000, manual: options["manual"] == 1)
      return next.map { $0.timeIntervalSince1970 * 1000 }
    }

    AsyncFunction("isAvailable") { () -> Bool in
      if #available(iOS 16.1, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      return false
    }

    AsyncFunction("start") { (currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) async throws -> String? in
      guard #available(iOS 16.1, *) else { return nil }
      let state = self.makeState(currentMl: currentMl, goalMl: goalMl, nextReminderEpochMs: nextReminderEpochMs)
      self.writeSnapshot(currentMl: currentMl, goalMl: goalMl, nextReminderEpochMs: nextReminderEpochMs)

      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
      if let activity = Activity<AquaFlowHydrationAttributes>.activities.first {
        await activity.update(using: state)
        for duplicate in Activity<AquaFlowHydrationAttributes>.activities.dropFirst() {
          await duplicate.end(using: state, dismissalPolicy: .immediate)
        }
        return activity.id
      }

      let attributes = AquaFlowHydrationAttributes(dayKey: Self.localDayKey(Date()))
      let activity = try Activity.request(attributes: attributes, contentState: state, pushType: nil)
      return activity.id
    }

    AsyncFunction("update") { (currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) async -> Bool in
      guard #available(iOS 16.1, *) else { return false }
      let state = self.makeState(currentMl: currentMl, goalMl: goalMl, nextReminderEpochMs: nextReminderEpochMs)
      self.writeSnapshot(currentMl: currentMl, goalMl: goalMl, nextReminderEpochMs: nextReminderEpochMs)
      let activities = Activity<AquaFlowHydrationAttributes>.activities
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
      for activity in Activity<AquaFlowHydrationAttributes>.activities {
        await activity.end(using: nil, dismissalPolicy: .immediate)
      }
    }

    Function("clearSharedData") {
      if let defaults = self.sharedDefaults() {
        for key in [self.pendingLogsKey, self.currentIntakeKey, self.dailyGoalKey, self.nextReminderKey, self.snapshotDayKey, "baseGoal", "interval", "wake", "sleep", "pause", "enabled", "quiet", "smart", "current", "goal", "manual", "preserve"] {
          defaults.removeObject(forKey: key)
        }
        WidgetCenter.shared.reloadAllTimelines()
      }
    }

    Function("getPendingHydrationLogs") { () -> String in
      guard let defaults = self.sharedDefaults(),
            let data = defaults.data(forKey: self.pendingLogsKey) else {
        return "[]"
      }
      return String(data: data, encoding: .utf8) ?? "[]"
    }

    Function("acknowledgePendingHydrationLogs") { (ids: [String]) in
      guard let defaults = self.sharedDefaults(),
            let data = defaults.data(forKey: self.pendingLogsKey),
            let pending = try? JSONDecoder().decode([SippPendingHydrationLog].self, from: data) else {
        return
      }
      let acknowledged = Set(ids)
      let remaining = pending.filter { !acknowledged.contains($0.id) }
      if let encoded = try? JSONEncoder().encode(remaining) {
        defaults.set(encoded, forKey: self.pendingLogsKey)
      }
    }
  }

  @available(iOS 16.1, *)
  private func makeState(currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) -> AquaFlowHydrationAttributes.ContentState {
    AquaFlowHydrationAttributes.ContentState(
      currentMl: max(0, currentMl),
      goalMl: max(1, goalMl),
      nextReminderAt: nextReminderEpochMs.map { Date(timeIntervalSince1970: $0 / 1000) },
      updatedAt: Date()
    )
  }

  private func writeSnapshot(currentMl: Int, goalMl: Int, nextReminderEpochMs: Double?) {
    guard let defaults = sharedDefaults() else { return }
    defaults.set(max(0, currentMl), forKey: currentIntakeKey)
    defaults.set(max(1, goalMl), forKey: dailyGoalKey)
    if let nextReminderEpochMs {
      defaults.set(nextReminderEpochMs, forKey: nextReminderKey)
    } else {
      defaults.removeObject(forKey: nextReminderKey)
    }
    defaults.set(Self.localDayKey(Date()), forKey: snapshotDayKey)
    WidgetCenter.shared.reloadAllTimelines()
  }

  private func sharedDefaults() -> UserDefaults? {
    UserDefaults(suiteName: appGroupIdentifier)
  }

  private static func localDayKey(_ date: Date) -> String {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = .current
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.string(from: date)
  }
}
#endif
