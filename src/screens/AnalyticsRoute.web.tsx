import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
export function AnalyticsScreen() {
  return (
    <WithSkiaWeb
      opts={{ locateFile: () => '/canvaskit.wasm' }}
      getComponent={async () => ({
        default: (await import('./AnalyticsScreen')).AnalyticsScreen,
      })}
    />
  );
}
