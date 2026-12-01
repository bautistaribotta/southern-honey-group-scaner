/**
 * Conversor de colores oklch para React Native.
 *
 * React Native no entiende oklch(): solo acepta hex, rgb y hsl. Los colores del
 * design system se escriben en oklch (igual que en base.css del sistema web) y
 * esta funcion los traduce a rgba al cargar el tema.
 *
 * Esta en JavaScript con CommonJS porque tambien lo usa app.config.ts, y el
 * cargador de configuracion de Expo no puede importar archivos .ts. Los tipos
 * estan en oklch.d.ts.
 *
 * Formato de entrada, el mismo que en CSS sin el "oklch(...)":
 *   oklch('25.391% 0.0349 170.220')
 *   oklch('82.165% 0.1702 78.880 / 0.12')
 */

function parsear(valor) {
  const [color, alfa] = valor.split('/').map((parte) => parte.trim());
  const [l, c, h] = color.split(/\s+/);

  const luminosidad = l.endsWith('%') ? parseFloat(l) / 100 : parseFloat(l);
  const opacidad =
    alfa === undefined ? 1 : alfa.endsWith('%') ? parseFloat(alfa) / 100 : parseFloat(alfa);

  return { l: luminosidad, c: parseFloat(c), h: parseFloat(h), a: opacidad };
}

function linealASrgb(x) {
  const valor = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  return Math.round(Math.min(Math.max(valor, 0), 1) * 255);
}

function aRgba(valor) {
  const { l: L, c: C, h: H, a } = parsear(valor);
  const radianes = (H * Math.PI) / 180;
  const A = C * Math.cos(radianes);
  const B = C * Math.sin(radianes);

  const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s = Math.pow(L - 0.0894841775 * A - 1.291485548 * B, 3);

  return {
    r: linealASrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: linealASrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: linealASrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a,
  };
}

/** Color oklch listo para usar en estilos de React Native. */
function oklch(valor) {
  const { r, g, b, a } = aRgba(valor);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Variante en hexadecimal para la configuracion nativa (app.config.ts), donde
 * iOS y Android solo aceptan hex. Ignora la opacidad.
 */
function oklchAHex(valor) {
  const { r, g, b } = aRgba(valor);
  return '#' + [r, g, b].map((canal) => canal.toString(16).padStart(2, '0')).join('');
}

module.exports = { oklch, oklchAHex };
