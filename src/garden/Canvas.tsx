import { useMemo } from 'react';
import { WebView } from 'react-native-webview';
export function Canvas({ html }: { html: string }) {
  const source = useMemo(() => ({ html }), [html]);
  return (
    <WebView
      source={source}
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
