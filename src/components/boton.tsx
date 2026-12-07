import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono, type NombreIcono } from '@/components/icono';
import { Colors, FontFamily, FontSize, Paleta, Radius, Shadow } from '@/constants/theme';

type Variante = 'primario' | 'secundario' | 'peligro';

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  icono?: NombreIcono;
  deshabilitado?: boolean;
  cargando?: boolean;
};

const c = Colors.light;

const COLORES: Record<
  Variante,
  { fondo: string; presionado: string; texto: string; borde: string }
> = {
  primario: { fondo: c.brand, presionado: c.brandHover, texto: c.textOnHoney, borde: c.brand },
  secundario: {
    fondo: c.surfaceCard,
    presionado: c.surfaceHover,
    texto: c.textStrong,
    borde: c.borderDefault,
  },
  peligro: {
    fondo: c.surfaceCard,
    presionado: c.dangerSurface,
    texto: c.danger,
    borde: Paleta.danger50,
  },
};

/** Boton grande (52px de alto) para usar con guantes o al sol en el campo. */
export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  icono,
  deshabilitado,
  cargando,
}: Props) {
  const colores = COLORES[variante];
  const inactivo = deshabilitado || cargando;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo }}
      style={({ pressed }) => [
        styles.base,
        variante === 'primario' && Shadow.honey,
        {
          backgroundColor: pressed ? colores.presionado : colores.fondo,
          borderColor: colores.borde,
        },
        inactivo && styles.inactivo,
      ]}>
      <View style={styles.contenido}>
        {cargando ? (
          <ActivityIndicator color={colores.texto} />
        ) : (
          icono && <Icono nombre={icono} color={colores.texto} tamanio={20} />
        )}
        <Text style={[styles.texto, { color: colores.texto }]}>{titulo}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    // Chico para que dos botones lado a lado (Exportar CSV y Remito) entren en un renglon
    paddingHorizontal: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
  },
  contenido: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  texto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
  },
  inactivo: {
    opacity: 0.5,
  },
});
