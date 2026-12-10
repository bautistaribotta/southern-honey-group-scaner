import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { Boton } from '@/components/boton';
import { FondoTeclado } from '@/components/fondo-teclado';
import { FormCarga, type DatosCarga } from '@/components/form-carga';
import {
  actualizarCarga,
  eliminarCarga,
  obtenerCarga,
  type CargaResumen,
} from '@/db/repositorio';

/** Editar fecha, cliente y previo a analisis de una carga, o eliminarla con sus tambores. */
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
    await actualizarCarga(db, carga.id, datos);
    router.back();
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
    <>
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
      <FondoTeclado />
    </>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: 20,
  },
});
