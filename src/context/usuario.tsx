import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { guardarUsuario, obtenerUsuario } from '@/db/repositorio';

type ContextoUsuario = {
  /** null mientras no se cargo un nombre (se muestra la bienvenida) */
  nombre: string | null;
  cargando: boolean;
  cambiarNombre: (nombre: string) => Promise<void>;
};

const Contexto = createContext<ContextoUsuario | null>(null);

export function UsuarioProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    obtenerUsuario(db).then((guardado) => {
      setNombre(guardado);
      setCargando(false);
    });
  }, [db]);

  async function cambiarNombre(nuevo: string) {
    await guardarUsuario(db, nuevo);
    setNombre(nuevo);
  }

  return <Contexto value={{ nombre, cargando, cambiarNombre }}>{children}</Contexto>;
}

export function useUsuario() {
  const contexto = use(Contexto);
  if (!contexto) throw new Error('useUsuario tiene que usarse dentro de UsuarioProvider');
  return contexto;
}
