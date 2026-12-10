import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * Tapa con el color de fondo lo que queda detras del teclado. En iOS 26 el
 * teclado es traslucido y los botones amarillos se ven a traves de las teclas.
 * Va como ultimo elemento de una pantalla que llega hasta el borde de abajo.
 */
export function FondoTeclado() {
  const [alto, setAlto] = useState(0);

  useEffect(() => {
    // En Android el teclado es opaco
    if (Platform.OS !== 'ios') return;
    const aparece = Keyboard.addListener('keyboardWillShow', (evento) =>
      setAlto(evento.endCoordinates.height)
    );
    // Recien cuando termino de bajar, para que no se vea el contenido mientras baja
    const desaparece = Keyboard.addListener('keyboardDidHide', () => setAlto(0));
    return () => {
      aparece.remove();
      desaparece.remove();
    };
  }, []);

  if (alto === 0) return null;
  return <View pointerEvents="none" style={[styles.fondo, { height: alto }]} />;
}

const styles = StyleSheet.create({
  fondo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.light.surfaceApp,
  },
});
