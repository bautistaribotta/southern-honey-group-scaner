/** Convierte un color oklch ('L% C H' o 'L% C H / alfa') a rgba para React Native. */
export function oklch(valor: string): string;

/** Convierte un color oklch a hex para la configuracion nativa. Ignora la opacidad. */
export function oklchAHex(valor: string): string;
