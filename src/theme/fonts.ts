import { BodoniModa_400Regular, BodoniModa_500Medium } from '@expo-google-fonts/bodoni-moda';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import { Karla_400Regular, Karla_500Medium, Karla_600SemiBold } from '@expo-google-fonts/karla';
import { useFonts } from 'expo-font';

/**
 * Load every font weight the design system references. Screens should gate
 * their first paint on this — a Bodoni counter falling back to system serif
 * is not the reveal we ship.
 */
export function useHelmFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts({
    BodoniModa_400Regular,
    BodoniModa_500Medium,
    Karla_400Regular,
    Karla_500Medium,
    Karla_600SemiBold,
    IBMPlexMono_400Regular,
  });

  return { loaded, error };
}
