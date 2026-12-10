import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { CampoFecha } from '@/components/campo-fecha';
import { Casilla } from '@/components/casilla';
import type { NombreIcono } from '@/components/icono';
import { PildoraTipo, SelectorTipo } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius, Shadow } from '@/constants/theme';
import { clientesUsados, type Carga, type TipoCarga } from '@/db/repositorio';
import { fechaHoy } from '@/lib/fechas';
import { mayusculaPorPalabra } from '@/lib/texto';

const c = Colors.light;

/** Cuanto se espera despues de la ultima tecla para mostrar las sugerencias (debounce). */
const ESPERA_SUGERENCIAS_MS = 200;
const MAX_SUGERENCIAS = 6;
/*
 * Al tocar una opcion, el campo puede perder el foco antes de que el toque
 * llegue a la opcion (pasa en web): la lista se cierra un instante despues
 * para que la opcion alcance a recibirlo.
 */
const ESPERA_CIERRE_MS = 150;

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
  const [enfocado, setEnfocado] = useState(false);
  const cierre = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Lo escrito, pero recien cuando el usuario deja de tipear ESPERA_SUGERENCIAS_MS
  const [busqueda, setBusqueda] = useState('');

  useFocusEffect(
    useCallback(() => {
      clientesUsados(db).then(setAnteriores);
    }, [db])
  );

  const clienteLimpio = cliente.trim().replace(/\s+/g, ' ');

  useEffect(() => {
    const espera = setTimeout(
      () => setBusqueda(clienteLimpio.toLocaleLowerCase('es')),
      ESPERA_SUGERENCIAS_MS
    );
    return () => clearTimeout(espera);
  }, [clienteLimpio]);

  /*
   * Autocompletado: con al menos una letra escrita, los clientes anteriores que
   * la contienen (sin repetir el exacto), en una lista desplegable sobre el
   * resto del formulario. Solo mientras el campo esta enfocado.
   */
  const sugerencias =
    enfocado && busqueda
      ? anteriores
          .filter((anterior) => {
            const minuscula = anterior.toLocaleLowerCase('es');
            return minuscula.includes(busqueda) && minuscula !== busqueda;
          })
          .slice(0, MAX_SUGERENCIAS)
      : [];

  useEffect(() => () => clearTimeout(cierre.current), []);

  function alEnfocar() {
    clearTimeout(cierre.current);
    setEnfocado(true);
  }

  function alDesenfocar() {
    cierre.current = setTimeout(() => setEnfocado(false), ESPERA_CIERRE_MS);
  }

  function elegir(sugerencia: string) {
    setCliente(sugerencia);
    setBusqueda(sugerencia.toLocaleLowerCase('es'));
  }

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

      <View style={[styles.grupo, styles.grupoCliente]}>
        <Campo
          etiqueta="Cliente"
          value={cliente}
          onChangeText={(texto) => setCliente(mayusculaPorPalabra(texto))}
          onFocus={alEnfocar}
          onBlur={alDesenfocar}
          placeholder="Nombre del cliente"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
        {sugerencias.length > 0 && (
          <View style={styles.desplegable} accessibilityRole="menu">
            {sugerencias.map((sugerencia, indice) => (
              <Pressable
                key={sugerencia}
                onPress={() => elegir(sugerencia)}
                accessibilityRole="menuitem"
                style={({ pressed }) => [
                  styles.opcion,
                  indice > 0 && styles.opcionSeparada,
                  pressed && styles.opcionPresionada,
                ]}>
                <Text style={styles.opcionTexto} numberOfLines={1}>
                  {sugerencia}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View style={styles.grupo}>
        <Text style={styles.etiqueta}>Tipo</Text>
        {inicial ? (
          <View style={styles.tipoFijo}>
            <PildoraTipo tipo={tipo} />
            <Text style={styles.ayuda}>No se puede cambiar.</Text>
          </View>
        ) : (
          <SelectorTipo valor={tipo} onCambiar={setTipo} />
        )}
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
  tipoFijo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ayuda: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
  grupoCliente: {
    // La lista desplegable tiene que quedar encima de los campos que siguen
    zIndex: 10,
  },
  desplegable: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
    overflow: 'hidden',
    ...Shadow.lg,
  },
  opcion: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  opcionSeparada: {
    borderTopWidth: 1,
    borderTopColor: c.borderSubtle,
  },
  opcionPresionada: {
    backgroundColor: c.surfaceHover,
  },
  opcionTexto: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    color: c.textStrong,
  },
});
