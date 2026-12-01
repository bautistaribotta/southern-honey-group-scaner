import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';

type Props = TextInputProps & {
  etiqueta: string;
  error?: string | null;
  ayuda?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

const c = Colors.light;

/**
 * Campo de texto con etiqueta. La fuente nunca baja de 16px: es el piso de
 * legibilidad del repo y evita el zoom de iOS en vistas web.
 */
export function Campo({ etiqueta, error, ayuda, style, onFocus, onBlur, ref, ...props }: Props) {
  const [enfocado, setEnfocado] = useState(false);

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={c.textSubtle}
        selectionColor={c.brandActive}
        cursorColor={c.brandActive}
        style={[
          styles.input,
          enfocado && styles.inputEnfocado,
          error ? styles.inputError : null,
          style,
        ]}
        onFocus={(evento) => {
          setEnfocado(true);
          onFocus?.(evento);
        }}
        onBlur={(evento) => {
          setEnfocado(false);
          onBlur?.(evento);
        }}
        {...props}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : ayuda ? (
        <Text style={styles.ayuda}>{ayuda}</Text>
      ) : null}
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
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    color: c.textStrong,
  },
  inputEnfocado: {
    borderColor: c.brand,
    borderWidth: 2,
    paddingHorizontal: 13,
  },
  inputError: {
    borderColor: c.danger,
  },
  error: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.danger,
  },
  ayuda: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
});
