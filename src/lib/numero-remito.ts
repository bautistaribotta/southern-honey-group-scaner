/*
 * Numeracion de remitos de la app: ABC-00012.
 *
 * - Todo es automatico: el usuario no elige ni cambia nada.
 * - Las 3 letras son de cada telefono y salen del nombre del usuario la primera
 *   vez que se numera una carga: inicial del nombre y dos primeras letras del
 *   apellido ("Juan Perez" -> JPE), o las tres primeras si es una sola palabra
 *   ("Juan" -> JUA). Despues quedan fijas aunque cambie el nombre, para que
 *   todos los remitos del telefono lleven las mismas.
 * - El numero crece de a uno en cada telefono, independiente del sistema web
 *   (que numera sus remitos T-00012). Se asigna al crear la carga y no se
 *   reutiliza aunque la carga se borre.
 */

/** Cantidad minima de digitos del numero, igual que los remitos T- del sistema web. */
const DIGITOS = 5;

const RELLENO = 'X';

/** Palabras del nombre en mayusculas, sin tildes y solo con letras A-Z. */
function palabras(nombre: string) {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
}

/** Las 3 letras de los remitos a partir del nombre del usuario. */
export function letrasDeNombre(nombre: string) {
  const partes = palabras(nombre);
  if (partes.length === 0) return RELLENO.repeat(3);

  const primera = partes[0];
  const ultima = partes[partes.length - 1];
  // Con apellido: inicial del nombre + apellido; si el apellido es corto se
  // completa con el resto del nombre
  const base = partes.length > 1 ? primera[0] + ultima + primera.slice(1) : primera;
  return (base + RELLENO.repeat(3)).slice(0, 3);
}

export function formatearNumeroRemito(letras: string, numero: number) {
  return `${letras}-${String(numero).padStart(DIGITOS, '0')}`;
}
