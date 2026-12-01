import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { CodigoRepetidoError } from '@/db/repositorio';
import { formatearKilos, kilosParaCampo, netoDe, parsearKilos } from '@/lib/kilos';

export type DatosTambor = { codigo: string; bruto: number; tara: number };

type Props = {
  inicial?: Partial<DatosTambor>;
  tituloBoton: string;
  onGuardar: (datos: DatosTambor) => Promise<void>;
  /** Acciones extra debajo del boton principal (cancelar, eliminar, etc.) */
  children?: ReactNode;
};

const c = Colors.light;

/**
 * Formulario de un tambor: codigo, peso bruto y tara (los dos a mano, cada
 * tambor tiene su propia tara) y el neto calculado en vivo.
 */
export function FormTambor({ inicial, tituloBoton, onGuardar, children }: Props) {
  const [codigo, setCodigo] = useState(inicial?.codigo ?? '');
  const [bruto, setBruto] = useState(
    inicial?.bruto !== undefined ? kilosParaCampo(inicial.bruto) : ''
  );
  const [tara, setTara] = useState(inicial?.tara !== undefined ? kilosParaCampo(inicial.tara) : '');
  const [intentado, setIntentado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const refTara = useRef<ComponentRef<typeof TextInput>>(null);

  const codigoLimpio = codigo.trim();
  const brutoNumero = parsearKilos(bruto);
  const taraNumero = parsearKilos(tara);

  const errorCodigo = !codigoLimpio ? 'Escaneá o escribí el código del tambor.' : errorGuardado;
  const errorBruto =
    brutoNumero === null
      ? 'Ingresá el peso bruto en kilos.'
      : brutoNumero <= 0
        ? 'El peso bruto tiene que ser mayor a 0.'
        : null;
  const errorTara =
    taraNumero === null
      ? 'Ingresá la tara en kilos.'
      : brutoNumero !== null && taraNumero >= brutoNumero
        ? 'La tara tiene que ser menor que el peso bruto.'
        : null;

  const valido = !errorCodigo && !errorBruto && !errorTara;
  const neto =
    brutoNumero !== null && taraNumero !== null && !errorTara
      ? netoDe(brutoNumero, taraNumero)
      : null;

  async function guardar() {
    setIntentado(true);
    if (!valido || brutoNumero === null || taraNumero === null) return;
    setGuardando(true);
    try {
      await onGuardar({ codigo: codigoLimpio, bruto: brutoNumero, tara: taraNumero });
    } catch (error) {
      if (error instanceof CodigoRepetidoError) {
        setErrorGuardado(error.message);
      } else {
        throw error;
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={styles.form}>
      <Campo
        etiqueta="Código del tambor"
        value={codigo}
        onChangeText={(texto) => {
          setCodigo(texto);
          setErrorGuardado(null);
        }}
        placeholder="Código de barras"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!inicial?.codigo}
        error={intentado || errorGuardado ? errorCodigo : null}
      />

      <View style={styles.fila}>
        <View style={styles.columna}>
          <Campo
            etiqueta="Peso bruto (kg)"
            value={bruto}
            onChangeText={setBruto}
            placeholder="0,0"
            keyboardType="decimal-pad"
            returnKeyType="next"
            autoFocus={!!inicial?.codigo && inicial.bruto === undefined}
            onSubmitEditing={() => refTara.current?.focus()}
            error={intentado ? errorBruto : null}
          />
        </View>
        <View style={styles.columna}>
          <Campo
            ref={refTara}
            etiqueta="Tara (kg)"
            value={tara}
            onChangeText={setTara}
            placeholder="0,0"
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={guardar}
            error={intentado ? errorTara : null}
          />
        </View>
      </View>

      <View style={styles.neto}>
        <Text style={styles.netoEtiqueta}>Peso neto</Text>
        <Text style={styles.netoValor}>{neto === null ? '—' : `${formatearKilos(neto)} kg`}</Text>
      </View>

      <Boton titulo={tituloBoton} icono="check" onPress={guardar} cargando={guardando} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  fila: {
    flexDirection: 'row',
    gap: 12,
  },
  columna: {
    flex: 1,
  },
  neto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: Radius.lg,
    backgroundColor: c.successSurface,
  },
  netoEtiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: c.textBody,
  },
  netoValor: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize.xl,
    color: c.success,
    fontVariant: ['tabular-nums'],
  },
});
