import type { ExpoConfig } from 'expo/config';

import { oklchAHex } from './src/constants/oklch.js';

/*
 * iOS y Android solo aceptan hex en la configuracion nativa: los colores se
 * escriben en oklch (tokens de base.css) y se convierten aca.
 */
const PINE_900 = oklchAHex('25.391% 0.0349 170.220');
const SAND_50 = oklchAHex('98.223% 0.0110 89.721');

/*
 * El bundleIdentifier y el package identifican la app en App Store Connect y
 * Play Console. Se pueden cambiar hasta la primera subida; despues quedan fijos.
 */
const IDENTIFICADOR = 'com.southernhoneygroup.scaner';

const config: ExpoConfig = {
  name: 'SHG Scaner',
  slug: 'southern-honey-group-scaner',
  version: '1.0.0',
  // EAS Update: el JavaScript nuevo llega sin build a las builds con el mismo
  // codigo nativo. La huella (fingerprint) cambia sola cuando cambia lo nativo.
  runtimeVersion: { policy: 'fingerprint' },
  updates: { url: 'https://u.expo.dev/498b9045-e80e-4f8d-8766-1afd6101738e' },
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'southernhoneygroupscaner',
  userInterfaceStyle: 'light',
  backgroundColor: SAND_50,
  ios: {
    // Icono plano (PNG opaco): sin las capas de vidrio del formato .icon de iOS 26
    icon: './assets/images/icon.png',
    bundleIdentifier: IDENTIFICADOR,
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      /*
       * Desactiva Liquid Glass (iOS 26) en toda la app, incluidos los controles
       * del sistema que no se configuran por pantalla, como el boton de volver.
       * Apple lo ofrece como opcion de transicion y puede dejar de respetarlo en
       * una version futura de iOS; por eso los headers tambien lo apagan aparte.
       */
      UIDesignRequiresCompatibility: true,
    },
  },
  android: {
    package: IDENTIFICADOR,
    adaptiveIcon: {
      backgroundColor: PINE_900,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'server',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: PINE_900,
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission: 'La cámara se usa para escanear el código de barras de los tambores.',
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    'expo-sqlite',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  // Vincula la app con el proyecto de EAS (builds y subidas a las tiendas)
  owner: 'bauribotta',
  extra: {
    eas: {
      projectId: '498b9045-e80e-4f8d-8766-1afd6101738e',
    },
  },
};

export default config;
