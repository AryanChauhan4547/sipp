import fs from 'node:fs/promises';
import path from 'node:path';
import {
  type ConfigPlugin,
  withAndroidManifest,
  withGradleProperties,
  withDangerousMod,
} from 'expo/config-plugins';

type ManifestItem = {
  $?: Record<string, string>;
  'intent-filter'?: Array<{ action?: Array<{ $?: Record<string, string> }> }>;
  'meta-data'?: Array<{ $: Record<string, string> }>;
};

type AndroidManifest = {
  manifest: {
    'uses-permission'?: Array<{ $: Record<string, string> }>;
    application?: Array<{
      $?: Record<string, string>;
      receiver?: ManifestItem[];
      service?: ManifestItem[];
    }>;
  };
};

const PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'android.permission.FOREGROUND_SERVICE',
] as const;

function ensurePermission(manifest: AndroidManifest['manifest'], permission: string): void {
  const permissions = manifest['uses-permission'] ?? [];
  if (!permissions.some((entry) => entry.$['android:name'] === permission)) {
    permissions.push({ $: { 'android:name': permission } });
  }
  manifest['uses-permission'] = permissions;
}

function ensureComponent(
  components: ManifestItem[],
  className: string,
  attributes: Record<string, string>,
  actions: readonly string[] = [],
  metadata?: Record<string, string>,
): void {
  let component = components.find((entry) => entry.$?.['android:name'] === className);
  if (!component) {
    component = { $: { 'android:name': className, ...attributes } };
    components.push(component);
  } else {
    component.$ = { ...component.$, ...attributes };
  }

  if (actions.length > 0) {
    const filters = component['intent-filter'] ?? [];
    const existingActions = new Set(filters.flatMap((filter) => (filter.action ?? []).map((action) => action.$?.['android:name'] ?? '')));
    const missing = actions.filter((action) => !existingActions.has(action));
    for (const action of missing) {
      filters.push({ action: [{ $: { 'android:name': action } }] });
    }
    component['intent-filter'] = filters;
  }

  if (metadata) {
    const entries = component['meta-data'] ?? [];
    const metadataName = metadata['android:name'];
    const existing = entries.find((entry) => entry.$['android:name'] === metadataName);
    if (existing) existing.$ = metadata;
    else entries.push({ $: metadata });
    component['meta-data'] = entries;
  }
}

function withHydrationManifest(config: Parameters<ConfigPlugin>[0]) {
  return withAndroidManifest(config, (modConfig) => {
    const typed = modConfig.modResults as unknown as AndroidManifest;
    for (const permission of PERMISSIONS) ensurePermission(typed.manifest, permission);

    const application = typed.manifest.application?.[0];
    if (!application) throw new Error('Sipp Android manifest is missing its application node.');
    application.receiver ??= [];
    application.service ??= [];

    ensureComponent(application.service, 'app.notifee.core.ReceiverService', { 'android:exported': 'false' });
    ensureComponent(application.service, 'app.notifee.core.ForegroundService', {
      'android:exported': 'false',
      'android:foregroundServiceType': 'shortService',
    });
    ensureComponent(
      application.receiver,
      'app.notifee.core.RebootBroadcastReceiver',
      { 'android:exported': 'false' },
      ['android.intent.action.BOOT_COMPLETED', 'android.intent.action.QUICKBOOT_POWERON', 'com.htc.intent.action.QUICKBOOT_POWERON'],
    );
    ensureComponent(
      application.receiver,
      'app.notifee.core.AlarmPermissionBroadcastReceiver',
      { 'android:exported': 'true' },
      ['android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED'],
    );
    ensureComponent(
      application.receiver,
      'app.notifee.core.NotificationAlarmReceiver',
      { 'android:exported': 'false' },
      ['android.intent.action.BOOT_COMPLETED', 'android.intent.action.QUICKBOOT_POWERON', 'com.htc.intent.action.QUICKBOOT_POWERON'],
    );
    ensureComponent(
      application.receiver,
      'com.sipp.hydration.widget.SippHydrationWidgetProvider',
      {
        'android:exported': 'true',
        'android:label': 'Sipp hydration',
        'android:permission': 'android.permission.BIND_APPWIDGET',
      },
      ['android.appwidget.action.APPWIDGET_UPDATE'],
      {
        'android:name': 'android.appwidget.provider',
        'android:resource': '@xml/sipp_hydration_widget_info',
      },
    );
    return modConfig;
  });
}

function withHydrationWidgetFiles(config: Parameters<ConfigPlugin>[0]) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const packageName = modConfig.android?.package ?? 'com.sipp.hydration';
      const packagePath = packageName.replaceAll('.', path.sep);
      const sourceRoot = path.join(modConfig.modRequest.platformProjectRoot, 'app', 'src', 'main');
      const kotlinPath = path.join(sourceRoot, 'java', packagePath, 'widget', 'SippHydrationWidgetProvider.kt');
      const layoutPath = path.join(sourceRoot, 'res', 'layout', 'sipp_hydration_widget.xml');
      const widgetInfoPath = path.join(sourceRoot, 'res', 'xml', 'sipp_hydration_widget_info.xml');

      await Promise.all([
        fs.mkdir(path.dirname(kotlinPath), { recursive: true }),
        fs.mkdir(path.dirname(layoutPath), { recursive: true }),
        fs.mkdir(path.dirname(widgetInfoPath), { recursive: true }),
      ]);

      const kotlin = `package ${packageName}.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import ${packageName}.R

class SippHydrationWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
    appWidgetIds.forEach { appWidgetId ->
      val views = RemoteViews(context.packageName, R.layout.sipp_hydration_widget)
      val prefs = context.getSharedPreferences("sipp_widget", 0)
      val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
      val current = if (today == prefs.getString("day", "")) prefs.getInt("ml", 0) else 0
      val goal = prefs.getInt("goal", 3000).coerceAtLeast(1)
      val bitmap = Bitmap.createBitmap(128,128,Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 12f
        strokeCap = Paint.Cap.ROUND
        color = 0xff29433e.toInt()
      }
      canvas.drawCircle(64f,64f,55f,paint)
      paint.color = 0xff61e7df.toInt()
      canvas.drawArc(9f,9f,119f,119f,-90f,360f * current.coerceIn(0,goal) / goal,false,paint)
      views.setImageViewBitmap(R.id.widget_ring, bitmap)
      views.setTextViewText(R.id.widget_title, "Sipp · " + current + " / " + goal + " ml")
      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: return@forEach
      launchIntent.action = Intent.ACTION_VIEW
      launchIntent.data = Uri.parse("sipp:///widget-log?ml=250&source=android-widget")
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      val pendingIntent = PendingIntent.getActivity(
        context,
        appWidgetId,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      views.setOnClickPendingIntent(R.id.widget_add_250, pendingIntent)
      manager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

      const layout = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="14dp"
    android:background="#10211E">
    <ImageView android:id="@+id/widget_ring" android:layout_width="44dp" android:layout_height="44dp" android:layout_gravity="center_horizontal" android:contentDescription="Daily hydration" />
    <TextView
        android:id="@+id/widget_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Sipp hydration"
        android:textColor="#DDF9F0"
        android:textSize="13sp"
        android:textStyle="bold" />
    <Button
        android:id="@+id/widget_add_250"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:contentDescription="Open Sipp and log 250 milliliters of water"
        android:text="+250 ml water"
        android:textAllCaps="false" />
</LinearLayout>
`;

      const widgetInfo = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="120dp"
    android:minHeight="144dp"
    android:minResizeWidth="120dp"
    android:minResizeHeight="144dp"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/sipp_hydration_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

      await Promise.all([
        fs.writeFile(kotlinPath, kotlin),
        fs.writeFile(layoutPath, layout),
        fs.writeFile(widgetInfoPath, widgetInfo),
      ]);
      return modConfig;
    },
  ]);
}

const withAndroidHydration: ConfigPlugin = (config) =>
  withGradleProperties(withHydrationWidgetFiles(withHydrationManifest(config)), (mod) => {
    // Android 15 release cold start failed creating Room's WorkDatabase via reflection.
    // Keep the native classes and constructors intact across clean prebuilds.
    const key = 'android.enableMinifyInReleaseBuilds';
    mod.modResults = mod.modResults.filter(
      (entry) => entry.type !== 'property' || entry.key !== key,
    );
    mod.modResults.push({ type: 'property', key, value: 'false' });
    return mod;
  });

export default withAndroidHydration;
