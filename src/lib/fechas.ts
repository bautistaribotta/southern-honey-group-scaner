const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Date a AAAA-MM-DD en hora local (asi se guarda en la base). */
export function dateAFecha(fecha: Date) {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

/** AAAA-MM-DD a Date en hora local (a medianoche). */
export function fechaADate(fecha: string) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

/** Fecha de hoy como AAAA-MM-DD. */
export function fechaHoy() {
  return dateAFecha(new Date());
}

/** Fecha y hora ISO a DD/MM/AAAA HH:MM en hora local, para mostrar. */
export function formatearFechaHora(iso: string) {
  const fecha = new Date(iso);
  return `${formatearFecha(dateAFecha(fecha))} ${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
}

/** AAAA-MM-DD a DD/MM/AAAA para mostrar. */
export function formatearFecha(fecha: string) {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}
