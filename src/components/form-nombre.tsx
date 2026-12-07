import { useNavigation, type NativeStackNavigationProp } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { mayusculaPorPalabra } from '@/lib/texto';

type Props = {
  inicial?: string;
  tituloBoton: string;
  onGuardar: (nombre: string) => Promise<void>;
  /**
   * En un modal el campo se enfoca recien cuando termina la animacion de
   * apertura: si el teclado sube mientras el modal se presenta, iOS calcula mal
   * el layout y la pantalla queda desfasada.
   */
  enModal?: boolean;
};

/** Formulario del nombre del usuario, compartido por la bienvenida y el perfil. */
export function FormNombre({ inicial = '', tituloBoton, onGuardar, enModal = false }: Props) {
  const [nombre, setNombre] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const refCampo = useRef<ComponentRef<typeof TextInput>>(null);
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const limpio = nombre.trim().replace(/\s+/g, ' ');

  useEffect(() => {
    if (!enModal) return;
    return navigation.addListener('transitionEnd', (evento) => {
      if (!evento.data.closing) refCampo.current?.focus();
    });
  }, [enModal, navigation]);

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
        ref={refCampo}
        etiqueta="Nombre"
        value={nombre}
        onChangeText={(texto) => setNombre(mayusculaPorPalabra(texto))}
        placeholder="Ej: Juan Pérez"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={guardar}
        autoFocus={!enModal}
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
