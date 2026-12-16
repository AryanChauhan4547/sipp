import { useCue } from '../motion/useCue';
import { useMemo } from 'react';
import { WebView } from 'react-native-webview';
export function Canvas({ html }: { html: string }) {
  const pot = useCue('pot');
  const source = useMemo(() => ({ html }), [html]);
  return (
    <WebView
      source={source}
      onMessage={(e) => {
        if (e.nativeEvent.data === 'pip-tap') pot();
      }}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({ url }) =>
        url === 'about:blank' || url.startsWith('data:text/html')
      }
      scrollEnabled={false}
      allowFileAccess={false}
      geolocationEnabled={false}
      domStorageEnabled={false}
      javaScriptCanOpenWindowsAutomatically={false}
      style={{ flex: 1 }}
    />
  );
}
