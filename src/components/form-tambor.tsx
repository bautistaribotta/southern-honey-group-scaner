import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Segmentado } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { CodigoRepetidoError, type TipoCarga } from '@/db/repositorio';
import { CALIDADES, calidadDelTipo, type CodigoCalidad } from '@/lib/calidades';
import { formatearKilos, kilosParaCampo, netoDe, parsearKilos } from '@/lib/kilos';

export type DatosTambor = { codigo: string; calidad: CodigoCalidad; bruto: number; tara: number };

type Props = {
  /** Tipo de la carga: define que calidades se ofrecen */
  tipo: TipoCarga;
  /**
   * calidad inicial: la del tambor al editar, o la ultima usada en la carga al
   * cargar uno nuevo. null o una calidad de otro tipo: ninguna elegida.
   */
  inicial?: Partial<Omit<DatosTambor, 'calidad'>> & { calidad?: CodigoCalidad | null };
  tituloBoton: string;
  onGuardar: (datos: DatosTambor) => Promise<void>;
  /** Acciones extra debajo del boton principal (cancelar, eliminar, etc.) */
  children?: ReactNode;
};

const c = Colors.light;

/**
 * Formulario de un tambor: codigo, calidad (segun el tipo de la carga), peso
 * bruto y tara (los dos a mano, cada tambor tiene su propia tara) y el neto
 * calculado en vivo.
 */
export function FormTambor({ tipo, inicial, tituloBoton, onGuardar, children }: Props) {
  const [codigo, setCodigo] = useState(inicial?.codigo ?? '');
  const [calidad, setCalidad] = useState<CodigoCalidad | null>(() => {
    const propuesta = inicial?.calidad ?? null;
    return calidadDelTipo(tipo, propuesta) ? propuesta : null;
  });
  const [bruto, setBruto] = useState(
    inicial?.bruto !== undefined ? kilosParaCampo(inicial.bruto) : ''
  );
  const [tara, setTara] = useState(inicial?.tara !== undefined ? kilosParaCampo(inicial.tara) : '');
  const [intentado, setIntentado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const codigoLimpio = codigo.trim();
  const brutoNumero = parsearKilos(bruto);
  const taraNumero = parsearKilos(tara);

  const errorCodigo = !codigoLimpio ? 'Escaneá o escribí el código del tambor.' : errorGuardado;
  const errorCalidad = calidad === null ? 'Elegí la calidad del tambor.' : null;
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

  const valido = !errorCodigo && !errorCalidad && !errorBruto && !errorTara;
  const neto =
    brutoNumero !== null && taraNumero !== null && !errorTara
      ? netoDe(brutoNumero, taraNumero)
      : null;

  async function guardar() {
    setIntentado(true);
    if (!valido || calidad === null || brutoNumero === null || taraNumero === null) return;
    setGuardando(true);
    try {
      await onGuardar({ codigo: codigoLimpio, calidad, bruto: brutoNumero, tara: taraNumero });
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

      <View style={styles.grupo}>
        <Text style={styles.etiqueta}>Calidad</Text>
        <Segmentado
          opciones={CALIDADES[tipo].map((opcion) => ({ valor: opcion.codigo, titulo: opcion.titulo }))}
          valor={calidad}
          onCambiar={setCalidad}
          vertical
          conError={intentado && !!errorCalidad}
        />
        {intentado && errorCalidad && <Text style={styles.error}>{errorCalidad}</Text>}
      </View>

      <View style={styles.fila}>
        <View style={styles.columna}>
          <Campo
            etiqueta="Peso bruto (kg)"
            value={bruto}
            onChangeText={setBruto}
            placeholder="0,0"
            keyboardType="decimal-pad"
            autoFocus={!!inicial?.codigo && inicial.bruto === undefined}
            error={intentado ? errorBruto : null}
          />
        </View>
        <View style={styles.columna}>
          <Campo
            etiqueta="Tara (kg)"
            value={tara}
            onChangeText={setTara}
            placeholder="0,0"
            keyboardType="decimal-pad"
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
  grupo: {
    gap: 8,
  },
  etiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
  },
  error: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.danger,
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
