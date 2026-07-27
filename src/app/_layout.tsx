import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { motion } from '@/theme/tokens';

/**
 * Screen transitions per DESIGN §5. Default routes cross-fade at 240ms;
 * the Captain's Log settles in a touch slower (~350ms) — a gentle move
 * into the calmer sand surface, still in daylight. Reduced-motion
 * collapses both to instant fades via the OS pref, which react-navigation
 * respects when `animation: 'fade'` is set.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          animationDuration: motion.screenTransition,
        }}
      >
        <Stack.Screen name="log" options={{ animationDuration: motion.logSettle }} />
      </Stack>
    </SafeAreaProvider>
  );
}
