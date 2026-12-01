import { Colors } from '@/constants/theme';

/**
 * La app sigue al sistema web, que solo tiene modo claro: el tema no depende
 * del modo del telefono.
 */
export function useTheme() {
  return Colors.light;
}
