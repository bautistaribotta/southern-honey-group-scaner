import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { Boton } from '@/components/boton';
import { FormCarga, type DatosCarga } from '@/components/form-carga';
import {
  actualizarCarga,
  contarTamboresConCalidad,
  eliminarCarga,
  obtenerCarga,
  type CargaResumen,
} from '@/db/repositorio';

/** Editar fecha, cliente, tipo y previo a analisis de una carga, o eliminarla con sus tambores. */
export default function EditarCarga() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [carga, setCarga] = useState<CargaResumen | null>(null);

  useEffect(() => {
    obtenerCarga(db, id).then(setCarga);
  }, [db, id]);

  if (!carga) return null;

  async function guardar(datos: DatosCarga) {
    if (!carga) return;
    const cambiaTipo = datos.tipo !== carga.tipo && carga.cantidad > 0;
    const conCalidad = cambiaTipo ? await contarTamboresConCalidad(db, carga.id) : 0;
    const pasaACera = cambiaTipo && datos.tipo === 'cera';
    if (conCalidad === 0 && !pasaACera) {
      await actualizarCarga(db, carga.id, datos);
      router.back();
      return;
    }

    /*
     * Las calidades son de miel o de cera: al cambiar el tipo dejan de valer y
     * se borran. Si pasa a cera, ademas se descarta la tara (el neto queda como
     * peso). Se confirma antes, y hasta volver a elegirlas no se puede exportar.
     */
    const tambores = conCalidad === 1 ? '1 tambor' : `${conCalidad} tambores`;
    const avisos = [
      conCalidad > 0
        ? `Las calidades de ${carga.tipo} no sirven para ${datos.tipo}: se van a borrar las de ${tambores} y vas a tener que elegirlas de nuevo antes de exportar.`
        : null,
      pasaACera ? 'La cera no lleva tara: el peso neto de cada tambor queda como su peso.' : null,
    ].filter(Boolean);
    await new Promise<void>((listo) => {
      Alert.alert(
        'Cambiar el tipo de la carga',
        avisos.join(' '),
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => listo() },
          {
            text: 'Cambiar',
            style: 'destructive',
            onPress: async () => {
              try {
                await actualizarCarga(db, carga.id, datos);
                router.back();
              } finally {
                listo();
              }
            },
          },
        ],
        { onDismiss: () => listo() }
      );
    });
  }

  function confirmarEliminar() {
    if (!carga) return;
    Alert.alert(
      'Eliminar carga',
      `Se van a borrar la carga de ${carga.cliente} y sus ${carga.cantidad} tambores. No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await eliminarCarga(db, carga.id);
            // El detalle ya no existe: se vuelve directo al listado
            router.dismissTo('/');
          },
        },
      ]
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.contenido}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled">
      <FormCarga inicial={carga} tituloBoton="Guardar cambios" onGuardar={guardar}>
        <Boton
          titulo="Eliminar carga"
          icono="eliminar"
          variante="peligro"
          onPress={confirmarEliminar}
        />
      </FormCarga>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: 20,
  },
});
