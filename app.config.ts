import type { ExpoConfig } from 'expo/config';

import { colors } from './src/theme/tokens';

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
      backgroundColor: colors.instrument.background,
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
        backgroundColor: colors.instrument.background,
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
