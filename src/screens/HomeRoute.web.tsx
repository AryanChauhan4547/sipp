import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
export function HomeScreen() {
  return (
    <WithSkiaWeb
      opts={{
        locateFile: () =>
          (process.env.EXPO_PUBLIC_WEB_BASE || '') + '/canvaskit.wasm',
      }}
      getComponent={async () => ({
        default: (await import('./HomeScreen')).HomeScreen,
      })}
    />
  );
}
