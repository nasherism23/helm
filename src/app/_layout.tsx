import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { motion } from '@/theme/tokens';

/**
 * Screen transitions per DESIGN §5. Instrument routes cross-fade at
 * 240ms; Paper routes get the material 400ms cross-dissolve — the
 * only transition allowed to be noticeable. Reduced-motion collapses
 * both to instant fades via the OS pref, which react-navigation
 * respects when `animation: 'fade'` is set.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          animationDuration: motion.screenTransition,
        }}
      >
        <Stack.Screen
          name="onboarding/north-star"
          options={{ animationDuration: motion.materialTransition }}
        />
        <Stack.Screen name="log" options={{ animationDuration: motion.materialTransition }} />
      </Stack>
    </SafeAreaProvider>
  );
}
