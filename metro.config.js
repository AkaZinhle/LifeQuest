// metro.config.js
// Required so Metro can bundle WatermelonDB's native files correctly.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// WatermelonDB needs these extensions recognized
config.resolver.sourceExts.push('cjs');

module.exports = config;
