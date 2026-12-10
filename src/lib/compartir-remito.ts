import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Carga, Tambor } from '@/db/repositorio';
import { nombreArchivoCarga } from '@/lib/csv';
import type { Precios } from '@/lib/precios';
import { datosRemitoDeCarga, generarRemito } from '@/lib/remito';

/**
 * Arma el remito de la carga, lo guarda en la cache del telefono y abre el
 * menu de compartir del sistema (WhatsApp, mail, imprimir, Archivos, etc.).
 */
export async function compartirRemito(carga: Carga, tambores: Tambor[], precios: Precios) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este dispositivo no permite compartir archivos.');
  }

  const bytes = await generarRemito(datosRemitoDeCarga(carga, tambores, precios));

  const archivo = new File(Paths.cache, nombreArchivoCarga(carga, 'remito', 'pdf'));
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(bytes);

  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Remito de la carga',
  });
}
