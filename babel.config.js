module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Required for WatermelonDB @decorator syntax
      ['@babel/plugin-proposal-decorators', { legacy: true }],

      // Required for Reanimated — MUST be listed last
      'react-native-reanimated/plugin',
    ],
  };
};
