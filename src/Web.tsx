import { useEffect, useRef, useState } from 'react'
import { BackHandler, View } from 'react-native'
import type { ComponentType, Ref } from 'react'
import { WebView as Native, type WebViewProps } from 'react-native-webview'

/** Its types do not list the ref yet, but the component takes one. */
const WebView = Native as unknown as ComponentType<WebViewProps & { ref?: Ref<{ goBack: () => void }> }>
import { useApp } from './api'
import { Button, Note, Wait } from './ui'

/** A page of the platform inside the app. It uses the same sign-in. */
export default function Web({ path }: { path: string }) {
  const { server } = useApp(), view = useRef<{ goBack: () => void }>(null), [back, setBack] = useState(false), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0)
  useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (!back) return false; view.current?.goBack(); return true }); return () => h.remove() }, [back])
  if (failed) return <View style={{ padding: 16, flex: 1 }}><Note>This page needs a connection.</Note><Button title="Try again" onPress={() => { setFailed(false); setTurn(turn + 1) }} /></View>
  return <WebView key={turn} ref={view} source={{ uri: `${server}${path}` }} sharedCookiesEnabled domStorageEnabled allowsBackForwardNavigationGestures allowsInlineMediaPlayback originWhitelist={['http://*', 'https://*']}
    startInLoadingState renderLoading={() => <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#fff' }}><Wait /></View>}
    onShouldStartLoadWithRequest={(r) => r.url.startsWith(`${server}/`) || r.url === server || r.url.startsWith('about:') || r.url.startsWith('blob:')}
    onNavigationStateChange={(n) => { setBack(n.canGoBack) }} onError={() => setFailed(true)} onHttpError={(e) => { if (e.nativeEvent.statusCode >= 502) setFailed(true) }} style={{ flex: 1, backgroundColor: '#fff' }} />
}
