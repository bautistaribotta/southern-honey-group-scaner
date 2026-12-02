import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { Icono } from '@/components/icono';
import { PildoraExportada } from '@/components/pildora-exportada';
import { PildoraTipo } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius, Shadow } from '@/constants/theme';
import {
  listarTambores,
  marcarExportada,
  netoTotal,
  obtenerCarga,
  type CargaResumen,
  type Tambor,
} from '@/db/repositorio';
import { compartirCarga } from '@/lib/csv';
import { formatearFecha, formatearFechaHora } from '@/lib/fechas';
import { formatearKilos, netoDe } from '@/lib/kilos';

const c = Colors.light;

/** Detalle de una carga: datos basicos y tabla de tambores (codigo, bruto, tara, neto). */
export default function DetalleCarga() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [carga, setCarga] = useState<CargaResumen | null>(null);
  const [tambores, setTambores] = useState<Tambor[]>([]);
  const [exportando, setExportando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Promise.all([obtenerCarga(db, id), listarTambores(db, id)]).then(([datos, lista]) => {
        setCarga(datos);
        setTambores(lista);
      });
    }, [db, id])
  );

  async function exportar() {
    if (!carga) return;
    setExportando(true);
    try {
      await compartirCarga(carga, tambores);
      await marcarExportada(db, carga.id);
      setCarga(await obtenerCarga(db, carga.id));
    } catch (error) {
      Alert.alert('No se pudo exportar', error instanceof Error ? error.message : String(error));
    } finally {
      setExportando(false);
    }
  }

  if (!carga) return null;

  const botonEditar = (
    <Pressable
      onPress={() => router.push({ pathname: '/carga/[id]/editar', params: { id: carga.id } })}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Editar carga">
      <Icono nombre="editar" color={c.brandSecondary} tamanio={22} />
    </Pressable>
  );

  return (
    <View style={styles.pantalla}>
      <Stack.Screen
        options={{
          title: carga.cliente,
          headerRight: () => botonEditar,
          // En iOS 26 los botones del header van sobre una burbuja de vidrio: se oculta
          unstable_headerRightItems: () => [
            { type: 'custom', element: botonEditar, hidesSharedBackground: true },
          ],
        }}
      />

      <FlatList
        data={tambores}
        keyExtractor={(tambor) => tambor.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.contenido, { paddingBottom: insets.bottom + 160 }]}
        ListHeaderComponent={
          <>
            <Resumen carga={carga} />
            <View style={[styles.fila, styles.filaEncabezado]}>
              <Text style={[styles.colCodigo, styles.encabezado]}>Código</Text>
              <Text style={[styles.colKilos, styles.encabezado]}>Bruto</Text>
              <Text style={[styles.colKilos, styles.encabezado]}>Tara</Text>
              <Text style={[styles.colKilos, styles.encabezado]}>Neto</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.vacio}>
            Todavía no hay tambores. Tocá “Escanear” para cargar el primero.
          </Text>
        }
        ListFooterComponent={tambores.length > 0 ? <Totales carga={carga} /> : undefined}
        renderItem={({ item, index }) => (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/carga/[id]/tambor/[tamborId]',
                params: { id: carga.id, tamborId: item.id },
              })
            }
            accessibilityHint="Editar o eliminar este tambor"
            style={({ pressed }) => [
              styles.fila,
              index % 2 === 1 && styles.filaAlterna,
              pressed && styles.filaPresionada,
            ]}>
            <Text
              style={[styles.colCodigo, styles.codigo]}
              numberOfLines={1}
              ellipsizeMode="middle">
              {item.codigo}
            </Text>
            <Text style={[styles.colKilos, styles.kilos]}>{formatearKilos(item.bruto)}</Text>
            <Text style={[styles.colKilos, styles.kilos]}>{formatearKilos(item.tara)}</Text>
            <Text style={[styles.colKilos, styles.kilos, styles.kilosNeto]}>
              {formatearKilos(netoDe(item.bruto, item.tara))}
            </Text>
          </Pressable>
        )}
      />

      <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
        <Boton
          titulo="Escanear"
          icono="escanear"
          onPress={() =>
            router.push({ pathname: '/carga/[id]/escanear', params: { id: carga.id } })
          }
        />
        <Boton
          titulo="Exportar CSV"
          icono="compartir"
          variante="secundario"
          onPress={exportar}
          deshabilitado={tambores.length === 0}
          cargando={exportando}
        />
      </View>
    </View>
  );
}

function Resumen({ carga }: { carga: CargaResumen }) {
  return (
    <View style={styles.resumen}>
      <View style={styles.resumenFila}>
        <Text style={styles.resumenFecha}>{formatearFecha(carga.fecha)}</Text>
        <View style={styles.pildoras}>
          {carga.exportada_en && <PildoraExportada />}
          <PildoraTipo tipo={carga.tipo} />
        </View>
      </View>
      <View style={styles.datos}>
        <Dato etiqueta="Tambores" valor={String(carga.cantidad)} />
        <Dato etiqueta="Neto total" valor={`${formatearKilos(netoTotal(carga))} kg`} destacado />
      </View>
      <Text style={styles.usuario}>Cargado por {carga.usuario}</Text>
      <Text style={styles.usuario}>
        {carga.exportada_en
          ? `Exportada el ${formatearFechaHora(carga.exportada_en)}`
          : 'Sin exportar, o con cambios desde la última exportación'}
      </Text>
    </View>
  );
}

function Dato({
  etiqueta,
  valor,
  destacado,
}: {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
}) {
  return (
    <View style={styles.dato}>
      <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
      <Text style={[styles.datoValor, destacado && styles.datoDestacado]}>{valor}</Text>
    </View>
  );
}

function Totales({ carga }: { carga: CargaResumen }) {
  return (
    <View style={[styles.fila, styles.filaTotales]}>
      <Text style={[styles.colCodigo, styles.totalEtiqueta]}>Total</Text>
      <Text style={[styles.colKilos, styles.kilos, styles.totalKilos]}>
        {formatearKilos(carga.bruto_total)}
      </Text>
      <Text style={[styles.colKilos, styles.kilos, styles.totalKilos]}>
        {formatearKilos(carga.tara_total)}
      </Text>
      <Text style={[styles.colKilos, styles.kilos, styles.totalKilos, styles.kilosNeto]}>
        {formatearKilos(netoTotal(carga))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
  },
  contenido: {
    padding: 16,
  },
  resumen: {
    gap: 14,
    padding: 16,
    marginBottom: 16,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.surfaceCard,
    ...Shadow.xs,
  },
  resumenFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pildoras: {
    flexDirection: 'row',
    gap: 6,
  },
  resumenFecha: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.base,
    color: c.textBody,
  },
  datos: {
    flexDirection: 'row',
    gap: 12,
  },
  dato: {
    flex: 1,
    gap: 2,
    padding: 12,
    borderRadius: Radius.lg,
    backgroundColor: c.surfaceSunken,
  },
  datoEtiqueta: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    color: c.textMuted,
  },
  datoValor: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize.xl,
    color: c.textStrong,
    fontVariant: ['tabular-nums'],
  },
  datoDestacado: {
    color: c.brandSecondary,
  },
  usuario: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    backgroundColor: c.surfaceCard,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: c.borderSubtle,
  },
  filaEncabezado: {
    minHeight: 40,
    backgroundColor: c.surfaceSunken,
    borderTopWidth: 1,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
  },
  filaAlterna: {
    backgroundColor: c.surfaceApp,
  },
  filaPresionada: {
    backgroundColor: c.backgroundSelected,
  },
  filaTotales: {
    backgroundColor: c.surfaceSunken,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
  },
  colCodigo: {
    flex: 2,
  },
  colKilos: {
    flex: 1,
    textAlign: 'right',
  },
  encabezado: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: c.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  codigo: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textStrong,
    fontVariant: ['tabular-nums'],
  },
  kilos: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.textBody,
    fontVariant: ['tabular-nums'],
  },
  kilosNeto: {
    fontFamily: FontFamily.bold,
    color: c.success,
  },
  totalEtiqueta: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: c.textStrong,
  },
  totalKilos: {
    fontFamily: FontFamily.bold,
    color: c.textStrong,
  },
  vacio: {
    padding: 24,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 22,
    color: c.textMuted,
    textAlign: 'center',
    backgroundColor: c.surfaceCard,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: c.borderSubtle,
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: c.surfaceApp,
    borderTopWidth: 1,
    borderTopColor: c.borderSubtle,
  },
});
