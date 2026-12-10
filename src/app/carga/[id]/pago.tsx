import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { CampoSelector } from '@/components/campo-selector';
import { Casilla } from '@/components/casilla';
import { FondoTeclado } from '@/components/fondo-teclado';
import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';
import {
  guardarPrecios,
  listarTambores,
  obtenerCarga,
  obtenerPrecios,
  type CargaResumen,
  type Tambor,
} from '@/db/repositorio';
import type { CodigoCalidad } from '@/lib/calidades';
import { formatearKilos, redondear } from '@/lib/kilos';
import { formatearPesos, parsearPesos, pesosParaCampo } from '@/lib/pesos';
import { gruposPorCalidad, totalCarga, type Precios } from '@/lib/precios';

const c = Colors.light;

/** Topes que acepta el sistema web */
const MAX_PRECIO = 99_999_999.99;
const MAX_ENTREGA = 999_999_999_999.99;

type OpcionPago = 'completo' | 'parcial' | 'nada';

const OPCIONES_PAGO: { valor: OpcionPago; titulo: string }[] = [
  { valor: 'completo', titulo: 'Pago completo' },
  { valor: 'parcial', titulo: 'Pago parcial' },
  { valor: 'nada', titulo: 'No se entregó dinero' },
];

/**
 * Opcion que corresponde a la entrega guardada. null: todavia no se respondio;
 * en la base, una entrega de 0 es que no hubo.
 */
function opcionInicial(entrega: number | null, total: number | null): OpcionPago | null {
  if (entrega === null) return null;
  if (entrega === 0) return 'nada';
  return entrega === total ? 'completo' : 'parcial';
}

type Datos = { carga: CargaResumen; tambores: Tambor[]; precios: Precios };

/**
 * Precio por kilo de cada calidad cargada y dinero entregado al cliente. Es el
 * ultimo paso de una carga (paso "final", al tocar Finalizar carga) y tambien se
 * abre desde el detalle para corregirlo. Para guardar hay que definir las dos
 * cosas: cada precio, o que se carga despues; y si el pago es completo, parcial
 * o no hubo.
 */
export default function PagoCarga() {
  const { id, paso } = useLocalSearchParams<{ id: string; paso?: string }>();
  const esPaso = paso === 'final';
  const db = useSQLiteContext();
  const [datos, setDatos] = useState<Datos | null>(null);

  useEffect(() => {
    Promise.all([obtenerCarga(db, id), listarTambores(db, id), obtenerPrecios(db, id)]).then(
      ([carga, tambores, precios]) => {
        if (carga) setDatos({ carga, tambores, precios });
      }
    );
  }, [db, id]);

  if (!datos) return null;

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.contenido}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        <FormPago
          {...datos}
          esPaso={esPaso}
          onGuardar={async (precios, entrega) => {
            await guardarPrecios(db, id, precios, entrega);
            // Desde el escaner se cierran las dos pantallas y queda el detalle
            if (esPaso) router.dismissTo({ pathname: '/carga/[id]', params: { id } });
            else router.back();
          }}
        />
      </ScrollView>
      <FondoTeclado />
    </>
  );
}

/** El monto de un campo opcional: vacio o 0 es que no se cargo (null). */
function leerMonto(texto: string, maximo: number): { valor: number | null; error: string | null } {
  if (texto.trim() === '') return { valor: null, error: null };
  const valor = parsearPesos(texto);
  if (valor === null) return { valor: null, error: 'Escribí un monto válido, por ejemplo 1500,50.' };
  if (valor > maximo) return { valor: null, error: 'El monto es demasiado grande.' };
  return { valor: valor || null, error: null };
}

function FormPago({
  carga,
  tambores,
  precios: iniciales,
  esPaso,
  onGuardar,
}: Datos & {
  esPaso: boolean;
  onGuardar: (precios: Precios, entrega: number) => Promise<void>;
}) {
  const [textos, setTextos] = useState<Partial<Record<CodigoCalidad, string>>>(() =>
    Object.fromEntries(
      Object.entries(iniciales).map(([calidad, precio]) => [calidad, pesosParaCampo(precio)])
    )
  );
  // Si ya se habia guardado con precios faltantes, sigue marcado
  const [precioDespues, setPrecioDespues] = useState(
    carga.entrega !== null && totalCarga(tambores, iniciales) === null
  );
  const [pago, setPago] = useState(() =>
    opcionInicial(carga.entrega, totalCarga(tambores, iniciales))
  );
  const [textoEntrega, setTextoEntrega] = useState(
    carga.entrega && pago === 'parcial' ? pesosParaCampo(carga.entrega) : ''
  );
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Solo las calidades cargadas: el precio de una que ya no esta se descarta al guardar
  const precios: Precios = {};
  const errores: Partial<Record<CodigoCalidad, string>> = {};
  for (const { codigo } of gruposPorCalidad(carga.tipo, tambores, {})) {
    const { valor, error } = leerMonto(textos[codigo] ?? '', MAX_PRECIO);
    if (valor !== null) precios[codigo] = valor;
    if (error) errores[codigo] = error;
    else if (valor === null && !precioDespues) {
      errores[codigo] = 'Ingresá el precio, o marcá que se carga después.';
    }
  }
  const grupos = gruposPorCalidad(carga.tipo, tambores, precios);
  const total = totalCarga(tambores, precios);

  const parcial = leerMonto(textoEntrega, MAX_ENTREGA);
  // null: falta elegir el pago o el dato del que sale
  const entrega =
    pago === 'completo' ? total : pago === 'parcial' ? parcial.valor : pago === 'nada' ? 0 : null;

  const errorPago =
    pago === null
      ? 'Elegí cómo se pagó.'
      : pago === 'completo' && total === null
        ? 'Para un pago completo cargá todos los precios.'
        : null;
  const entregaExcedida =
    pago === 'parcial' && total !== null && parcial.valor !== null && parcial.valor > total;
  const errorEntrega =
    pago !== 'parcial'
      ? null
      : entregaExcedida
        ? `No puede ser mayor que el total (${formatearPesos(total ?? 0)}).`
        : (parcial.error ?? (parcial.valor === null ? 'Ingresá cuánto se entregó.' : null));

  async function guardar() {
    setIntentado(true);
    if (entrega === null || errorPago || errorEntrega || Object.keys(errores).length > 0) return;
    setGuardando(true);
    try {
      await onGuardar(precios, entrega);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.grupo}>
        <Text style={styles.titulo}>Precio por kilo</Text>
        {grupos.length === 0 ? (
          <Text style={styles.ayuda}>
            Los precios se cargan por calidad: primero elegí la calidad de los tambores.
          </Text>
        ) : (
          grupos.map((grupo) => {
            const kilos = `${formatearKilos(grupo.neto)} kg netos`;
            return (
              <Campo
                key={grupo.codigo}
                etiqueta={grupo.titulo}
                value={textos[grupo.codigo] ?? ''}
                onChangeText={(texto) => setTextos({ ...textos, [grupo.codigo]: texto })}
                placeholder="Sin precio"
                keyboardType="decimal-pad"
                error={intentado ? errores[grupo.codigo] : null}
                ayuda={
                  grupo.importe === null
                    ? kilos
                    : `${kilos} × ${formatearPesos(precios[grupo.codigo] ?? 0)} = ${formatearPesos(grupo.importe)}`
                }
              />
            );
          })
        )}
        {grupos.length > 0 && total === null && (
          <Casilla
            titulo="Cargar el precio después"
            detalle="Se va a pedir al importar la carga en la computadora."
            marcada={precioDespues}
            onCambiar={setPrecioDespues}
          />
        )}
      </View>

      <View style={styles.grupo}>
        <Text style={styles.titulo}>Pago</Text>
        <CampoSelector
          etiqueta="¿Cómo se pagó?"
          opciones={OPCIONES_PAGO}
          valor={pago}
          onCambiar={setPago}
          placeholder="Elegí una opción"
          error={intentado ? errorPago : null}
        />
        {pago === 'parcial' && (
          <Campo
            etiqueta="Dinero entregado"
            value={textoEntrega}
            onChangeText={setTextoEntrega}
            placeholder="0"
            keyboardType="decimal-pad"
            // Pasarse del total se avisa al escribir, sin esperar a guardar
            error={intentado || entregaExcedida ? errorEntrega : null}
          />
        )}
      </View>

      <View style={styles.resumen}>
        <Renglon etiqueta="Total" valor={total === null ? 'Faltan precios' : formatearPesos(total)} />
        <Renglon
          etiqueta="Entrega"
          valor={entrega === null ? '—' : formatearPesos(entrega)}
        />
        {total !== null && entrega !== null && !entregaExcedida && (
          <Renglon etiqueta="Saldo" valor={formatearPesos(redondear(total - entrega))} />
        )}
      </View>

      <View style={styles.acciones}>
        <Boton
          titulo={esPaso ? 'Guardar y terminar' : 'Guardar'}
          icono="check"
          onPress={guardar}
          cargando={guardando}
        />
        {esPaso && (
          <Boton
            titulo={carga.tipo === 'cera' ? 'Seguir cargando pesadas' : 'Seguir cargando tambores'}
            variante="secundario"
            onPress={() => router.back()}
          />
        )}
      </View>
    </View>
  );
}

function Renglon({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.renglon}>
      <Text style={styles.renglonEtiqueta}>{etiqueta}</Text>
      <Text style={styles.renglonValor}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: {
    padding: 20,
  },
  form: {
    gap: 24,
  },
  acciones: {
    gap: 12,
  },
  grupo: {
    gap: 12,
  },
  titulo: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: c.textStrong,
  },
  ayuda: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: c.textMuted,
  },
  resumen: {
    gap: 10,
    padding: 16,
    borderRadius: Radius.lg,
    backgroundColor: c.surfaceSunken,
  },
  renglon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  renglonEtiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: c.textBody,
  },
  renglonValor: {
    flexShrink: 1,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.textStrong,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
