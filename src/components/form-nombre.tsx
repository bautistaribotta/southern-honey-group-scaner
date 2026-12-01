import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';

type Props = {
  inicial?: string;
  tituloBoton: string;
  onGuardar: (nombre: string) => Promise<void>;
};

/** Formulario del nombre del usuario, compartido por la bienvenida y el perfil. */
export function FormNombre({ inicial = '', tituloBoton, onGuardar }: Props) {
  const [nombre, setNombre] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const limpio = nombre.trim().replace(/\s+/g, ' ');

  async function guardar() {
    if (!limpio) return;
    setGuardando(true);
    try {
      await onGuardar(limpio);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={styles.form}>
      <Campo
        etiqueta="Nombre"
        value={nombre}
        onChangeText={setNombre}
        placeholder="Ej: Juan Pérez"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={guardar}
        autoFocus
        ayuda="Queda registrado en cada carga que exportes."
      />
      <Boton titulo={tituloBoton} onPress={guardar} deshabilitado={!limpio} cargando={guardando} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 20,
  },
});
