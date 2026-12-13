import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

private extension AquaFlowHydrationAttributes.ContentState {
  var progress: Double {
    min(max(Double(currentMl) / Double(max(goalMl, 1)), 0), 1)
  }

  var percentage: Int {
    Int(progress * 100)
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
          Text(HydrationSharedStore.pace(context.state.currentMl, context.state.goalMl))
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
          Text(HydrationSharedStore.pace(state.currentMl, state.goalMl))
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
      Circle().stroke(Color.gray.opacity(0.32), lineWidth: max(2, size * 0.1))
      Circle()
        .trim(from: 0, to: progress)
        .stroke(
          Color(red: 0.35, green: 0.85, blue: 0.78),
          style: StrokeStyle(lineWidth: max(2, size * 0.1), lineCap: .round)
        )
        .rotationEffect(.degrees(-90))
        .animation(.easeOut(duration: 0.45), value: progress)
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
        Label("250 ml", systemImage: "plus")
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
        Label("250 ml", systemImage: "plus")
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
  if let date, date > Date() {
    HStack(spacing: 4) {
      Image(systemName: "bell")
      Text(timerInterval: Date()...date, countsDown: true).monospacedDigit().frame(width: 74)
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
      goalMl: defaults.map { HydrationSharedStore.goal($0, today: isToday) } ?? 3000
    )
  }
}

private struct HydrationHomeWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: HydrationWidgetEntry

  private var progress: Double {
    min(max(Double(entry.currentMl) / Double(max(entry.goalMl, 1)), 0), 1)
  }

  @Environment(\.colorScheme) private var scheme
  private var background: Color { scheme == .dark ? .black : Color(red: 0.94, green: 0.99, blue: 1) }

  private var content: some View {
    VStack(spacing: 7) {
      HStack(spacing: 10) {
        HydrationRing(progress: progress, size: family == .systemSmall ? 38 : 62)
          .overlay { Image(systemName: "drop.fill").foregroundStyle(.cyan) }
        VStack(alignment: .leading, spacing: 2) {
          Text("Sipp").font(.caption.bold())
          Text("\(entry.currentMl) ml").font(.headline.monospacedDigit())
          Text("of \(entry.goalMl) ml").font(.caption2).foregroundStyle(.secondary)
        }.lineLimit(1).minimumScaleFactor(0.65)
        if family == .systemMedium {
          Spacer()
          Text("\(Int(progress * 100))%").font(.title.bold())
        }
      }
      QuickLogButton()
    }.widgetURL(URL(string: "sipp:///"))
  }

  var body: some View {
    if #available(iOSApplicationExtension 17.0, *) {
      content.containerBackground(for: .widget) { background }
    } else {
      content.padding(10).frame(maxWidth: .infinity, maxHeight: .infinity).background(background)
    }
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
