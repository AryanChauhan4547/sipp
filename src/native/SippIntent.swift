import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit
import UserNotifications

let hydrationAppGroup = "group.com.sipp.hydration"
let pendingHydrationLogsKey = "pendingHydrationLogs"
let hydrationIntakeKey = "dailyIntakeMl"
let hydrationGoalKey = "dailyGoalMl"
let nextReminderKey = "nextReminderEpochMs"
let hydrationDayKey = "hydrationDayKey"

private struct PendingHydrationLog: Codable {
  let id: String
  let drinkType: String
  let amountMl: Int
  let loggedAt: String
}

enum HydrationSharedStore {
  static func goal(_ defaults: UserDefaults, today: Bool) -> Int {
    let value = defaults.integer(forKey: today ? hydrationGoalKey : "baseGoal")
    return value > 0 ? value : 3000
  }

  static func pace(_ current: Int, _ goal: Int, _ now: Date = Date()) -> String {
    guard let defaults = try? defaults() else { return "On track" }
    let wake = defaults.integer(forKey: "wake")
    let sleep = defaults.integer(forKey: "sleep")
    let minute = Calendar.current.component(.hour, from: now) * 60 + Calendar.current.component(.minute, from: now)
    let duration = (sleep - wake + 1440) % 1440
    let elapsed = wake < sleep && minute < wake ? 0 : (minute - wake + 1440) % 1440
    let expected = duration == 0 ? 0 : Int((Double(goal * min(duration, elapsed)) / Double(duration)).rounded())
    return current >= expected ? "On track" : "Behind"
  }

  // Queue a bounded horizon because iOS may suspend JS after delivery.
  static func schedule(_ prefs: UserDefaults, current: Int, goal: Int, manual: Bool) async -> Date? {
    let center = UNUserNotificationCenter.current()
    let requests = await center.pendingNotificationRequests().filter { $0.identifier.hasPrefix("sipp-reminder-") }
    let settings = await center.notificationSettings()
    let enabled = prefs.bool(forKey: "enabled") && [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus)
    let paused = prefs.bool(forKey: "pause") && current >= goal
    let now = Date()
    let interval = Double(max(5, prefs.integer(forKey: "interval"))) * 60
    var candidate = now.addingTimeInterval(interval)
    if (!manual || !prefs.bool(forKey: "smart")) && !paused && prefs.bool(forKey: "preserve"),
       let existing = requests.compactMap({ ($0.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() }).min() {
      candidate = existing
    }
    center.removePendingNotificationRequests(withIdentifiers: requests.map { $0.identifier })
    prefs.removeObject(forKey: nextReminderKey)
    guard enabled else { return nil }
    let calendar = Calendar.current
    if paused { candidate = calendar.startOfDay(for: calendar.date(byAdding: .day, value: 1, to: now)!).addingTimeInterval(interval) }
    let start = prefs.integer(forKey: "sleep"), end = prefs.integer(forKey: "wake")
    var first: Date?
    var count = 0
    for _ in 0..<10000 {
      let minute = calendar.component(.hour, from: candidate) * 60 + calendar.component(.minute, from: candidate)
      if prefs.bool(forKey: "quiet") && (start < end ? minute >= start && minute < end : start > end && (minute >= start || minute < end)) {
        candidate = candidate.addingTimeInterval(60)
        continue
      }
      let content = UNMutableNotificationContent()
      content.title = "Time for a sip"
      content.body = "Log a drink to keep your hydration on track."
      content.sound = .default
      content.interruptionLevel = settings.timeSensitiveSetting == .enabled ? .timeSensitive : .active
      let parts = calendar.dateComponents([.year,.month,.day,.hour,.minute,.second], from: candidate)
      let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
      do {
        try await center.add(UNNotificationRequest(identifier: "sipp-reminder-ios-\(count)", content: content, trigger: trigger))
      } catch { break }
      if first == nil { first = trigger.nextTriggerDate() }
      count += 1
      if count == 48 { break }
      candidate = candidate.addingTimeInterval(interval)
    }
    if let first { prefs.set(first.timeIntervalSince1970 * 1000, forKey: nextReminderKey) }
    return first
  }

  static func defaults() throws -> UserDefaults {
    guard let defaults = UserDefaults(suiteName: hydrationAppGroup) else {
      throw IntentError.sharedStorageUnavailable
    }
    return defaults
  }

  static func localDayKey(_ date: Date = Date()) -> String {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = .current
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.string(from: date)
  }

  static func appendWaterLog() throws -> AquaFlowHydrationAttributes.ContentState {
    let defaults = try defaults()
    let now = Date()
    let todayKey = localDayKey(now)
    let snapshotIsToday = defaults.string(forKey: hydrationDayKey) == todayKey
    let currentMl = (snapshotIsToday ? defaults.integer(forKey: hydrationIntakeKey) : 0) + 250
    let goalMl = goal(defaults, today: snapshotIsToday)
    let nextReminderEpochMs = defaults.double(forKey: nextReminderKey)
    let nextReminderAt = nextReminderEpochMs > 0
      ? Date(timeIntervalSince1970: nextReminderEpochMs / 1000)
      : nil

    let pendingData = defaults.data(forKey: pendingHydrationLogsKey) ?? Data()
    let pendingLogs = (try? JSONDecoder().decode([PendingHydrationLog].self, from: pendingData)) ?? []
    let loggedAt = ISO8601DateFormatter().string(from: now)
    let nextLog = PendingHydrationLog(
      id: UUID().uuidString,
      drinkType: "Water",
      amountMl: 250,
      loggedAt: loggedAt
    )
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    defaults.set(try encoder.encode(pendingLogs + [nextLog]), forKey: pendingHydrationLogsKey)
    defaults.set(currentMl, forKey: hydrationIntakeKey)
    defaults.set(goalMl, forKey: hydrationGoalKey)
    defaults.set(todayKey, forKey: hydrationDayKey)

    return AquaFlowHydrationAttributes.ContentState(
      currentMl: currentMl,
      goalMl: goalMl,
      nextReminderAt: nextReminderAt,
      updatedAt: now
    )
  }
}

private enum IntentError: LocalizedError {
  case sharedStorageUnavailable

  var errorDescription: String? {
    switch self {
    case .sharedStorageUnavailable:
      return "Sipp could not access its shared hydration data."
    }
  }
}

@available(iOS 17.0, *)
struct LogWater250Intent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Log 250 ml of water"
  static var description = IntentDescription("Add 250 ml of water to today's hydration.")
  static var openAppWhenRun = false

  func perform() async throws -> some IntentResult {
    var state = try HydrationSharedStore.appendWaterLog()
    let defaults = try HydrationSharedStore.defaults()
    defaults.set(true, forKey: "preserve")
    state.nextReminderAt = await HydrationSharedStore.schedule(defaults, current: state.currentMl, goal: state.goalMl, manual: true)
    if #available(iOS 16.1, *) {
      for activity in Activity<AquaFlowHydrationAttributes>.activities {
        if state.currentMl >= state.goalMl || activity.attributes.dayKey != HydrationSharedStore.localDayKey() {
          await activity.end(ActivityContent(state: state, staleDate: nil), dismissalPolicy: .immediate)
        } else {
          await activity.update(ActivityContent(state: state, staleDate: state.nextReminderAt))
        }
      }
    }
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}

