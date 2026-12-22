// Phones use the real modules. The browser version (render.yaml) swaps the few that only exist on phones.
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')
const config = getDefaultConfig(__dirname)
const WEB = { 'expo-file-system': 'fs.js', 'expo-screen-capture': 'none.js', 'expo-keep-awake': 'none.js', 'react-native-webview': 'webview.js' }
config.resolver.resolveRequest = (context, name, platform) =>
  platform === 'web' && WEB[name] ? { type: 'sourceFile', filePath: path.join(__dirname, 'web', WEB[name]) } : context.resolveRequest(context, name, platform)
module.exports = config
