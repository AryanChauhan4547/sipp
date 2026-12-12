import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

private let hydrationAppGroup = "group.com.sipp.hydration"
private let pendingHydrationLogsKey = "pendingHydrationLogs"
private let hydrationIntakeKey = "dailyIntakeMl"
private let hydrationGoalKey = "dailyGoalMl"
private let nextReminderKey = "nextReminderEpochMs"
private let hydrationDayKey = "hydrationDayKey"

private struct PendingHydrationLog: Codable {
  let id: String
  let drinkType: String
  let amountMl: Int
  let loggedAt: String
}

private extension AquaFlowHydrationAttributes.ContentState {
  var progress: Double {
    min(max(Double(currentMl) / Double(max(goalMl, 1)), 0), 1)
  }

  var percentage: Int {
    Int((Double(currentMl) / Double(max(goalMl, 1)) * 100).rounded())
  }
}

private enum HydrationSharedStore {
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
    let goalMl = max(defaults.integer(forKey: hydrationGoalKey), 1)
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

struct LogWater250Intent: AppIntent {
  static var title: LocalizedStringResource = "Log 250 ml of water"
  static var description = IntentDescription("Add 250 ml of water to today's hydration.")
  static var openAppWhenRun = true

  func perform() async throws -> some IntentResult {
    let state = try HydrationSharedStore.appendWaterLog()
    if #available(iOS 16.1, *) {
      for activity in Activity<AquaFlowHydrationAttributes>.activities {
        await activity.update(using: state)
      }
    }
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}

@main
struct AquaFlowWidgetBundle: WidgetBundle {
  var body: some Widget {
    AquaFlowLiveActivity()
    AquaFlowHomeWidget()
  }
}

struct AquaFlowLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: AquaFlowHydrationAttributes.self) { context in
      LiveActivityLockScreenView(state: context.state)
        .activityBackgroundTint(Color(red: 0.035, green: 0.07, blue: 0.065))
        .activitySystemActionForegroundColor(.white)
        .widgetURL(URL(string: "sipp:///"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HydrationRing(progress: context.state.progress, size: 38)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text("\(context.state.percentage)%")
            .font(.system(size: 17, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
        }
        DynamicIslandExpandedRegion(.center) {
          Text("Sipp")
            .font(.system(size: 13, weight: .semibold, design: .rounded))
            .foregroundStyle(.white.opacity(0.9))
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(spacing: 10) {
            HydrationProgress(state: context.state)
            HStack {
              reminderLabel(context.state.nextReminderAt)
              Spacer(minLength: 8)
              QuickLogButton()
            }
          }
          .padding(.top, 6)
        }
      } compactLeading: {
        Image(systemName: "drop.fill")
          .foregroundStyle(Color(red: 0.35, green: 0.85, blue: 0.78))
      } compactTrailing: {
        Text("\(context.state.percentage)%")
          .font(.system(size: 12, weight: .bold, design: .rounded))
          .foregroundStyle(.white)
      } minimal: {
        HydrationRing(progress: context.state.progress, size: 20)
      }
      .keylineTint(Color(red: 0.28, green: 0.82, blue: 0.74))
    }
  }
}

private struct LiveActivityLockScreenView: View {
  let state: AquaFlowHydrationAttributes.ContentState

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 9) {
        Image(systemName: "drop.fill")
          .foregroundStyle(Color(red: 0.35, green: 0.85, blue: 0.78))
        Text("Sipp")
          .font(.system(size: 16, weight: .semibold, design: .rounded))
          .foregroundStyle(.white)
        Spacer()
        Text("\(state.percentage)%")
          .font(.system(size: 15, weight: .bold, design: .rounded))
          .foregroundStyle(Color(red: 0.35, green: 0.85, blue: 0.78))
      }
      HydrationProgress(state: state)
      HStack(alignment: .center) {
        VStack(alignment: .leading, spacing: 3) {
          Text("\(state.currentMl) / \(state.goalMl) ml")
            .font(.system(size: 15, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
          reminderLabel(state.nextReminderAt)
        }
        Spacer(minLength: 8)
        QuickLogButton()
      }
    }
    .padding(16)
  }
}

private struct HydrationProgress: View {
  let state: AquaFlowHydrationAttributes.ContentState

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      ProgressView(value: state.progress)
        .tint(Color(red: 0.35, green: 0.85, blue: 0.78))
      Text("\(state.currentMl) / \(state.goalMl) ml")
        .font(.system(size: 12, weight: .medium, design: .rounded))
        .foregroundStyle(.white.opacity(0.8))
    }
  }
}

private struct HydrationRing: View {
  let progress: Double
  let size: CGFloat

  var body: some View {
    ZStack {
      Circle().stroke(.white.opacity(0.2), lineWidth: max(2, size * 0.1))
      Circle()
        .trim(from: 0, to: progress)
        .stroke(
          Color(red: 0.35, green: 0.85, blue: 0.78),
          style: StrokeStyle(lineWidth: max(2, size * 0.1), lineCap: .round)
        )
        .rotationEffect(.degrees(-90))
    }
    .frame(width: size, height: size)
    .accessibilityLabel("Hydration progress")
    .accessibilityValue("\(Int(progress * 100)) percent")
  }
}

private struct QuickLogButton: View {
  var body: some View {
    if #available(iOSApplicationExtension 17.0, *) {
      Button(intent: LogWater250Intent()) {
        Label("+250 ml", systemImage: "plus")
          .font(.system(size: 12, weight: .bold, design: .rounded))
          .labelStyle(.titleAndIcon)
          .foregroundStyle(Color(red: 0.035, green: 0.07, blue: 0.065))
          .padding(.horizontal, 11)
          .padding(.vertical, 8)
          .background(Color(red: 0.35, green: 0.85, blue: 0.78), in: Capsule())
      }
      .buttonStyle(.plain)
    } else {
      Link(destination: URL(string: "sipp:///widget-log?ml=250&source=live-activity")!) {
        Label("+250 ml", systemImage: "plus")
          .font(.system(size: 12, weight: .bold, design: .rounded))
          .labelStyle(.titleAndIcon)
          .foregroundStyle(Color(red: 0.035, green: 0.07, blue: 0.065))
          .padding(.horizontal, 11)
          .padding(.vertical, 8)
          .background(Color(red: 0.35, green: 0.85, blue: 0.78), in: Capsule())
      }
    }
  }
}

@ViewBuilder
private func reminderLabel(_ date: Date?) -> some View {
  if let date {
    HStack(spacing: 4) {
      Image(systemName: "bell")
      Text("Next reminder \(date, style: .relative)")
    }
    .font(.system(size: 11, weight: .medium, design: .rounded))
    .foregroundStyle(.white.opacity(0.68))
  } else {
    Text("Reminders paused")
      .font(.system(size: 11, weight: .medium, design: .rounded))
      .foregroundStyle(.white.opacity(0.68))
  }
}

private struct HydrationWidgetEntry: TimelineEntry {
  let date: Date
  let currentMl: Int
  let goalMl: Int
}

private struct HydrationWidgetProvider: TimelineProvider {
  func placeholder(in context: Context) -> HydrationWidgetEntry {
    HydrationWidgetEntry(date: Date(), currentMl: 1250, goalMl: 3000)
  }

  func getSnapshot(in context: Context, completion: @escaping (HydrationWidgetEntry) -> Void) {
    completion(readEntry())
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<HydrationWidgetEntry>) -> Void) {
    let entry = readEntry()
    completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(30 * 60))))
  }

  private func readEntry() -> HydrationWidgetEntry {
    let defaults = UserDefaults(suiteName: hydrationAppGroup)
    let isToday = defaults?.string(forKey: hydrationDayKey) == HydrationSharedStore.localDayKey()
    return HydrationWidgetEntry(
      date: Date(),
      currentMl: isToday ? max(0, defaults?.integer(forKey: hydrationIntakeKey) ?? 0) : 0,
      goalMl: max(1, defaults?.integer(forKey: hydrationGoalKey) ?? 3000)
    )
  }
}

private struct HydrationHomeWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: HydrationWidgetEntry

  private var progress: Double {
    min(max(Double(entry.currentMl) / Double(max(entry.goalMl, 1)), 0), 1)
  }

  var body: some View {
    HStack(spacing: 14) {
      HydrationRing(progress: progress, size: family == .systemSmall ? 58 : 72)
        .overlay {
          Image(systemName: "drop.fill")
            .font(.system(size: family == .systemSmall ? 17 : 20, weight: .semibold))
            .foregroundStyle(Color(red: 0.35, green: 0.85, blue: 0.78))
        }
      VStack(alignment: .leading, spacing: 5) {
        Text("Sipp")
          .font(.system(size: 13, weight: .semibold, design: .rounded))
          .foregroundStyle(.white.opacity(0.8))
        Text("\(entry.currentMl) ml")
          .font(.system(size: family == .systemSmall ? 18 : 22, weight: .bold, design: .rounded))
          .foregroundStyle(.white)
          .minimumScaleFactor(0.8)
          .lineLimit(1)
        Text("of \(entry.goalMl) ml")
          .font(.system(size: 11, weight: .medium, design: .rounded))
          .foregroundStyle(.white.opacity(0.65))
      }
      if family == .systemMedium {
        Spacer(minLength: 0)
        Text("\(Int((Double(entry.currentMl) / Double(max(entry.goalMl, 1)) * 100).rounded()))%")
          .font(.system(size: 25, weight: .bold, design: .rounded))
          .foregroundStyle(Color(red: 0.35, green: 0.85, blue: 0.78))
      }
    }
    .padding(16)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .background(Color(red: 0.035, green: 0.07, blue: 0.065))
    .widgetURL(URL(string: "sipp:///"))
  }
}

struct AquaFlowHomeWidget: Widget {
  let kind = "AquaFlowHydrationWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: HydrationWidgetProvider()) { entry in
      HydrationHomeWidgetView(entry: entry)
    }
    .configurationDisplayName("Sipp Hydration")
    .description("See today's hydration progress at a glance.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
