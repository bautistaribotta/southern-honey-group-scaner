/**
 * Primera letra del texto y la que sigue a cada espacio, en mayuscula. Se
 * aplica en cada tecla (onChangeText) de los campos de nombre y de cliente, asi
 * el usuario ve el formato mientras escribe. El autoCapitalize del teclado no
 * alcanza: el usuario puede saltearlo y no aplica con teclado fisico ni en web.
 * El resto de cada palabra se deja como se escribio (McDonald, DeLuca).
 */
export function mayusculaPorPalabra(texto: string) {
  return texto.replace(
    /(^|\s)(\S)/g,
    (_, espacio: string, letra: string) => espacio + letra.toUpperCase()
  );
}
