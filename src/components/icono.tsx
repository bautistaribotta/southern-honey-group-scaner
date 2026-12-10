import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

type NombreSimbolo = ComponentProps<typeof SymbolView>['name'];

/**
 * Iconos de la app: SF Symbols en iPhone y Material Symbols en Android (la
 * misma familia que usa el sistema web). Cada icono declara los dos nombres.
 */
export const ICONOS = {
  agregar: { ios: 'plus', android: 'add', web: 'add' },
  escanear: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  compartir: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  buscar: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  editar: { ios: 'pencil', android: 'edit', web: 'edit' },
  eliminar: { ios: 'trash', android: 'delete', web: 'delete' },
  persona: { ios: 'person.crop.circle', android: 'person', web: 'person' },
  flecha: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  desplegar: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  teclado: { ios: 'keyboard', android: 'keyboard', web: 'keyboard' },
  linternaOn: { ios: 'flashlight.on.fill', android: 'flashlight_on', web: 'flashlight_on' },
  linternaOff: { ios: 'flashlight.off.fill', android: 'flashlight_off', web: 'flashlight_off' },
  cerrar: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  cargas: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
  pago: { ios: 'dollarsign.circle', android: 'payments', web: 'payments' },
  documento: { ios: 'doc.text', android: 'description', web: 'description' },
} satisfies Record<string, NombreSimbolo>;

export type NombreIcono = keyof typeof ICONOS;

type Props = {
  nombre: NombreIcono;
  color: string;
  tamanio?: number;
};

export function Icono({ nombre, color, tamanio = 22 }: Props) {
  return <SymbolView name={ICONOS[nombre]} tintColor={color} size={tamanio} />;
}
