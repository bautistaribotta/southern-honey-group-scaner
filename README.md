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

## Formato del CSV

Cada carga se exporta como un archivo `carga_<cliente>_<AAAA-MM-DD>.csv` (versión 1 del formato, definido en `src/lib/csv.ts`). Si cambia, hay que actualizar también la importación del sistema web.

- Codificación UTF-8 con BOM.
- Separador de columnas `;` y separador decimal `,` (lo que espera Excel en español de Argentina).
- Fin de línea CRLF. La primera fila es el encabezado.
- Una fila por tambor; los datos de la carga se repiten en cada fila.

| Columna | Contenido | Ejemplo |
|---|---|---|
| `usuario` | Nombre cargado en la app | `Juan Perez` |
| `fecha` | Fecha de la carga, `AAAA-MM-DD` | `2026-12-01` |
| `cliente` | Cliente, texto libre | `Apicola Los Robles` |
| `tipo` | `miel` o `cera` | `cera` |
| `codigo` | Código de barras del tambor | `7790001234567` |
| `peso_bruto_kg` | Peso bruto en kilos | `312,5` |
| `tara_kg` | Tara en kilos | `22,8` |
| `peso_neto_kg` | Bruto menos tara | `289,7` |

```
usuario;fecha;cliente;tipo;codigo;peso_bruto_kg;tara_kg;peso_neto_kg
Juan Perez;2026-12-01;Apicola Los Robles;cera;7790001234567;312,5;22,8;289,7
```

## Distribución

Los builds se hacen con EAS (`npx eas-cli@latest build`) y se distribuyen por TestFlight (iOS) y prueba interna de Play Console (Android).
