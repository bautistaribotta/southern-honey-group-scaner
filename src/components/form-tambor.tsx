import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { CampoSelector } from '@/components/campo-selector';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { CodigoRepetidoError, type TipoCarga } from '@/db/repositorio';
import { CALIDADES, calidadDelTipo, type CodigoCalidad } from '@/lib/calidades';
import { formatearKilos, kilosParaCampo, netoDe, parsearKilos } from '@/lib/kilos';

export type DatosTambor = { codigo: string; calidad: CodigoCalidad; bruto: number; tara: number };

type Props = {
  /** Tipo de la carga: define que calidades se ofrecen */
  tipo: TipoCarga;
  /**
   * calidad inicial: la del tambor al editar. Un tambor nuevo arranca sin
   * calidad (no se propone ninguna) y no se guarda hasta que se elige una.
   * null o una calidad de otro tipo: ninguna elegida.
   */
  inicial?: Partial<Omit<DatosTambor, 'calidad'>> & { calidad?: CodigoCalidad | null };
  tituloBoton: string;
  onGuardar: (datos: DatosTambor) => Promise<void>;
  /** Acciones extra debajo del boton principal (cancelar, eliminar, etc.) */
  children?: ReactNode;
};

const c = Colors.light;

/**
 * Formulario de un tambor de miel: codigo, calidad, peso bruto y tara (los dos
 * a mano, cada tambor tiene su propia tara) y el neto calculado en vivo.
 *
 * En la cera no hay codigo de barras ni tara: el codigo es el numero de pesada
 * que llega en inicial.codigo (no se edita) y hay un solo campo de peso, que se
 * guarda como bruto con tara 0.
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

  const esCera = tipo === 'cera';
  const codigoLimpio = codigo.trim();
  const brutoNumero = parsearKilos(bruto);
  const taraNumero = esCera ? 0 : parsearKilos(tara);

  const errorCodigo = !codigoLimpio ? 'Escaneá o escribí el código del tambor.' : errorGuardado;
  const errorCalidad = calidad === null ? 'Elegí la calidad del tambor.' : null;
  const errorBruto =
    brutoNumero === null
      ? esCera
        ? 'Ingresá el peso en kilos.'
        : 'Ingresá el peso bruto en kilos.'
      : brutoNumero <= 0
        ? esCera
          ? 'El peso tiene que ser mayor a 0.'
          : 'El peso bruto tiene que ser mayor a 0.'
        : null;
  const errorTara = esCera
    ? null
    : taraNumero === null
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
      {esCera ? (
        <Text style={styles.pesada}>Pesada {codigoLimpio}</Text>
      ) : (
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
      )}
      {esCera && errorGuardado ? <Text style={styles.error}>{errorGuardado}</Text> : null}

      <CampoSelector
        etiqueta="Calidad"
        opciones={CALIDADES[tipo].map((opcion) => ({
          valor: opcion.codigo,
          titulo: opcion.titulo,
        }))}
        valor={calidad}
        onCambiar={setCalidad}
        placeholder="Elegí la calidad"
        error={intentado ? errorCalidad : null}
      />

      {esCera ? (
        <Campo
          etiqueta="Peso (kg)"
          value={bruto}
          onChangeText={setBruto}
          placeholder="0,0"
          keyboardType="decimal-pad"
          error={intentado ? errorBruto : null}
        />
      ) : (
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
      )}

      {!esCera && (
        <View style={styles.neto}>
          <Text style={styles.netoEtiqueta}>Peso neto</Text>
          <Text style={styles.netoValor}>{neto === null ? '—' : `${formatearKilos(neto)} kg`}</Text>
        </View>
      )}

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
  pesada: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize.xl,
    color: c.textStrong,
  },
  error: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.danger,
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
