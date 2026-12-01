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

type SelectorProps = {
  valor: TipoCarga;
  onCambiar: (tipo: TipoCarga) => void;
};

/** Control segmentado Miel / Cera. */
export function SelectorTipo({ valor, onCambiar }: SelectorProps) {
  return (
    <View style={styles.selector} accessibilityRole="radiogroup">
      {(Object.keys(ESTILO_TIPO) as TipoCarga[]).map((tipo) => {
        const activo = tipo === valor;
        return (
          <Pressable
            key={tipo}
            onPress={() => onCambiar(tipo)}
            accessibilityRole="radio"
            accessibilityState={{ checked: activo }}
            style={[styles.opcion, activo && styles.opcionActiva]}>
            <Text style={[styles.opcionTexto, activo && styles.opcionTextoActivo]}>
              {ESTILO_TIPO[tipo].titulo}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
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
