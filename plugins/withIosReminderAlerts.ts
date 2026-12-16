import { withAppDelegate, type ConfigPlugin } from 'expo/config-plugins';

// Notifee installs its delegate on didFinishLaunchingNotification. It forwards
// Swift-scheduled reminders to the original delegate while Sipp is in front.
const delegate = `
extension AppDelegate: UNUserNotificationCenterDelegate {
  nonisolated func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    let id = notification.request.identifier
    let reminder = id.hasPrefix("sipp-reminder-ios-") || id == "sipp-preview" || id == "sipp-lock-preview"
    completionHandler(reminder ? [.banner, .list, .sound] : [])
  }
}
`;

const withIosReminderAlerts: ConfigPlugin = (config) =>
  withAppDelegate(config, (mod) => {
    const app = mod.modResults;
    if (
      app.contents.includes(
        'extension AppDelegate: UNUserNotificationCenterDelegate',
      )
    )
      return mod;
    const launch = /didFinishLaunchingWithOptions launchOptions:[^{]+\{/;
    if (app.language !== 'swift' || !launch.test(app.contents)) {
      throw new Error(
        'Sipp needs a Swift AppDelegate with didFinishLaunchingWithOptions.',
      );
    }
    const contents = app.contents.replace(
      launch,
      `$&
    UNUserNotificationCenter.current().delegate = self`,
    );
    app.contents = 'import UserNotifications\n' + contents + '\n' + delegate;
    return mod;
  });

export default withIosReminderAlerts;
