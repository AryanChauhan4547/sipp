import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
export function AnalyticsScreen() {
  return (
    <WithSkiaWeb
      opts={{
        locateFile: () =>
          (process.env.EXPO_PUBLIC_WEB_BASE || '') + '/canvaskit.wasm',
      }}
      getComponent={async () => ({
        default: (await import('./AnalyticsScreen')).AnalyticsScreen,
      })}
    />
  );
}
