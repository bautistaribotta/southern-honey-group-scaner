import type { TipoCarga } from '@/db/repositorio';

/*
 * Calidades de los tambores. Es el unico lugar donde se definen: los codigos
 * viajan tal cual en el CSV (columna calidad) y el sistema web los usa para
 * saber a que articulo sumar los kilos, asi que no se pueden cambiar sin
 * cambiar tambien la importacion del sistema web.
 */
export type CalidadMiel = 'menor_34mm' | 'menor_50mm' | 'mayor_50mm';
export type CalidadCera = 'operculo' | 'recupero' | 'borra_operculo';
export type CodigoCalidad = CalidadMiel | CalidadCera;

export type Calidad = { codigo: CodigoCalidad; titulo: string };

export const CALIDADES: Record<TipoCarga, Calidad[]> = {
  miel: [
    { codigo: 'menor_34mm', titulo: 'Miel menor a 34 mm' },
    { codigo: 'menor_50mm', titulo: 'Miel menor a 50 mm' },
    { codigo: 'mayor_50mm', titulo: 'Miel mayor a 50 mm' },
  ],
  cera: [
    { codigo: 'operculo', titulo: 'Cera Opérculo' },
    { codigo: 'recupero', titulo: 'Cera Recupero' },
    { codigo: 'borra_operculo', titulo: 'Borra de opérculo' },
  ],
};

/** Si el codigo es una calidad valida para el tipo de la carga. */
export function calidadDelTipo(tipo: TipoCarga, codigo: string | null): codigo is CodigoCalidad {
  return CALIDADES[tipo].some((calidad) => calidad.codigo === codigo);
}

/** Texto para mostrar de una calidad; el codigo crudo si no se conoce. */
export function tituloCalidad(codigo: string): string {
  for (const lista of Object.values(CALIDADES)) {
    const calidad = lista.find((opcion) => opcion.codigo === codigo);
    if (calidad) return calidad.titulo;
  }
  return codigo;
}
