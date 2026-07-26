// This file is intentionally `.js`, not `.ts`.
//
// Under `eas build` (eas-cli 21.2.0), Expo's config loader takes the
// TypeScript branch for any `.ts` config file. That branch calls
// `require('typescript')` and reads `ts.ModuleKind.CommonJS`. The
// eas-cli bundles TypeScript 7, whose `package.json` sets
// `"type": "module"` and re-routes the CJS entry to a tiny
// `lib/version.cjs` shim exporting only `{ version, versionMajorMinor }`
// — there is no `ModuleKind` on it. The loader's guard is
// `if (ts) { ... }` (truthy check, not shape check), so the TS branch
// enters and crashes with:
//
//   Cannot read properties of undefined (reading 'CommonJS')
//
// This is unrelated to the tokens import — an empty `.ts` config
// would hit it identically. `expo config --type public` doesn't
// fail because this project's local `@expo/require-utils@57.x`
// handles TS 7; the eas-cli's bundled `@expo/require-utils@55.x`
// doesn't, and there is no way to override that from user space.
//
// Rename to `.js` and the loader takes the JS branch, which never
// touches TypeScript. Type inference is preserved via the JSDoc
// `@type` annotation below.
//
// Colours come from `tokens.colors.js` (plain CommonJS) so the
// splash and Android adaptive-icon backgrounds stay in lock-step
// with `sea.900` without duplicating hex.

const { colors } = require('./src/theme/tokens.colors');

/** @type {import('expo/config').ExpoConfig} */
const config = {
  name: 'Helm',
  slug: 'helm',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'helm',
  userInterfaceStyle: 'dark',
  ios: {
    bundleIdentifier: 'com.nashstudios.helm',
    icon: './assets/expo.icon',
    supportsTablet: false,
  },
  android: {
    package: 'com.nashstudios.helm',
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
    '@react-native-community/datetimepicker',
  ],
  experiments: {
    typedRoutes: true,
  },
  // EAS project link. `eas init` normally writes this for us, but it
  // cannot auto-edit a dynamic config file, so it stays here by hand.
  // `expo-router` merges its own `extra.router` entry at plugin time;
  // this block must not clobber it.
  extra: {
    eas: {
      projectId: '3470b89c-4a6d-490a-9d09-f152d2f7ec50',
    },
  },
};

module.exports = config;
