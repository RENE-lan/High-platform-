const { getDefaultConfig } = require('expo/metro-config')

if (process.argv.includes('start')) require('./bridge')()

module.exports = getDefaultConfig(__dirname)
