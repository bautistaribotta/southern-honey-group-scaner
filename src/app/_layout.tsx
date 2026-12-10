import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, FontFamily, FontSize } from '@/constants/theme';
import { UsuarioProvider, useUsuario } from '@/context/usuario';
import { migrarBase } from '@/db/esquema';

SplashScreen.preventAutoHideAsync();

const c = Colors.light;

// Tema de navegacion con los colores de marca (solo modo claro, como la web)
const temaNavegacion = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: c.brandActive,
    background: c.surfaceApp,
    card: c.surfaceApp,
    text: c.textStrong,
    border: c.borderSubtle,
    notification: c.danger,
  },
};

export default function RootLayout() {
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
    <SQLiteProvider databaseName="scaner.db" onInit={migrarBase}>
      <UsuarioProvider>
        <Navegacion />
      </UsuarioProvider>
    </SQLiteProvider>
  );
}

function Navegacion() {
  const { nombre, cargando } = useUsuario();

  useEffect(() => {
    if (!cargando) SplashScreen.hideAsync();
  }, [cargando]);

  if (cargando) return null;

  return (
    <ThemeProvider value={temaNavegacion}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          // Sin Liquid Glass de iOS 26: header opaco con el color de la app y sin
          // el difuminado del contenido al hacer scroll por debajo del header
          headerTransparent: false,
          headerStyle: { backgroundColor: c.surfaceApp },
          scrollEdgeEffects: { top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' },
          headerShadowVisible: false,
          headerTintColor: c.brandSecondary,
          headerTitleStyle: {
            fontFamily: FontFamily.bold,
            fontSize: FontSize.md,
            color: c.textStrong,
          },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.surfaceApp },
        }}>
        {/* Sin nombre cargado solo se puede ver la bienvenida */}
        <Stack.Protected guard={!nombre}>
          <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!!nombre}>
          <Stack.Screen name="index" options={{ title: 'Cargas' }} />
          <Stack.Screen
            name="nueva-carga"
            options={{ title: 'Nueva carga', presentation: 'modal' }}
          />
          <Stack.Screen name="usuario" options={{ title: 'Tu nombre', presentation: 'modal' }} />
          <Stack.Screen name="carga/[id]/index" options={{ title: 'Carga' }} />
          <Stack.Screen
            name="carga/[id]/editar"
            options={{ title: 'Editar carga', presentation: 'modal' }}
          />
          <Stack.Screen
            name="carga/[id]/pago"
            options={({ route }) => {
              // Como ultimo paso de una carga no se puede descartar deslizando
              const esPaso = (route.params as { paso?: string } | undefined)?.paso === 'final';
              return {
                title: 'Precio y pago',
                presentation: esPaso ? 'fullScreenModal' : 'modal',
                gestureEnabled: !esPaso,
              };
            }}
          />
          <Stack.Screen
            name="carga/[id]/escanear"
            options={{ headerShown: false, presentation: 'fullScreenModal' }}
          />
          <Stack.Screen
            name="carga/[id]/tambor/[tamborId]"
            options={{ title: 'Editar tambor', presentation: 'modal' }}
          />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
