import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, FontFamily, FontSize, ThemeColor, Tracking } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const colorPorTipo = type === 'linkPrimary' ? theme.link : theme[themeColor ?? 'text'];

  return <Text style={[{ color: colorPorTipo }, styles[type], style]} {...rest} />;
}

/**
 * Con fuentes propias, React Native no sintetiza pesos: cada peso es una familia
 * distinta, por eso se usa fontFamily en vez de fontWeight.
 */
const styles = StyleSheet.create({
  small: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  smallBold: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  default: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    lineHeight: 24,
  },
  title: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize['4xl'],
    lineHeight: 48,
    letterSpacing: FontSize['4xl'] * Tracking.tight,
  },
  subtitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xl,
    lineHeight: 32,
    letterSpacing: FontSize.xl * Tracking.tight,
  },
  link: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    lineHeight: 30,
  },
  linkPrimary: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    lineHeight: 30,
  },
  code: {
    fontFamily: Fonts.mono,
    fontSize: FontSize.xs,
  },
});
