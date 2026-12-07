import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { CampoFecha } from '@/components/campo-fecha';
import { Casilla } from '@/components/casilla';
import type { NombreIcono } from '@/components/icono';
import { SelectorTipo } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { clientesUsados, type Carga, type TipoCarga } from '@/db/repositorio';
import { fechaHoy } from '@/lib/fechas';
import { mayusculaPorPalabra } from '@/lib/texto';

const c = Colors.light;

export type DatosCarga = Pick<Carga, 'fecha' | 'cliente' | 'tipo' | 'previo_analisis'>;

type Props = {
  inicial?: DatosCarga;
  tituloBoton: string;
  iconoBoton?: NombreIcono;
  onGuardar: (datos: DatosCarga) => Promise<void>;
  /** Acciones extra debajo del boton principal (por ejemplo, eliminar) */
  children?: ReactNode;
};

/**
 * Fecha, cliente, tipo y previo a analisis de una carga. Lo comparten el alta y
 * la edicion. Previo a analisis arranca marcado: casi siempre la calidad se
 * carga en el campo, antes de tener el analisis de laboratorio.
 */
export function FormCarga({ inicial, tituloBoton, iconoBoton, onGuardar, children }: Props) {
  const db = useSQLiteContext();
  const [fecha, setFecha] = useState(inicial?.fecha ?? fechaHoy);
  const [cliente, setCliente] = useState(inicial?.cliente ?? '');
  const [tipo, setTipo] = useState<TipoCarga>(inicial?.tipo ?? 'miel');
  const [previoAnalisis, setPrevioAnalisis] = useState(
    inicial ? inicial.previo_analisis === 1 : true
  );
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

  async function guardar() {
    if (!clienteLimpio) return;
    setGuardando(true);
    try {
      await onGuardar({
        fecha,
        cliente: clienteLimpio,
        tipo,
        previo_analisis: previoAnalisis ? 1 : 0,
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={styles.form}>
      <CampoFecha etiqueta="Fecha" valor={fecha} onCambiar={setFecha} />

      <View style={styles.grupo}>
        <Campo
          etiqueta="Cliente"
          value={cliente}
          onChangeText={(texto) => setCliente(mayusculaPorPalabra(texto))}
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

      <Casilla
        titulo="Previo a análisis de laboratorio"
        detalle="Dejala marcada si la calidad todavía no está confirmada por el laboratorio."
        marcada={previoAnalisis}
        onCambiar={setPrevioAnalisis}
      />

      <View style={styles.acciones}>
        <Boton
          titulo={tituloBoton}
          icono={iconoBoton}
          onPress={guardar}
          deshabilitado={!clienteLimpio}
          cargando={guardando}
        />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 24,
  },
  grupo: {
    gap: 8,
  },
  acciones: {
    gap: 12,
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
