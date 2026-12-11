# Southern Honey Group - Scaner

App mobile (iOS y Android) para registrar tambores de miel y cera en el campo. Funciona sin conexión: todo se guarda en el teléfono.

<p>
  <img src="store/ios/1-escanear.png" width="19%" alt="Escaneo del código de barras de un tambor">
  <img src="store/ios/2-cargas.png" width="19%" alt="Listado de cargas">
  <img src="store/ios/3-detalle.png" width="19%" alt="Detalle de una carga con sus totales">
  <img src="store/ios/4-cera.png" width="19%" alt="Carga de cera por pesadas">
  <img src="store/ios/5-nueva-carga.png" width="19%" alt="Formulario de una carga nueva">
</p>

## Qué hace

1. La primera vez pide el nombre de quien carga, que queda registrado en cada carga.
2. Se crea una **carga** con fecha, cliente, tipo (miel o cera, que después no se puede cambiar) y la marca **previo a análisis de laboratorio**, que viene marcada por defecto porque casi siempre la calidad se carga antes del análisis.
3. En la miel se **escanea** el código de barras de cada tambor con la cámara y se cargan la calidad, el peso bruto y la tara; la app calcula el neto. La cera no tiene código de barras ni tara: se cargan **pesadas** seguidas (numeradas 1, 2, 3...) con su calidad y un solo peso.
4. En el detalle de la carga se ven los tambores (o pesadas) con sus totales, y se pueden editar o eliminar tanto los tambores como la carga.
5. Al tocar **Finalizar carga** se abre **Precio y pago**, el último paso: se carga el precio por kilo de cada calidad, que es opcional (lo que falte se pide al importar la carga en el sistema web), y, con todos los precios, se elige si el pago fue completo, parcial o no se entregó dinero. Con precios y sin elegir el pago no se puede exportar ni hacer el remito; sin precios no hay pago. Se puede corregir desde el detalle de la carga.
6. El **remito** en PDF lleva, si están todos los precios, el importe de cada tambor y el total, la entrega y el saldo. Con más de 12 tambores sale en varias hojas con el mismo número.
7. La carga se **exporta a CSV** (queda marcada como "Exportada") para importarla en el sistema web de Southern Honey Group (formato más abajo).

La sincronización automática con el sistema web todavía no está implementada.

## Stack

- [Expo](https://expo.dev) SDK 58 con Expo Router
- `expo-camera` para escanear códigos de barras
- `expo-sqlite` para guardar los registros en el teléfono
- `@react-native-community/netinfo` para detectar la conexión (pensado para la sincronización futura)
- Design system portado de la app web (colores `oklch`, Plus Jakarta Sans)

## Instalación

### Requisitos

- [Node.js](https://nodejs.org) 22.13 o superior
- [Git](https://git-scm.com)
- Para probarla en el teléfono, una versión de [Expo Go](https://expo.dev/go) compatible con el SDK 58 (iOS 16.4 o Android 7 en adelante)

No hace falta configurar variables de entorno, ni una base de datos, ni tener una cuenta: los datos se guardan en el propio teléfono.

### 1. Clonar el repositorio e instalar las dependencias

```bash
git clone https://github.com/bautistaribotta/southern-honey-group-scaner.git
cd southern-honey-group-scaner
npm install
```

### 2. Levantar la app

```bash
npx expo start
```

### 3. Abrirla

Con el servidor levantado, se elige dónde verla:

- **En el teléfono (recomendado):** escanear el QR que muestra la terminal, en iPhone con la cámara y en Android desde Expo Go. El teléfono y la computadora tienen que estar en la misma red Wi-Fi; si no se conectan, usar `npx expo start --tunnel`.
- **En el navegador:** apretar `w` en la terminal. Sirve para recorrer las pantallas, pero no para escanear, exportar ni compartir el remito.
- **En un emulador:** apretar `a` para Android (con Android Studio instalado) o `i` para el simulador de iOS (solo en Mac).

Al abrirla por primera vez pide un nombre: puede ser cualquiera. Para probar el escaneo sirve el código de barras de cualquier producto.

### Chequeos antes de commitear

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Formato del CSV

Cada carga se exporta como un archivo `carga_<cliente>_<AAAA-MM-DD>_<id corto>.csv` (versión 6 del formato, definido en `src/lib/csv.ts`). Si cambia, hay que actualizar también la importación del sistema web.

Cada carga tiene un identificador único (`id_carga`, un UUID v4 generado en el teléfono al crearla) que va en todas sus filas. El sistema web lo usa para avisar si se intenta importar una carga que ya fue importada. La misma carga puede volver a exportarse con cambios (por ejemplo, un tambor agregado después) y llega con el mismo `id_carga`.

Cada carga tiene también un número de remito propio de la app (`remito`), con el formato `ABC-00012`: tres letras del teléfono y un número que crece de a uno en ese teléfono, independiente de los remitos `T-` del sistema web. Se asigna al crear la carga, no cambia aunque se edite y no se reutiliza aunque la carga se borre. Es el mismo número que sale en el PDF del remito. Las letras salen del nombre del usuario la primera vez (inicial del nombre y dos primeras letras del apellido: `Juan Perez` → `JPE`; con una sola palabra, sus tres primeras letras: `Juan` → `JUA`) y después quedan fijas aunque cambie el nombre. La numeración es automática: el usuario no elige ni cambia nada. Si se desinstala la app se pierde la base y la numeración vuelve a empezar desde 1, y dos teléfonos con usuarios de iniciales parecidas pueden sacar las mismas letras: el sistema web tiene que rechazar un `remito` que ya importó desde otra carga.

En la app, una carga exportada muestra la marca "Exportada" en el listado. Si después se modifica la carga o alguno de sus tambores, la marca se borra hasta que se vuelva a exportar.

- Codificación UTF-8 con BOM.
- Separador de columnas `;` y separador decimal `,` (lo que espera Excel en español de Argentina).
- Fin de línea CRLF. La primera fila es el encabezado.
- Una fila por tambor (o por pesada, en la cera); los datos de la carga se repiten en cada fila.
- La cera no lleva código de barras ni tara: `codigo` es el número de pesada (1, 2, 3...), `tara_kg` es 0 y `peso_bruto_kg` y `peso_neto_kg` son el peso.

| Columna | Contenido | Ejemplo |
|---|---|---|
| `id_carga` | Identificador único de la carga (UUID v4) | `3f6c1e2a-9b4d-4c1f-8a7e-2d5b9c0e1f34` |
| `remito` | Número de remito de la app | `JPE-00012` |
| `usuario` | Nombre cargado en la app | `Juan Perez` |
| `fecha` | Fecha de la carga, `AAAA-MM-DD` | `2026-12-01` |
| `cliente` | Cliente, texto libre | `Apicola Los Robles` |
| `tipo` | `miel` o `cera` | `cera` |
| `previo_analisis` | `si` si la calidad se cargó antes del análisis de laboratorio, `no` si ya estaba analizada | `si` |
| `entrega` | Dinero entregado al cliente, en pesos (vacío si no hubo o si falta algún precio); igual en todas las filas | `500000` |
| `codigo` | Código de barras del tambor (en la cera, número de pesada) | `7790001234567` |
| `calidad` | Código de la calidad del tambor (ver tabla de abajo) | `menor_34mm` |
| `peso_bruto_kg` | Peso bruto en kilos | `312,5` |
| `tara_kg` | Tara en kilos (0 en la cera) | `22,8` |
| `peso_neto_kg` | Bruto menos tara | `289,7` |
| `precio_kg` | Precio por kilo de la calidad, en pesos (vacío si no se cargó); igual en todos los tambores de esa calidad | `1500,5` |

```
id_carga;remito;usuario;fecha;cliente;tipo;previo_analisis;entrega;codigo;calidad;peso_bruto_kg;tara_kg;peso_neto_kg;precio_kg
3f6c1e2a-9b4d-4c1f-8a7e-2d5b9c0e1f34;JPE-00012;Juan Perez;2026-12-01;Apicola Los Robles;miel;si;500000;7790001234567;menor_34mm;312,5;22,8;289,7;1500,5
8a1d2c3b-4e5f-4a6b-9c7d-0e1f2a3b4c5d;JPE-00013;Juan Perez;2026-12-01;Apicola Los Robles;cera;si;;1;operculo;48,3;0;48,3;
```

### Calidades

Cada tambor tiene una calidad, que depende del tipo de la carga. Todos los tambores de una carga son del mismo tipo, pero pueden tener calidades distintas. En el CSV va el código, no el texto: el sistema web lo usa para saber a qué artículo sumar los kilos netos, y rechaza los CSV sin la columna `calidad` o con una calidad que no corresponde al tipo de la carga. Los códigos están definidos en `src/lib/calidades.ts` y no se pueden cambiar sin cambiar también la importación del sistema web.

| Tipo | Código en el CSV | Texto en la app |
|---|---|---|
| miel | `menor_34mm` | Miel menor a 34 mm |
| miel | `menor_50mm` | Miel menor a 50 mm |
| miel | `mayor_50mm` | Miel mayor a 50 mm |
| cera | `operculo` | Cera Opérculo |
| cera | `recupero` | Cera Recupero |
| cera | `borra_operculo` | Borra de opérculo |

Al cargar un tambor la calidad arranca vacía y hay que elegirla. Una carga no se puede exportar si algún tambor no tiene calidad (por ejemplo, los cargados antes de la versión 3): la app avisa cuáles faltan y lleva a completarlos.

Versiones anteriores: la 2 agregó `id_carga`; la 3 agregó `calidad`; la 4 agregó `previo_analisis` y sacó el código de barras y la tara de la cera. Al actualizar la app, las cargas de cera que ya estaban en el teléfono se convierten solas: el neto queda como peso y el código viejo como número de pesada. La 5 agregó `remito`; al actualizar la app, las cargas que ya estaban en el teléfono se numeran solas en el orden en que se crearon. La 6 agregó `entrega` y `precio_kg`; el sistema web sigue aceptando la 5.

## Distribución

Los builds se hacen con EAS (`npx eas-cli@latest build`) y se distribuyen por TestFlight (iOS) y prueba interna de Play Console (Android).

Para repartir un APK de Android sin pasar por Play Store:

```bash
npx eas-cli@latest build -p android --profile preview
```

El perfil `preview` genera un `.apk` instalable (no un `.aab`) y sube el número de versión en cada build, así el APK nuevo se instala encima del anterior sin perder las cargas guardadas. El APK se descarga desde la página del build en expo.dev. Todas las versiones tienen que firmarse con la misma clave, que EAS guarda en la cuenta de Expo.

## Licencia

Copyright (c) 2026 Bautista Ribotta. Todos los derechos reservados.

El código se publica solo para que se pueda ver. Se puede descargar y ejecutar de forma local para evaluarlo, pero no está permitido usarlo con otro fin, copiarlo, modificarlo ni distribuirlo sin permiso por escrito del autor. El detalle está en [LICENSE](LICENSE).
