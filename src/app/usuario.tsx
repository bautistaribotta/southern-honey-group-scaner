import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { FondoTeclado } from '@/components/fondo-teclado';
import { FormNombre } from '@/components/form-nombre';
import { useUsuario } from '@/context/usuario';

/** Cambiar el nombre del usuario. Las cargas ya creadas conservan el nombre anterior. */
export default function Usuario() {
  const { nombre, cambiarNombre } = useUsuario();

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.contenido}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled">
        <FormNombre
          inicial={nombre ?? ''}
          tituloBoton="Guardar"
          enModal
          onGuardar={async (nuevo) => {
            await cambiarNombre(nuevo);
            router.back();
          }}
        />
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
