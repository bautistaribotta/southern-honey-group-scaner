import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Boton } from '@/components/boton';
import { FormTambor } from '@/components/form-tambor';
import { actualizarTambor, eliminarTambor, obtenerTambor, type Tambor } from '@/db/repositorio';

/** Editar o eliminar un tambor ya cargado. */
export default function EditarTambor() {
  const { tamborId } = useLocalSearchParams<{ id: string; tamborId: string }>();
  const db = useSQLiteContext();
  const [tambor, setTambor] = useState<Tambor | null>(null);

  useEffect(() => {
    obtenerTambor(db, tamborId).then(setTambor);
  }, [db, tamborId]);

  if (!tambor) return null;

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
