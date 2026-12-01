import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { Colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

// Tema de navegacion con los colores de marca (solo modo claro, como la web)
const temaNavegacion = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.brand,
    background: Colors.light.surfaceApp,
    card: Colors.light.surfaceCard,
    text: Colors.light.textStrong,
    border: Colors.light.borderSubtle,
    notification: Colors.light.danger,
  },
};

export default function TabLayout() {
  const [fuentesCargadas, errorFuentes] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // Se mantiene la pantalla de carga hasta tener la fuente, para no ver el salto tipografico
  if (!fuentesCargadas && !errorFuentes) return null;

  return (
    <ThemeProvider value={temaNavegacion}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}
