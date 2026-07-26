import type { ExpoConfig } from 'expo/config';

// Native config is baked at build time; importing tokens.ts here fails in
// Expo's TS-config loader. This hex mirrors `colors.instrument.background`
// in src/theme/tokens.ts (sea.900). Update both together on any rebranding.
const SEA_900 = '#06121F';

const config: ExpoConfig = {
  name: 'Helm',
  slug: 'helm',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'helm',
  userInterfaceStyle: 'dark',
  ios: {
    icon: './assets/expo.icon',
    supportsTablet: false,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: SEA_900,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: SEA_900,
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
    'expo-sqlite',
    'expo-sharing',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
