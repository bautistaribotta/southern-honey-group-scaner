import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/icono';
import type { Opcion } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';

type Props<T extends string> = {
  etiqueta: string;
  opciones: Opcion<T>[];
  /** null: ninguna opcion elegida todavia */
  valor: T | null;
  onCambiar: (valor: T) => void;
  placeholder: string;
  error?: string | null;
};

const c = Colors.light;

/**
 * Menu desplegable con etiqueta, con el mismo aspecto que Campo. Las opciones
 * se abren debajo del campo (no en un modal) para que funcione igual dentro
 * del panel de escaneo, y se cierran al elegir una.
 */
export function CampoSelector<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
  placeholder,
  error,
}: Props<T>) {
  const [abierto, setAbierto] = useState(false);
  const elegida = opciones.find((opcion) => opcion.valor === valor);

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Pressable
        onPress={() => {
          // El teclado taparia las opciones
          Keyboard.dismiss();
          setAbierto((anterior) => !anterior);
        }}
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        accessibilityValue={{ text: elegida?.titulo ?? placeholder }}
        accessibilityState={{ expanded: abierto }}
        style={({ pressed }) => [
          styles.campo,
          abierto && styles.campoAbierto,
          error && !abierto ? styles.campoError : null,
          pressed && styles.campoPresionado,
        ]}>
        <Text style={[styles.valor, !elegida && styles.placeholder]} numberOfLines={1}>
          {elegida?.titulo ?? placeholder}
        </Text>
        <View style={abierto && styles.flechaAbierta}>
          <Icono nombre="desplegar" color={c.textMuted} tamanio={18} />
        </View>
      </Pressable>

      {abierto && (
        <View style={styles.lista} accessibilityRole="menu">
          {opciones.map((opcion, indice) => {
            const activa = opcion.valor === valor;
            return (
              <Pressable
                key={opcion.valor}
                onPress={() => {
                  onCambiar(opcion.valor);
                  setAbierto(false);
                }}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: activa }}
                style={({ pressed }) => [
                  styles.opcion,
                  indice > 0 && styles.opcionSeparada,
                  activa && styles.opcionActiva,
                  pressed && styles.opcionPresionada,
                ]}>
                <Text style={[styles.opcionTexto, activa && styles.opcionTextoActivo]}>
                  {opcion.titulo}
                </Text>
                {activa && <Icono nombre="check" color={c.brandActive} tamanio={18} />}
              </Pressable>
            );
          })}
        </View>
      )}

      {error && !abierto ? <Text style={styles.error}>{error}</Text> : null}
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
  campo: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
  },
  campoAbierto: {
    borderColor: c.brand,
    borderWidth: 2,
    paddingHorizontal: 13,
  },
  campoError: {
    borderColor: c.danger,
  },
  campoPresionado: {
    backgroundColor: c.surfaceHover,
  },
  valor: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    color: c.textStrong,
  },
  placeholder: {
    color: c.textSubtle,
  },
  flechaAbierta: {
    transform: [{ rotate: '180deg' }],
  },
  lista: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
    overflow: 'hidden',
  },
  opcion: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  opcionSeparada: {
    borderTopWidth: 1,
    borderTopColor: c.borderSubtle,
  },
  opcionActiva: {
    backgroundColor: c.backgroundSelected,
  },
  opcionPresionada: {
    backgroundColor: c.surfaceHover,
  },
  opcionTexto: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    color: c.textBody,
  },
  opcionTextoActivo: {
    fontFamily: FontFamily.bold,
    color: c.textStrong,
  },
  error: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.danger,
  },
});
