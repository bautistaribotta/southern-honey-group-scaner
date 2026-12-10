import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Segmentado } from '@/components/tipo-carga';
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
import {
  estadoPago,
  gruposPorCalidad,
  TITULO_ESTADO_PAGO,
  totalCarga,
  type Precios,
} from '@/lib/precios';

const c = Colors.light;

/** Topes que acepta el sistema web */
const MAX_PRECIO = 99_999_999.99;
const MAX_ENTREGA = 999_999_999_999.99;

type Datos = { carga: CargaResumen; tambores: Tambor[]; precios: Precios };

/** Precio por kilo de cada calidad cargada y dinero entregado al cliente. Todo opcional. */
export default function PagoCarga() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
    <ScrollView
      contentContainerStyle={styles.contenido}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled">
      <FormPago
        {...datos}
        onGuardar={async (precios, entrega) => {
          await guardarPrecios(db, id, precios, entrega);
          router.back();
        }}
      />
    </ScrollView>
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
  onGuardar,
}: Datos & { onGuardar: (precios: Precios, entrega: number | null) => Promise<void> }) {
  const [textos, setTextos] = useState<Partial<Record<CodigoCalidad, string>>>(() =>
    Object.fromEntries(
      Object.entries(iniciales).map(([calidad, precio]) => [calidad, pesosParaCampo(precio)])
    )
  );
  const [huboEntrega, setHuboEntrega] = useState(carga.entrega !== null);
  const [textoEntrega, setTextoEntrega] = useState(
    carga.entrega !== null ? pesosParaCampo(carga.entrega) : ''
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
  }
  const grupos = gruposPorCalidad(carga.tipo, tambores, precios);
  const total = totalCarga(tambores, precios);

  const entregaLeida = leerMonto(textoEntrega, MAX_ENTREGA);
  const entrega = huboEntrega ? entregaLeida.valor : null;
  const errorEntrega = !huboEntrega
    ? null
    : (entregaLeida.error ??
      (entrega === null
        ? 'Ingresá cuánto se entregó.'
        : total !== null && entrega > total
          ? 'La entrega no puede ser mayor que el total.'
          : null));

  async function guardar() {
    setIntentado(true);
    if (errorEntrega || Object.keys(errores).length > 0) return;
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
      </View>

      <View style={styles.grupo}>
        <Text style={styles.titulo}>¿Se entregó dinero?</Text>
        <Segmentado
          opciones={[
            { valor: 'no', titulo: 'No' },
            { valor: 'si', titulo: 'Sí' },
          ]}
          valor={huboEntrega ? 'si' : 'no'}
          onCambiar={(valor) => setHuboEntrega(valor === 'si')}
        />
        {huboEntrega && (
          <>
            <Campo
              etiqueta="Dinero entregado"
              value={textoEntrega}
              onChangeText={setTextoEntrega}
              placeholder="0"
              keyboardType="decimal-pad"
              error={intentado ? errorEntrega : null}
              ayuda={entrega === null ? undefined : formatearPesos(entrega)}
            />
            {total !== null && (
              <Boton
                titulo="Se pagó todo"
                variante="secundario"
                onPress={() => setTextoEntrega(pesosParaCampo(total))}
              />
            )}
          </>
        )}
      </View>

      <View style={styles.resumen}>
        <Renglon etiqueta="Total" valor={total === null ? 'Faltan precios' : formatearPesos(total)} />
        <Renglon etiqueta="Entrega" valor={formatearPesos(entrega ?? 0)} />
        {total !== null && (
          <>
            <Renglon
              etiqueta="Saldo"
              valor={formatearPesos(Math.max(redondear(total - (entrega ?? 0)), 0))}
            />
            <Renglon etiqueta="Estado" valor={TITULO_ESTADO_PAGO[estadoPago(total, entrega)]} />
          </>
        )}
      </View>

      <Boton titulo="Guardar" icono="check" onPress={guardar} cargando={guardando} />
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
