/**
 * Reanimated 4 requires the react-native-worklets babel plugin so
 * worklet functions are hoisted for the UI thread. It must be the
 * last plugin in the list. Metro previously used Expo defaults with
 * no local config; introducing this file replaces those defaults, so
 * `babel-preset-expo` is re-declared explicitly.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-worklets/plugin'],
  };
};
