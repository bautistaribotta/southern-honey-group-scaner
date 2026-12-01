import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { CampoFecha } from '@/components/campo-fecha';
import { SelectorTipo } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { useUsuario } from '@/context/usuario';
import { clientesUsados, crearCarga, type TipoCarga } from '@/db/repositorio';
import { fechaHoy } from '@/lib/fechas';

const c = Colors.light;

/** Datos basicos de la carga antes de empezar a escanear. */
export default function NuevaCarga() {
  const db = useSQLiteContext();
  const { nombre } = useUsuario();
  const [fecha, setFecha] = useState(fechaHoy);
  const [cliente, setCliente] = useState('');
  const [tipo, setTipo] = useState<TipoCarga>('miel');
  const [anteriores, setAnteriores] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      clientesUsados(db).then(setAnteriores);
    }, [db])
  );

  const clienteLimpio = cliente.trim().replace(/\s+/g, ' ');
  const busqueda = clienteLimpio.toLocaleLowerCase('es');
  // Sugerencias: clientes anteriores que contienen lo escrito, sin repetir el exacto
  const sugerencias = anteriores
    .filter((anterior) => {
      const minuscula = anterior.toLocaleLowerCase('es');
      return minuscula.includes(busqueda) && minuscula !== busqueda;
    })
    .slice(0, 6);

  async function empezar() {
    if (!clienteLimpio || !nombre) return;
    setGuardando(true);
    try {
      const id = await crearCarga(db, { fecha, cliente: clienteLimpio, tipo, usuario: nombre });
      // Se reemplaza este modal por el detalle y encima se abre el escaner,
      // asi al cerrar el escaner se vuelve al detalle de la carga
      router.dismiss();
      router.push({ pathname: '/carga/[id]', params: { id } });
      router.push({ pathname: '/carga/[id]/escanear', params: { id } });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
      <CampoFecha etiqueta="Fecha" valor={fecha} onCambiar={setFecha} />

      <View style={styles.grupo}>
        <Campo
          etiqueta="Cliente"
          value={cliente}
          onChangeText={setCliente}
          placeholder="Nombre del cliente"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
        {sugerencias.length > 0 && (
          <View style={styles.sugerencias}>
            {sugerencias.map((sugerencia) => (
              <Pressable
                key={sugerencia}
                onPress={() => setCliente(sugerencia)}
                style={({ pressed }) => [
                  styles.sugerencia,
                  pressed && styles.sugerenciaPresionada,
                ]}>
                <Text style={styles.sugerenciaTexto}>{sugerencia}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View style={styles.grupo}>
        <Text style={styles.etiqueta}>Tipo</Text>
        <SelectorTipo valor={tipo} onCambiar={setTipo} />
      </View>

      <Boton
        titulo="Empezar a escanear"
        icono="escanear"
        onPress={empezar}
        deshabilitado={!clienteLimpio}
        cargando={guardando}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: 20,
    gap: 24,
  },
  grupo: {
    gap: 8,
  },
  etiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
  },
  sugerencias: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sugerencia: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
  },
  sugerenciaPresionada: {
    backgroundColor: c.surfaceHover,
  },
  sugerenciaTexto: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
  },
});
