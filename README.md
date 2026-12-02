# Southern Honey Group - Scaner

App mobile (iOS y Android) para registrar tambores de miel y cera en el campo. Funciona sin conexión: todo se guarda en el teléfono.

## Qué hace

1. La primera vez pide el nombre de quien carga, que queda registrado en cada carga.
2. Se crea una **carga** con fecha, cliente y tipo (miel o cera).
3. Se **escanea** el código de barras de cada tambor con la cámara y se cargan el peso bruto y la tara; la app calcula el neto.
4. En el detalle de la carga se ven los tambores con sus totales, y se pueden editar o eliminar tanto los tambores como la carga.
5. La carga se **exporta a CSV** (queda marcada como "Exportada") para importarla en el sistema web de Southern Honey Group (formato más abajo).

La sincronización automática con el sistema web todavía no está implementada.

## Stack

- [Expo](https://expo.dev) SDK 58 con Expo Router
- `expo-camera` para escanear códigos de barras
- `expo-sqlite` para guardar los registros en el teléfono
- `@react-native-community/netinfo` para detectar la conexión (pensado para la sincronización futura)
- Design system portado de la app web (colores `oklch`, Plus Jakarta Sans)

## Instalación y prueba

Requisitos: [Node.js](https://nodejs.org) LTS y Git. Para probar en el teléfono, la app [Expo Go](https://expo.dev/go) (iOS o Android).

```bash
git clone git@github.com:bautistaribotta/southern-honey-group-scaner.git
cd southern-honey-group-scaner
npm install
npx expo start
```

Con el servidor levantado:

- **En el teléfono:** abrir Expo Go y escanear el QR que muestra la terminal (en iPhone, con la cámara). El teléfono y la computadora tienen que estar en la misma red Wi-Fi; si no se conectan, usar `npx expo start --tunnel`.
- **En el navegador:** apretar `w` en la terminal (o correr `npx expo start --web`). Sirve para revisar pantallas, pero el escáner necesita la cámara del teléfono.
- **En emulador:** apretar `a` para Android (con Android Studio instalado) o `i` para el simulador de iOS (solo en Mac).

Chequeos antes de commitear:

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Formato del CSV

Cada carga se exporta como un archivo `carga_<cliente>_<AAAA-MM-DD>_<id corto>.csv` (versión 2 del formato, definido en `src/lib/csv.ts`). Si cambia, hay que actualizar también la importación del sistema web.

Cada carga tiene un identificador único (`id_carga`, un UUID v4 generado en el teléfono al crearla) que va en todas sus filas. El sistema web lo usa para avisar si se intenta importar una carga que ya fue importada. La misma carga puede volver a exportarse con cambios (por ejemplo, un tambor agregado después) y llega con el mismo `id_carga`.

En la app, una carga exportada muestra la marca "Exportada" en el listado. Si después se modifica la carga o alguno de sus tambores, la marca se borra hasta que se vuelva a exportar.

- Codificación UTF-8 con BOM.
- Separador de columnas `;` y separador decimal `,` (lo que espera Excel en español de Argentina).
- Fin de línea CRLF. La primera fila es el encabezado.
- Una fila por tambor; los datos de la carga se repiten en cada fila.

| Columna | Contenido | Ejemplo |
|---|---|---|
| `id_carga` | Identificador único de la carga (UUID v4) | `3f6c1e2a-9b4d-4c1f-8a7e-2d5b9c0e1f34` |
| `usuario` | Nombre cargado en la app | `Juan Perez` |
| `fecha` | Fecha de la carga, `AAAA-MM-DD` | `2026-12-01` |
| `cliente` | Cliente, texto libre | `Apicola Los Robles` |
| `tipo` | `miel` o `cera` | `cera` |
| `codigo` | Código de barras del tambor | `7790001234567` |
| `peso_bruto_kg` | Peso bruto en kilos | `312,5` |
| `tara_kg` | Tara en kilos | `22,8` |
| `peso_neto_kg` | Bruto menos tara | `289,7` |

```
id_carga;usuario;fecha;cliente;tipo;codigo;peso_bruto_kg;tara_kg;peso_neto_kg
3f6c1e2a-9b4d-4c1f-8a7e-2d5b9c0e1f34;Juan Perez;2026-12-01;Apicola Los Robles;cera;7790001234567;312,5;22,8;289,7
```

## Distribución

Los builds se hacen con EAS (`npx eas-cli@latest build`) y se distribuyen por TestFlight (iOS) y prueba interna de Play Console (Android).
