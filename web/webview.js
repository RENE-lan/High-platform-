// In a browser, platform pages open in their own tab: the platform does not allow being shown inside another site.
import React from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
const real = (uri) => { const to = process.env.EXPO_PUBLIC_PLATFORM_URL; try { const u = new URL(uri); return to ? to.replace(/\/+$/, '') + u.pathname + u.search : uri } catch { return uri } }
export const WebView = React.forwardRef(({ source }, _ref) => React.createElement(View, { style: { padding: 16, gap: 12 } },
  React.createElement(Text, { style: { fontSize: 16, color: '#1b1d2a' } }, 'This page opens on the platform website.'),
  React.createElement(Pressable, { accessibilityRole: 'link', onPress: () => Linking.openURL(real(source.uri)), style: { backgroundColor: '#5b3df5', borderRadius: 14, padding: 14, alignItems: 'center' } },
    React.createElement(Text, { style: { color: '#fff', fontWeight: '700', fontSize: 16 } }, 'Open the page'))))
