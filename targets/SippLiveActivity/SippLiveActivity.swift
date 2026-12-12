import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

struct SippHydrationAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var intakeMl: Int
        var goalMl: Int
        var updatedAt: Date
    }

    var dayKey: String
}

struct SippLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SippHydrationAttributes.self) { context in
            HStack(spacing: 16) {
                Image(systemName: "drop.fill")
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(Color(red: 0.09, green: 0.56, blue: 0.47))
                VStack(alignment: .leading, spacing: 7) {
                    Text("Sipp hydration")
                        .font(.headline)
                    ProgressView(
                        value: Double(context.state.intakeMl),
                        total: Double(max(context.state.goalMl, 1))
                    )
                    Text("(context.state.intakeMl) of (context.state.goalMl) ml")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
            }
            .padding(16)
            .activityBackgroundTint(Color(red: 0.92, green: 0.97, blue: 0.95))
            .activitySystemActionForegroundColor(Color(red: 0.07, green: 0.32, blue: 0.28))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "drop.fill")
                        .foregroundStyle(Color(red: 0.09, green: 0.56, blue: 0.47))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("(context.state.intakeMl) ml")
                        .font(.headline)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 10) {
                        ProgressView(
                            value: Double(context.state.intakeMl),
                            total: Double(max(context.state.goalMl, 1))
                        )
                        HStack {
                            Text("Goal (context.state.goalMl) ml")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            Spacer()
                            Button(intent: SippQuickLogIntent()) {
                                Text("+250 ml")
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(Color(red: 0.09, green: 0.56, blue: 0.47))
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: "drop.fill")
                    .foregroundStyle(Color(red: 0.09, green: 0.56, blue: 0.47))
            } compactTrailing: {
                Text("(min(context.state.intakeMl * 100 / max(context.state.goalMl, 1), 100))%")
                    .font(.caption2)
            } minimal: {
                Image(systemName: "drop.fill")
                    .foregroundStyle(Color(red: 0.09, green: 0.56, blue: 0.47))
            }
            .keylineTint(Color(red: 0.09, green: 0.56, blue: 0.47))
        }
    }
}

@main
struct SippLiveActivityBundle: WidgetBundle {
    var body: some Widget {
        SippLiveActivityWidget()
    }
}

struct SippQuickLogIntent: AppIntent {
    static var title: LocalizedStringResource = "Log 250 ml"
    static var description = IntentDescription("Queue a 250 ml water log for Sipp.")
    static var openAppWhenRun = true

    func perform() async throws -> some IntentResult {
        let defaults = UserDefaults(suiteName: "group.com.sipp.hydration")
        let pendingTotal = defaults?.integer(forKey: "sipp.pendingHydrationMl") ?? 0
        defaults?.set(pendingTotal + 250, forKey: "sipp.pendingHydrationMl")
        return .result()
    }
}
