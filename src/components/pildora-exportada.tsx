import { StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/icono';
import { Colors, FontFamily, FontSize, Paleta, Radius } from '@/constants/theme';

const c = Colors.light;

/** Pastilla verde que indica que la carga ya se exporto a CSV y no cambio despues. */
export function PildoraExportada() {
  return (
    <View style={styles.pildora} accessibilityLabel="Exportada a CSV">
      <Icono nombre="check" color={c.success} tamanio={12} />
      <Text style={styles.texto}>Exportada</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pildora: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Paleta.success200,
    backgroundColor: c.successSurface,
  },
  texto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: c.success,
  },
});
