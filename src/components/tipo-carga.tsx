import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TipoCarga } from '@/db/repositorio';
import { Colors, FontFamily, FontSize, Paleta, Radius } from '@/constants/theme';

const c = Colors.light;

const ESTILO_TIPO: Record<
  TipoCarga,
  { fondo: string; texto: string; borde: string; titulo: string }
> = {
  miel: { fondo: Paleta.honey50, texto: Paleta.honey800, borde: Paleta.honey200, titulo: 'Miel' },
  cera: {
    fondo: Paleta.ceraFondo,
    texto: Paleta.ceraTexto,
    borde: Paleta.ceraBorde,
    titulo: 'Cera',
  },
};

/** Pastilla chica que indica si la carga es de miel o de cera. */
export function PildoraTipo({ tipo }: { tipo: TipoCarga }) {
  const estilo = ESTILO_TIPO[tipo];
  return (
    <View style={[styles.pildora, { backgroundColor: estilo.fondo, borderColor: estilo.borde }]}>
      <Text style={[styles.pildoraTexto, { color: estilo.texto }]}>{estilo.titulo}</Text>
    </View>
  );
}

type Opcion<T extends string> = { valor: T; titulo: string };

type SegmentadoProps<T extends string> = {
  opciones: Opcion<T>[];
  valor: T;
  onCambiar: (valor: T) => void;
  compacto?: boolean;
};

/** Control segmentado generico: una sola opcion elegida a la vez. */
function Segmentado<T extends string>({ opciones, valor, onCambiar, compacto }: SegmentadoProps<T>) {
  return (
    <View style={styles.selector} accessibilityRole="radiogroup">
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor;
        return (
          <Pressable
            key={opcion.valor}
            onPress={() => onCambiar(opcion.valor)}
            accessibilityRole="radio"
            accessibilityState={{ checked: activo }}
            style={[styles.opcion, compacto && styles.opcionCompacta, activo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, activo && styles.opcionTextoActivo]}>
              {opcion.titulo}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const OPCIONES_TIPO = (Object.keys(ESTILO_TIPO) as TipoCarga[]).map((tipo) => ({
  valor: tipo,
  titulo: ESTILO_TIPO[tipo].titulo,
}));

/** Control segmentado Miel / Cera, para elegir el tipo de una carga. */
export function SelectorTipo({
  valor,
  onCambiar,
}: {
  valor: TipoCarga;
  onCambiar: (tipo: TipoCarga) => void;
}) {
  return <Segmentado opciones={OPCIONES_TIPO} valor={valor} onCambiar={onCambiar} />;
}

export type FiltroTipo = TipoCarga | 'todas';

const OPCIONES_FILTRO: Opcion<FiltroTipo>[] = [
  { valor: 'todas', titulo: 'Todas' },
  ...OPCIONES_TIPO,
];

/** Filtro Todas / Miel / Cera del listado de cargas. */
export function SelectorFiltroTipo({
  valor,
  onCambiar,
}: {
  valor: FiltroTipo;
  onCambiar: (filtro: FiltroTipo) => void;
}) {
  return <Segmentado opciones={OPCIONES_FILTRO} valor={valor} onCambiar={onCambiar} compacto />;
}

const styles = StyleSheet.create({
  pildora: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  pildoraTexto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
  },
  selector: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: Radius.lg,
    backgroundColor: c.surfaceSunken,
  },
  opcion: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcionCompacta: {
    minHeight: 40,
  },
  opcionActiva: {
    backgroundColor: c.surfaceCard,
    borderWidth: 1,
    borderColor: c.borderSubtle,
  },
  opcionTexto: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: c.textMuted,
  },
  opcionTextoActivo: {
    fontFamily: FontFamily.bold,
    color: c.textStrong,
  },
});
