import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet } from 'react-native';

import { FondoTeclado } from '@/components/fondo-teclado';
import { FormCarga } from '@/components/form-carga';
import { useUsuario } from '@/context/usuario';
import { crearCarga } from '@/db/repositorio';

/** Datos basicos de la carga antes de empezar a escanear. */
export default function NuevaCarga() {
  const db = useSQLiteContext();
  const { nombre } = useUsuario();

  return (
    <>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <FormCarga
          tituloBoton="Empezar a escanear"
          iconoBoton="escanear"
          onGuardar={async (datos) => {
            if (!nombre) return;
            const id = await crearCarga(db, { ...datos, usuario: nombre });
            // Se reemplaza este modal por el detalle y encima se abre el escaner,
            // asi al cerrar el escaner se vuelve al detalle de la carga
            router.dismiss();
            router.push({ pathname: '/carga/[id]', params: { id } });
            router.push({ pathname: '/carga/[id]/escanear', params: { id } });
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
