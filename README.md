# Southern Honey Group - Scaner

App mobile (iOS y Android) para registrar tambores de miel en el campo: se escanea el código de barras del tambor, se cargan nombre, apellido, kilos y tara, y se calcula el contenido neto. Funciona sin conexión y sincroniza con el sistema web de Southern Honey Group cuando hay internet.

## Stack

- [Expo](https://expo.dev) SDK 58 con Expo Router
- `expo-camera` para escanear códigos de barras
- `expo-sqlite` para guardar los registros en el teléfono
- `@react-native-community/netinfo` para detectar conexión y sincronizar
- Design system portado de la app web (colores `oklch`, Plus Jakarta Sans)

## Desarrollo

```bash
npm install
npx expo start
```

Chequeos antes de commitear:

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Distribución

Los builds se hacen con EAS (`npx eas-cli@latest build`) y se distribuyen por TestFlight (iOS) y prueba interna de Play Console (Android).
