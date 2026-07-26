import type { ExpoConfig } from 'expo/config';

// Colours source directly from the design tokens so the splash and
// Android adaptive-icon background stay in lock-step with in-app
// `sea.900`. This file is loaded by `@expo/require-utils` (locally
// via `expo config` / `expo start` and remotely under EAS Build);
// that loader transpiles TypeScript to CommonJS and runs it with
// Node's built-in `require`, which only tries `.js`/`.json`/`.node`.
// Importing directly from `tokens.ts` fails with "Cannot find module"
// because Node's CJS resolver never tries a `.ts` extension. The
// raw hex tables live in `tokens.colors.js` for exactly this reason
// — see the header comment there for the full trace.
import { colors } from './src/theme/tokens.colors';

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
    'expo-sqlite',
    'expo-sharing',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
