/**
 * Design system de Southern Honey Group, portado de main/static/base.css del
 * sistema web. Los valores oklch se copian tal cual de alla: si cambia un color
 * en la web, se actualiza el mismo string aca.
 */

import { Platform } from 'react-native';

import { oklch } from '@/constants/oklch';

/* ---- Escala de marca (pino + miel + arena) ---- */
export const Paleta = {
  pine900: oklch('25.391% 0.0349 170.220'),
  pine950: oklch('20.493% 0.0261 168.787'),

  honey50: oklch('97.976% 0.0248 89.209'),
  honey200: oklch('91.421% 0.1109 90.281'),
  honey300: oklch('88.005% 0.1522 89.586'),
  honey500: oklch('82.165% 0.1702 78.880'),
  honey600: oklch('73.643% 0.1545 76.330'),
  honey700: oklch('62.845% 0.1330 73.541'),
  honey800: oklch('53% 0.1150 70'),
  honeyTint10: oklch('82.165% 0.1702 78.880 / 0.12'),
  honeyTint20: oklch('82.165% 0.1702 78.880 / 0.22'),

  sand50: oklch('98.223% 0.0110 89.721'),
  sand100: oklch('95.850% 0.0180 89.358'),
  sand200: oklch('92.283% 0.0239 88.239'),
  sand300: oklch('86.287% 0.0316 86.465'),
  sand400: oklch('75.731% 0.0426 86.720'),
  sand500: oklch('62.987% 0.0425 87.546'),
  sand550: oklch('53% 0.0425 87.546'),
  sand600: oklch('50.855% 0.0434 90.707'),
  sand700: oklch('39.222% 0.0362 90.381'),
  sand800: oklch('29.504% 0.0268 88.715'),

  success50: oklch('96.224% 0.0157 160.625'),
  success200: oklch('88.381% 0.0483 158.430'),
  success500: oklch('63.416% 0.1283 156.197'),
  success600: oklch('51% 0.1120 154.949'),

  danger50: oklch('95.794% 0.0163 17.441'),
  danger500: oklch('59.655% 0.1818 24.512'),
  danger600: oklch('54.818% 0.1821 25.563'),

  /* Etiqueta de cera (--color-cera-* de base.css) */
  ceraFondo: oklch('98.73% 0.0262 102.21'),
  ceraTexto: oklch('55.38% 0.1207 66.44'),
  ceraBorde: oklch('94.51% 0.1243 101.54'),

  blanco: oklch('100% 0 0'),
  /* Tinta de los PDF (remitos): negro puro, como los del sistema web */
  negro: oklch('0% 0 0'),
  blancoTransparente6: oklch('100% 0 0 / 0.06'),
  blancoTransparente12: oklch('100% 0 0 / 0.12'),
  velo: oklch('20.493% 0.0261 168.787 / 0.50'),
} as const;

/* ---- Aliases semanticos (mismos nombres que en base.css) ---- */
const semanticos = {
  surfaceApp: Paleta.sand50,
  surfaceCard: Paleta.blanco,
  surfaceSunken: Paleta.sand100,
  surfaceHover: Paleta.sand100,
  borderSubtle: Paleta.sand200,
  borderDefault: Paleta.sand300,
  textStrong: Paleta.sand800,
  textBody: Paleta.sand700,
  textMuted: Paleta.sand600,
  textSubtle: Paleta.sand550,
  iconSubtle: Paleta.sand500,
  textOnHoney: Paleta.pine950,
  textOnInverse: Paleta.sand50,
  brand: Paleta.honey500,
  brandHover: Paleta.honey600,
  brandActive: Paleta.honey700,
  brandSecondary: Paleta.pine900,
  link: Paleta.honey800,
  success: Paleta.success600,
  successSurface: Paleta.success50,
  danger: Paleta.danger600,
  dangerSurface: Paleta.danger50,
  overlay: Paleta.velo,

  /* Claves que usan los componentes de la plantilla de Expo */
  text: Paleta.sand800,
  background: Paleta.sand50,
  backgroundElement: Paleta.sand100,
  backgroundSelected: Paleta.honeyTint10,
  textSecondary: Paleta.sand600,
};

/**
 * El sistema web solo tiene modo claro, asi que la app tambien. Se deja la
 * clave dark apuntando al mismo tema para no romper los hooks de la plantilla.
 */
export const Colors = {
  light: semanticos,
  dark: semanticos,
} as const;

export type ThemeColor = keyof typeof Colors.light;

/* ---- Tipografia: Plus Jakarta Sans, una familia por peso ---- */
export const FontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extra: 'PlusJakartaSans_800ExtraBold',
} as const;

/* Escala en px (base.css usa rem con base 16px) */
export const FontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  md: 18,
  lg: 20,
  xl: 24,
  '2xl': 30,
  '3xl': 32,
  '4xl': 40,
} as const;

/* En em, como en base.css: multiplicar por el fontSize para obtener px */
export const Tracking = {
  tight: -0.02,
  normal: 0,
  wide: 0.05,
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: FontFamily.regular,
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: FontFamily.regular,
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});

/* ---- Radios (rem de base.css pasados a px) ---- */
export const Radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  pill: 9999,
} as const;

/* ---- Sombras con tinte pino (boxShadow de la nueva arquitectura) ---- */
const tintePino = (alfa: number) => oklch(`20.493% 0.0261 168.787 / ${alfa}`);

export const Shadow = {
  xs: { boxShadow: `0 1px 2px ${tintePino(0.06)}` },
  sm: { boxShadow: `0 1px 3px ${tintePino(0.09)}, 0 1px 2px ${tintePino(0.05)}` },
  md: { boxShadow: `0 4px 6px -1px ${tintePino(0.09)}, 0 2px 4px -2px ${tintePino(0.06)}` },
  lg: { boxShadow: `0 10px 15px -3px ${tintePino(0.11)}, 0 4px 6px -4px ${tintePino(0.07)}` },
  xl: { boxShadow: `0 20px 25px -5px ${tintePino(0.13)}, 0 8px 10px -6px ${tintePino(0.08)}` },
  honey: { boxShadow: `0 6px 16px -4px ${oklch('82.165% 0.1702 78.880 / 0.40')}` },
} as const;

/* ---- Movimiento (ms) ---- */
export const Duration = {
  fast: 150,
  normal: 200,
  slow: 300,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
