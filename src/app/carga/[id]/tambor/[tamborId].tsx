import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Boton } from '@/components/boton';
import { FormTambor } from '@/components/form-tambor';
import {
  actualizarTambor,
  eliminarTambor,
  obtenerCarga,
  obtenerTambor,
  type Tambor,
  type TipoCarga,
} from '@/db/repositorio';

/**
 * Editar o eliminar un tambor ya cargado. Tambien es donde se completa la
 * calidad de los tambores que no la tienen (cargados antes de la version 3 o
 * despues de cambiar el tipo de la carga).
 */
export default function EditarTambor() {
  const { id, tamborId } = useLocalSearchParams<{ id: string; tamborId: string }>();
  const db = useSQLiteContext();
  const [tambor, setTambor] = useState<Tambor | null>(null);
  const [tipo, setTipo] = useState<TipoCarga | null>(null);

  useEffect(() => {
    Promise.all([obtenerTambor(db, tamborId), obtenerCarga(db, id)]).then(([datos, carga]) => {
      setTambor(datos);
      setTipo(carga?.tipo ?? null);
    });
  }, [db, id, tamborId]);

  if (!tambor || !tipo) return null;

  function confirmarEliminar() {
    if (!tambor) return;
    Alert.alert('Eliminar tambor', `Se va a borrar el tambor ${tambor.codigo} de la carga.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await eliminarTambor(db, tambor.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <FormTambor
          tipo={tipo}
          inicial={tambor}
          tituloBoton="Guardar cambios"
          onGuardar={async (datos) => {
            await actualizarTambor(db, { ...tambor, ...datos });
            router.back();
          }}>
          <Boton
            titulo="Eliminar tambor"
            icono="eliminar"
            variante="peligro"
            onPress={confirmarEliminar}
          />
        </FormTambor>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  contenido: {
    padding: 20,
  },
});
