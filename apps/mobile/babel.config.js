module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 on SDK 58: the Worklets plugin replaces the old
    // Reanimated plugin and MUST be listed last.
    plugins: ['react-native-worklets/plugin'],
  };
};
