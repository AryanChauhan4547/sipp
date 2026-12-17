import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

private extension Color {
  static let ocean = Color(red: 74/255, green: 139/255, blue: 174/255)
  static let slate = Color(red: 39/255, green: 58/255, blue: 70/255)
  init(drinkHex: String) {
    let n = Int(drinkHex, radix: 16) ?? 0x4A8BAE
    self.init(red: Double(n >> 16)/255, green: Double((n >> 8) & 255)/255, blue: Double(n & 255)/255)
  }
}

@main
struct SippWidgetBundle: WidgetBundle {
  var body: some Widget {
    SippActivityWidget()
    AquaFlowHomeWidget()
  }
}

private struct SippActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: SippActivityAttributes.self) { context in
      Banner(state: context.state)
        .activityBackgroundTint(Color(uiColor: .systemBackground).opacity(0.88))
        .widgetURL(URL(string: "sipp:///"))
    } dynamicIsland: { context in
      let state = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack {
            Drop(mood: state.mood)
            VStack(alignment: .leading) {
              Text("\(state.rawMl) ml").font(.headline)
              Text("of \(state.goalMl) ml").font(.caption)
            }.monospacedDigit().lineLimit(1).minimumScaleFactor(0.68)
          }
        }
        DynamicIslandExpandedRegion(.trailing) { QuickLogButton() }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            DrinkBar(state: state)
            Text("\(state.percent)% · \(state.paceStatus)")
              .font(.caption).monospacedDigit().lineLimit(1)
              .frame(maxWidth: .infinity, alignment: .center)
              .padding(.horizontal, 18)
          }
        }
      } compactLeading: {
        Image(systemName: "drop.fill").foregroundStyle(Color.ocean)
      } compactTrailing: {
        Text("\(state.percent)%").font(.caption.bold()).monospacedDigit().fixedSize()
      } minimal: {
        HydrationRing(progress: Double(state.percent)/100, size: 21)
          .overlay { Image(systemName: "drop.fill").font(.system(size: 10)).foregroundStyle(Color.ocean) }
      }.widgetURL(URL(string: "sipp:///")).keylineTint(Color.ocean)
    }
  }
}

private struct Drop: View {
  let mood: String
  var body: some View {
    Image(systemName: "drop.fill")
      .font(.system(size: 34))
      .foregroundStyle(Color.ocean)
      .symbolVariant(mood == "goal" ? .circle : .none)
      .opacity(mood == "thirsty" ? 0.76 : 1)
  }
}

private struct DrinkBar: View {
  let state: SippActivityAttributes.ContentState
  var body: some View {
    GeometryReader { proxy in
      let parts = state.drinkSegments
      let room = max(0, proxy.size.width - CGFloat(max(0, parts.count - 1)) * 2)
      HStack(spacing: 2) {
        ForEach(parts, id: \.colorHex) { part in
          Color(drinkHex: part.colorHex).frame(width: room * CGFloat(part.ratio))
        }
      }.clipShape(Capsule())
    }.frame(height: 8)
  }
}

private struct Banner: View {
  let state: SippActivityAttributes.ContentState
  var body: some View {
    HStack(spacing: 10) {
      Drop(mood: state.mood)
      VStack(alignment: .leading, spacing: 4) {
        Text("\(state.rawMl) ml").font(.headline).monospacedDigit()
        Text("of \(state.goalMl) ml · \(state.paceStatus)").font(.subheadline).monospacedDigit()
          .foregroundStyle(.secondary).lineLimit(2).minimumScaleFactor(0.78)
        DrinkBar(state: state)
      }
      QuickLogButton().fixedSize()
    }.padding(14)
  }
}

private struct QuickLogButton: View {
  private var label: some View {
    Label("250 ml", systemImage: "plus").labelStyle(.titleAndIcon)
      .font(.subheadline.weight(.semibold)).monospacedDigit()
      .foregroundStyle(.white).padding(.horizontal, 12).padding(.vertical, 9)
      .background(Color.slate, in: Capsule())
  }
  var body: some View {
    if #available(iOSApplicationExtension 17.0, *), sharedContainer != nil {
      Button(intent: LogWaterIntent()) { label }.buttonStyle(.plain)
    } else {
      Link(destination: URL(string: "sipp:///widget-log?ml=250&source=live-activity")!) { label }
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
          Color.ocean,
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

private struct HydrationWidgetEntry: TimelineEntry {
  let date: Date
  var enabled = true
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
      enabled: defaults?.bool(forKey: "live") == true,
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
          .overlay { Image(systemName: "drop.fill").foregroundStyle(Color.ocean) }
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
      if entry.enabled { QuickLogButton() }
    }.widgetURL(URL(string: "sipp:///"))
  }

  var body: some View {
    if sharedContainer == nil {
      VStack {
        Label("Sipp", systemImage: "drop.fill")
        if family != .accessoryCircular { QuickLogButton() }
      }.widgetURL(URL(string: "sipp:///"))
    } else if family == .accessoryCircular {
      let percent = progress >= 1 ? 100 : min(99, Int((progress * 100).rounded()))
      Gauge(value: progress) { Text("Sipp") } currentValueLabel: {
        Text("\(percent)%").font(.caption.bold()).monospacedDigit().minimumScaleFactor(0.6)
      }.gaugeStyle(.accessoryCircularCapacity)
    } else if #available(iOSApplicationExtension 17.0, *) {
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
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
  }
}
