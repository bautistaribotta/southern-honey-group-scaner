import { Image } from 'expo-image';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormNombre } from '@/components/form-nombre';
import { Icono } from '@/components/icono';
import { Colors, FontFamily, FontSize, Radius, Tracking } from '@/constants/theme';
import { useUsuario } from '@/context/usuario';

const c = Colors.light;

// La misma foto del login de la app web
const FOTO_FONDO = require('@/assets/images/bienvenida-apicultor.webp');

/** Primer ingreso: se pide el nombre de quien carga los tambores. */
export default function Bienvenida() {
  const { cambiarNombre } = useUsuario();

  return (
    <View style={styles.pantalla}>
      <Image source={FOTO_FONDO} style={StyleSheet.absoluteFill} contentFit="cover" />
      {/* Velo con tinte pino, como en la web, para que el texto blanco se lea sobre la foto */}
      <View style={[StyleSheet.absoluteFill, styles.velo]} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
            <View style={styles.encabezado}>
              <View style={styles.marca}>
                <Icono nombre="escanear" color={c.textOnHoney} tamanio={30} />
              </View>
              <Text style={styles.titulo}>Bienvenido</Text>
              <Text style={styles.subtitulo}>
                Registrá los tambores escaneando su código y cargando los kilos y la tara.
              </Text>
            </View>

            <View style={styles.tarjeta}>
              <Text style={styles.pregunta}>¿Cómo te llamás?</Text>
              {/* Al guardar, Stack.Protected lleva solo al listado de cargas */}
              <FormNombre tituloBoton="Empezar" onGuardar={cambiarNombre} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: c.brandSecondary,
  },
  velo: {
    backgroundColor: c.overlay,
  },
  flex: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 32,
  },
  encabezado: {
    gap: 12,
  },
  marca: {
    width: 60,
    height: 60,
    borderRadius: Radius.xl,
    backgroundColor: c.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  titulo: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize['4xl'],
    letterSpacing: FontSize['4xl'] * Tracking.tight,
    color: c.textOnInverse,
  },
  subtitulo: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    lineHeight: 26,
    color: c.textOnInverse,
    opacity: 0.8,
  },
  tarjeta: {
    gap: 16,
    padding: 20,
    borderRadius: Radius['2xl'],
    backgroundColor: c.surfaceCard,
  },
  pregunta: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: c.textStrong,
  },
});
