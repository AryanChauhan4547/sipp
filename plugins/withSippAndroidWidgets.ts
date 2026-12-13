import fs from 'node:fs/promises';
import path from 'node:path';
import {
  type ConfigPlugin,
  withAndroidManifest,
  withMainActivity,
  withDangerousMod,
} from 'expo/config-plugins';

const widgets = [
  ['Hero', 'Hero Tracker', 4, 3, 260, 188],
  ['QuickAdd', 'Quick-Add', 4, 1, 260, 70],
  ['Ring', 'Hydro Ring', 2, 2, 116, 130],
  ['Reminder', 'Drink Reminder', 2, 2, 116, 130],
] as const;
const prefix = 'com.sipp.hydration.widget.Sipp';
const ns = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const withSippAndroidWidgets: ConfigPlugin = (config) => {
  // A process restarted by a widget tap can restore MainActivity's old launch
  // intent before Expo Router subscribes. Keep the incoming deep link readable.
  withMainActivity(config, (mod) => {
    const activity = mod.modResults;
    const marker = 'class MainActivity : ReactActivity() {';
    if (activity.contents.includes('override fun onNewIntent(')) return mod;
    if (activity.language !== 'kt' || !activity.contents.includes(marker))
      throw new Error('Cannot locate the Expo MainActivity for widget links.');
    activity.contents = activity.contents.replace(
      marker,
      `${marker}
  override fun onNewIntent(intent: android.content.Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }
`,
    );
    return mod;
  });
  withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application![0];
    const receivers = (app.receiver ??= []);
    for (const [kind, title] of widgets) {
      const name = prefix + kind + 'WidgetProvider';
      const provider = {
        $: {
          'android:name': name,
          'android:label': 'Sipp ' + title,
          'android:exported': 'false' as const,
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.appwidget.action.APPWIDGET_UPDATE',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/sipp_' + kind.toLowerCase(),
            },
          },
        ],
      };
      if (!receivers.some((r) => r.$['android:name'] === name))
        receivers.push(provider);
    }
    const name = prefix + 'WidgetActionReceiver';
    if (!receivers.some((r) => r.$['android:name'] === name))
      receivers.push({
        $: { 'android:name': name, 'android:exported': 'false' as const },
        'intent-filter': [
          {
            action: [
              'BOOT_COMPLETED',
              'TIME_SET',
              'TIMEZONE_CHANGED',
              'DATE_CHANGED',
            ].map((action) => ({
              $: { 'android:name': 'android.intent.action.' + action },
            })),
          },
        ],
      });
    return mod;
  });
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const main = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main',
      );
      const src = path.join(
        mod.modRequest.projectRoot,
        'plugins/androidWidgets',
      );
      await fs.cp(
        path.join(src, 'java'),
        path.join(main, 'java/com/sipp/hydration/widget'),
        { recursive: true },
      );
      await fs.cp(path.join(src, 'res'), path.join(main, 'res'), {
        recursive: true,
      });
      await fs.mkdir(path.join(main, 'res/xml'), { recursive: true });
      for (const [kind, , w, h, width, height] of widgets) {
        const key = 'sipp_' + kind.toLowerCase();
        await fs.writeFile(
          path.join(main, 'res/xml', key + '.xml'),
          `<appwidget-provider ${ns}
 android:minWidth="${width}dp" android:minHeight="${height}dp"
 android:targetCellWidth="${w}" android:targetCellHeight="${h}"
 android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"
 android:updatePeriodMillis="0" android:initialLayout="@layout/${key}"
 android:previewLayout="@layout/${key}" android:previewImage="@drawable/${key}_preview"/>`,
        );
      }
      return mod;
    },
  ]);
};
export default withSippAndroidWidgets;
