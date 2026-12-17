import Darwin
import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit
import UserNotifications

let hydrationAppGroup = "group.com.sipp.hydration"
// Personal Team builds can use ActivityKit but cannot share an App Group.
let sharedContainer = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: hydrationAppGroup)
let hydrationDomain = sharedContainer == nil ? "sipp.local.reminders" : hydrationAppGroup
let pendingHydrationLogsKey = "pendingIntentLogs"
let hydrationIntakeKey = "dailyIntakeMl"
let hydrationGoalKey = "dailyGoalMl"
let nextReminderKey = "nextReminderEpochMs"
let hydrationDayKey = "hydrationDayKey"

struct PendingHydrationLog: Codable {
  let id: String
  let drinkType: String
  let amountMl: Int
  let timestamp: String
  enum CodingKeys: String, CodingKey { case id, drinkType, amountMl, timestamp, loggedAt }
  init(id: String, amountMl: Int, timestamp: String) {
    self.id = id
    self.amountMl = amountMl
    self.timestamp = timestamp
    drinkType = "Water"
  }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = try c.decode(String.self, forKey: .id)
    amountMl = try c.decode(Int.self, forKey: .amountMl)
    drinkType = try c.decode(String.self, forKey: .drinkType)
    timestamp = try c.decodeIfPresent(String.self, forKey: .timestamp) ?? c.decode(String.self, forKey: .loggedAt)
  }
  func encode(to encoder: Encoder) throws {
    var c = encoder.container(keyedBy: CodingKeys.self)
    try c.encode(id, forKey: .id)
    try c.encode(amountMl, forKey: .amountMl)
    try c.encode(drinkType, forKey: .drinkType)
    try c.encode(timestamp, forKey: .timestamp)
  }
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
    prefs.set(settings.soundSetting == .enabled, forKey: "alertSoundEnabled")
    prefs.set(settings.alertSetting == .enabled, forKey: "alertBannerEnabled")
    let enabled = prefs.bool(forKey: "enabled") && [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus)
    let paused = prefs.bool(forKey: "pause") && current >= goal
    let now = Date()
    let interval = Double(max(5, prefs.integer(forKey: "interval"))) * 60
    var candidate = now.addingTimeInterval(interval)
    if (!manual || !prefs.bool(forKey: "smart")) && !paused && prefs.bool(forKey: "preserve"),
       let existing = requests.compactMap({ ($0.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() }).min() {
      candidate = existing
    }
    // Reuse identifiers so the system replaces each alert without an empty queue.
    var obsolete = Set(requests.map { $0.identifier })
    guard enabled else {
      center.removePendingNotificationRequests(withIdentifiers: Array(obsolete))
      prefs.removeObject(forKey: nextReminderKey)
      return nil
    }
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
      content.body = "Tap to log 250 ml of water."
      content.userInfo = ["sippWaterTap": UUID().uuidString]
      content.sound = UNNotificationSound(named: UNNotificationSoundName("sipp-water.wav"))
      content.interruptionLevel = settings.timeSensitiveSetting == .enabled ? .timeSensitive : .active
      let parts = calendar.dateComponents([.year,.month,.day,.hour,.minute,.second], from: candidate)
      let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
      let identifier = "sipp-reminder-ios-\(count)"
      do {
        try await center.add(UNNotificationRequest(identifier: identifier, content: content, trigger: trigger))
        obsolete.remove(identifier)
      } catch {
        if count == 0 {
          return requests.compactMap { ($0.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() }.min()
        }
        break
      }
      if first == nil { first = trigger.nextTriggerDate() }
      count += 1
      if count == 48 { break }
      candidate = candidate.addingTimeInterval(interval)
    }
    if !obsolete.isEmpty {
      center.removePendingNotificationRequests(withIdentifiers: Array(obsolete))
    }
    prefs.removeObject(forKey: nextReminderKey)
    if let first { prefs.set(first.timeIntervalSince1970 * 1000, forKey: nextReminderKey) }
    return first
  }

  static func defaults() throws -> UserDefaults {
    guard let defaults = UserDefaults(suiteName: hydrationDomain) else {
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

  static let drinks = ["Water", "Milk", "Electrolytes", "Coffee", "Tea", "soft_drink"]

  static func locked<T>(_ operation: (UserDefaults) throws -> T) throws -> T {
    guard let container = sharedContainer ?? FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first
      else { throw IntentError.sharedStorageUnavailable }
    let descriptor = open(container.appendingPathComponent("intent.lock").path, O_CREAT | O_RDWR, 0o600)
    guard descriptor >= 0 else { throw IntentError.sharedStorageUnavailable }
    defer { close(descriptor) }
    guard flock(descriptor, LOCK_EX) == 0 else { throw IntentError.sharedStorageUnavailable }
    defer { flock(descriptor, LOCK_UN) }
    let store = try defaults()
    store.synchronize()
    defer { store.synchronize() }
    return try operation(store)
  }

  static func pending(_ store: UserDefaults) throws -> [PendingHydrationLog] {
    guard let data = store.data(forKey: pendingHydrationLogsKey) ?? store.data(forKey: "pendingHydrationLogs") else { return [] }
    return try JSONDecoder().decode([PendingHydrationLog].self, from: data)
  }

  static func appendWaterLog() throws -> SippActivityAttributes.ContentState {
    try locked { store in
      guard store.integer(forKey: "live") == 1 else { throw IntentError.sharedStorageUnavailable }
      let now = Date()
      let today = localDayKey(now)
      let sameDay = store.string(forKey: hydrationDayKey) == today
      let current = (sameDay ? store.integer(forKey: hydrationIntakeKey) : 0) + 250
      let target = goal(store, today: sameDay)
      var volumes = store.array(forKey: "drinkVolumes") as? [Int] ?? []
      if sameDay && volumes.count == 5 { volumes.append(0) }
      if !sameDay || volumes.count != drinks.count { volumes = Array(repeating: 0, count: drinks.count) }
      volumes[0] += 250
      var logs = try pending(store)
      logs.append(PendingHydrationLog(id: UUID().uuidString, amountMl: 250, timestamp: ISO8601DateFormatter().string(from: now)))
      store.set(try JSONEncoder().encode(logs), forKey: pendingHydrationLogsKey)
      store.set(volumes, forKey: "drinkVolumes")
      store.set(current, forKey: hydrationIntakeKey)
      store.set(target, forKey: hydrationGoalKey)
      store.set(today, forKey: hydrationDayKey)
      return SippActivityAttributes.ContentState(currentMl: current, goalMl: target, volumes: volumes, nextReminderAt: nil)
    }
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
struct LogWaterIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Log 250 ml of water"
  static var description = IntentDescription("Add 250 ml of water to today's hydration.")
  static var openAppWhenRun = false

  func perform() async throws -> some IntentResult {
    let state = try HydrationSharedStore.appendWaterLog()
    let defaults = try HydrationSharedStore.defaults()
    defaults.set(true, forKey: "preserve")
    for activity in Activity<SippActivityAttributes>.activities {
      if state.currentMl >= state.goalMl || activity.attributes.dayKey != HydrationSharedStore.localDayKey() {
        await activity.end(ActivityContent(state: state, staleDate: nil), dismissalPolicy: .immediate)
      } else {
        await activity.update(ActivityContent(state: state, staleDate: state.nextReminderAt))
      }
    }
    WidgetCenter.shared.reloadAllTimelines()
    _ = await HydrationSharedStore.schedule(defaults, current: state.currentMl, goal: state.goalMl, manual: true)
    return .result()
  }
}

