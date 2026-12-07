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
  nombreTambor,
  marcarExportada,
  netoTotal,
  obtenerCarga,
  type CargaResumen,
  type Tambor,
} from '@/db/repositorio';
import { CALIDADES, tituloCalidad } from '@/lib/calidades';
import { compartirRemito } from '@/lib/compartir-remito';
import { compartirCarga, tamboresSinCalidad } from '@/lib/csv';
import { formatearFecha, formatearFechaHora } from '@/lib/fechas';
import { formatearKilos, netoDe } from '@/lib/kilos';

const c = Colors.light;

/** Cuantos codigos se nombran en el aviso de calidades faltantes antes de resumir. */
const MAX_CODIGOS_AVISO = 5;

/**
 * Detalle de una carga: datos basicos, tabla de tambores (codigo y calidad,
 * bruto, tara, neto) y, si hay mas de una calidad, el neto de cada una. En la
 * cera la tabla es de pesadas (numero y calidad, peso), sin bruto ni tara.
 */
export default function DetalleCarga() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [carga, setCarga] = useState<CargaResumen | null>(null);
  const [tambores, setTambores] = useState<Tambor[]>([]);
  const [exportando, setExportando] = useState(false);
  const [generandoRemito, setGenerandoRemito] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Promise.all([obtenerCarga(db, id), listarTambores(db, id)]).then(([datos, lista]) => {
        setCarga(datos);
        setTambores(lista);
      });
    }, [db, id])
  );

  function abrirTambor(tamborId: string) {
    router.push({ pathname: '/carga/[id]/tambor/[tamborId]', params: { id, tamborId } });
  }

  async function exportar() {
    if (!carga) return;

    // El sistema web rechaza los tambores sin calidad: se completan antes
    const faltantes = tamboresSinCalidad(carga, tambores);
    if (faltantes.length > 0) {
      const codigos = faltantes.slice(0, MAX_CODIGOS_AVISO).map((tambor) => tambor.codigo);
      const resto = faltantes.length - codigos.length;
      const lista = codigos.join(', ') + (resto > 0 ? ` y ${resto} más` : '');
      Alert.alert(
        'Faltan calidades',
        `Para exportar, todos los tambores tienen que tener calidad. Falta en: ${lista}.`,
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Completar', onPress: () => abrirTambor(faltantes[0].id) },
        ]
      );
      return;
    }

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

  async function remito() {
    if (!carga) return;
    setGenerandoRemito(true);
    try {
      await compartirRemito(carga, tambores);
    } catch (error) {
      Alert.alert(
        'No se pudo generar el remito',
        error instanceof Error ? error.message : String(error)
      );
    } finally {
      setGenerandoRemito(false);
    }
  }

  if (!carga) return null;

  const faltantes = tamboresSinCalidad(carga, tambores);
  const esCera = carga.tipo === 'cera';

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
            {faltantes.length > 0 && (
              <AvisoFaltantes
                cantidad={faltantes.length}
                onCompletar={() => abrirTambor(faltantes[0].id)}
              />
            )}
            <View style={[styles.fila, styles.filaEncabezado]}>
              {esCera ? (
                <>
                  <Text style={[styles.colCodigo, styles.encabezado]}>Pesada y calidad</Text>
                  <Text style={[styles.colKilos, styles.encabezado]}>Peso</Text>
                </>
              ) : (
                <>
                  <Text style={[styles.colCodigo, styles.encabezado]}>Código y calidad</Text>
                  <Text style={[styles.colKilos, styles.encabezado]}>Bruto</Text>
                  <Text style={[styles.colKilos, styles.encabezado]}>Tara</Text>
                  <Text style={[styles.colKilos, styles.encabezado]}>Neto</Text>
                </>
              )}
            </View>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.vacio}>
            {esCera
              ? 'Todavía no hay pesadas. Tocá “Cargar pesadas” para cargar la primera.'
              : 'Todavía no hay tambores. Tocá “Escanear” para cargar el primero.'}
          </Text>
        }
        ListFooterComponent={
          tambores.length > 0 ? (
            <>
              <Totales carga={carga} />
              <SubtotalesCalidad carga={carga} tambores={tambores} />
            </>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <Pressable
            onPress={() => abrirTambor(item.id)}
            accessibilityHint={
              esCera ? 'Editar o eliminar esta pesada' : 'Editar o eliminar este tambor'
            }
            style={({ pressed }) => [
              styles.fila,
              index % 2 === 1 && styles.filaAlterna,
              pressed && styles.filaPresionada,
            ]}>
            <View style={styles.colCodigo}>
              <Text style={styles.codigo} numberOfLines={1} ellipsizeMode="middle">
                {esCera ? nombreTambor('cera', item.codigo) : item.codigo}
              </Text>
              {faltantes.includes(item) ? (
                <Text style={[styles.calidad, styles.calidadFaltante]}>Falta la calidad</Text>
              ) : (
                <Text style={styles.calidad} numberOfLines={1}>
                  {tituloCalidad(item.calidad ?? '')}
                </Text>
              )}
            </View>
            {!esCera && (
              <>
                <Text style={[styles.colKilos, styles.kilos]}>{formatearKilos(item.bruto)}</Text>
                <Text style={[styles.colKilos, styles.kilos]}>{formatearKilos(item.tara)}</Text>
              </>
            )}
            <Text style={[styles.colKilos, styles.kilos, styles.kilosNeto]}>
              {formatearKilos(netoDe(item.bruto, item.tara))}
            </Text>
          </Pressable>
        )}
      />

      <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
        <Boton
          titulo={esCera ? 'Cargar pesadas' : 'Escanear'}
          icono={esCera ? 'agregar' : 'escanear'}
          onPress={() =>
            router.push({ pathname: '/carga/[id]/escanear', params: { id: carga.id } })
          }
        />
        <View style={styles.pieFila}>
          <View style={styles.pieBoton}>
            <Boton
              titulo="Exportar CSV"
              icono="compartir"
              variante="secundario"
              onPress={exportar}
              deshabilitado={tambores.length === 0}
              cargando={exportando}
            />
          </View>
          <View style={styles.pieBoton}>
            <Boton
              titulo="Remito"
              icono="documento"
              variante="secundario"
              onPress={remito}
              deshabilitado={tambores.length === 0}
              cargando={generandoRemito}
            />
          </View>
        </View>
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
        <Dato
          etiqueta={carga.tipo === 'cera' ? 'Pesadas' : 'Tambores'}
          valor={String(carga.cantidad)}
        />
        <Dato etiqueta="Neto total" valor={`${formatearKilos(netoTotal(carga))} kg`} destacado />
      </View>
      <Text style={styles.analisis}>
        {carga.previo_analisis === 1
          ? 'Previo a análisis de laboratorio'
          : 'Con análisis de laboratorio'}
      </Text>
      <Text style={styles.usuario}>Remito {carga.remito}</Text>
      <Text style={styles.usuario}>Cargado por {carga.usuario}</Text>
      <Text style={styles.usuario}>
        {carga.exportada_en
          ? `Exportada el ${formatearFechaHora(carga.exportada_en)}`
          : 'Sin exportar, o con cambios desde la última exportación'}
      </Text>
    </View>
  );
}

function AvisoFaltantes({ cantidad, onCompletar }: { cantidad: number; onCompletar: () => void }) {
  return (
    <Pressable
      onPress={onCompletar}
      accessibilityRole="button"
      accessibilityHint="Abre el primer tambor sin calidad"
      style={({ pressed }) => [styles.aviso, pressed && styles.avisoPresionado]}>
      <Text style={styles.avisoTitulo}>
        {cantidad === 1 ? '1 tambor sin calidad' : `${cantidad} tambores sin calidad`}
      </Text>
      <Text style={styles.avisoTexto}>
        Hay que elegirla antes de exportar. Tocá acá para completar el primero.
      </Text>
    </Pressable>
  );
}

const SIN_CALIDAD = 'Sin calidad';

/**
 * Neto por calidad, en el orden de src/lib/calidades.ts. Solo aparece si la
 * carga mezcla calidades; los tambores sin calidad van en su propio renglon.
 */
function SubtotalesCalidad({ carga, tambores }: { carga: CargaResumen; tambores: Tambor[] }) {
  const grupos = new Map<string, { titulo: string; cantidad: number; neto: number }>();
  for (const calidad of CALIDADES[carga.tipo]) {
    grupos.set(calidad.codigo, { titulo: calidad.titulo, cantidad: 0, neto: 0 });
  }
  const sinCalidad = { titulo: SIN_CALIDAD, cantidad: 0, neto: 0 };
  for (const tambor of tambores) {
    const grupo = grupos.get(tambor.calidad ?? '') ?? sinCalidad;
    grupo.cantidad += 1;
    grupo.neto += netoDe(tambor.bruto, tambor.tara);
  }

  const conCalidad = [...grupos.values()].filter((grupo) => grupo.cantidad > 0);
  if (conCalidad.length < 2) return null;
  const filas = sinCalidad.cantidad > 0 ? [...conCalidad, sinCalidad] : conCalidad;

  return (
    <View style={styles.subtotales}>
      <Text style={styles.subtotalesTitulo}>Neto por calidad</Text>
      {filas.map((grupo) => (
        <View key={grupo.titulo} style={styles.subtotal}>
          <View style={styles.subtotalTexto}>
            <Text style={styles.subtotalCalidad}>{grupo.titulo}</Text>
            <Text style={styles.subtotalCantidad}>
              {carga.tipo === 'cera'
                ? grupo.cantidad === 1
                  ? '1 pesada'
                  : `${grupo.cantidad} pesadas`
                : grupo.cantidad === 1
                  ? '1 tambor'
                  : `${grupo.cantidad} tambores`}
            </Text>
          </View>
          <Text style={styles.subtotalNeto}>{formatearKilos(grupo.neto)} kg</Text>
        </View>
      ))}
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
      {carga.tipo !== 'cera' && (
        <>
          <Text style={[styles.colKilos, styles.kilos, styles.totalKilos]}>
            {formatearKilos(carga.bruto_total)}
          </Text>
          <Text style={[styles.colKilos, styles.kilos, styles.totalKilos]}>
            {formatearKilos(carga.tara_total)}
          </Text>
        </>
      )}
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
  analisis: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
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
  calidad: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: c.textMuted,
  },
  calidadFaltante: {
    fontFamily: FontFamily.semibold,
    color: c.danger,
  },
  aviso: {
    gap: 4,
    padding: 14,
    marginBottom: 16,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: c.danger,
    backgroundColor: c.dangerSurface,
  },
  avisoPresionado: {
    opacity: 0.8,
  },
  avisoTitulo: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.danger,
  },
  avisoTexto: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: c.textBody,
  },
  subtotales: {
    gap: 2,
    marginTop: 16,
    padding: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.surfaceCard,
  },
  subtotalesTitulo: {
    marginBottom: 6,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: c.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  subtotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  subtotalTexto: {
    flex: 1,
  },
  subtotalCalidad: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textStrong,
  },
  subtotalCantidad: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: c.textMuted,
  },
  subtotalNeto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.success,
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
  pieFila: {
    flexDirection: 'row',
    gap: 10,
  },
  pieBoton: {
    flex: 1,
  },
});
