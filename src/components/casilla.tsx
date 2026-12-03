import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/icono';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';

type Props = {
  titulo: string;
  /** Aclaracion debajo del titulo */
  detalle?: string;
  marcada: boolean;
  onCambiar: (marcada: boolean) => void;
};

const c = Colors.light;

/** Casilla de verificacion con titulo y aclaracion; toda la fila es tocable. */
export function Casilla({ titulo, detalle, marcada, onCambiar }: Props) {
  return (
    <Pressable
      onPress={() => onCambiar(!marcada)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      accessibilityLabel={titulo}
      style={({ pressed }) => [styles.fila, pressed && styles.filaPresionada]}>
      <View style={[styles.caja, marcada && styles.cajaMarcada]}>
        {marcada && <Icono nombre="check" color={c.textOnHoney} tamanio={16} />}
      </View>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{titulo}</Text>
        {detalle ? <Text style={styles.detalle}>{detalle}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
  },
  filaPresionada: {
    backgroundColor: c.surfaceHover,
  },
  caja: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    borderWidth: 2,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
  },
  cajaMarcada: {
    borderColor: c.brand,
    backgroundColor: c.brand,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  titulo: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: c.textStrong,
  },
  detalle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 18,
    color: c.textMuted,
  },
});
