import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
export function HomeScreen() {
  return (
    <WithSkiaWeb
      opts={{ locateFile: () => '/canvaskit.wasm' }}
      getComponent={async () => ({
        default: (await import('./HomeScreen')).HomeScreen,
      })}
    />
  );
}
