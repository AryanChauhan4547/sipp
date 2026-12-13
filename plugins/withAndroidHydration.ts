import {
  type ConfigPlugin,
  withAndroidManifest,
  withGradleProperties,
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
    return modConfig;
  });
}

const withAndroidHydration: ConfigPlugin = (config) =>
  withGradleProperties(withHydrationManifest(config), (mod) => {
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
