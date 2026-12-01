import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import { dateAFecha, fechaADate, formatearFecha } from '@/lib/fechas';

type Props = {
  etiqueta: string;
  /** AAAA-MM-DD */
  valor: string;
  onCambiar: (fecha: string) => void;
};

const c = Colors.light;

/**
 * Campo de fecha con el selector nativo: en iPhone el compacto de iOS, en
 * Android el dialogo de calendario. No deja elegir fechas futuras.
 */
export function CampoFecha({ etiqueta, valor, onCambiar }: Props) {
  const fecha = fechaADate(valor);
  const hoy = new Date();

  function abrirEnAndroid() {
    DateTimePickerAndroid.open({
      value: fecha,
      mode: 'date',
      maximumDate: hoy,
      onChange: (evento, elegida) => {
        if (evento.type === 'set' && elegida) onCambiar(dateAFecha(elegida));
      },
    });
  }

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      {Platform.OS === 'ios' ? (
        <View style={styles.filaIos}>
          <DateTimePicker
            value={fecha}
            mode="date"
            display="compact"
            locale="es-AR"
            themeVariant="light"
            accentColor={c.brandActive}
            maximumDate={hoy}
            onChange={(_, elegida) => {
              if (elegida) onCambiar(dateAFecha(elegida));
            }}
          />
        </View>
      ) : (
        <Pressable
          onPress={Platform.OS === 'android' ? abrirEnAndroid : undefined}
          accessibilityRole="button"
          accessibilityHint="Abre el calendario para cambiar la fecha"
          style={({ pressed }) => [styles.boton, pressed && styles.botonPresionado]}>
          <Text style={styles.valor}>{formatearFecha(valor)}</Text>
          <Text style={styles.accion}>Cambiar</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    gap: 6,
  },
  etiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
  },
  filaIos: {
    alignItems: 'flex-start',
  },
  boton: {
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  botonPresionado: {
    backgroundColor: c.surfaceHover,
  },
  valor: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    color: c.textStrong,
  },
  accion: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.link,
  },
});
