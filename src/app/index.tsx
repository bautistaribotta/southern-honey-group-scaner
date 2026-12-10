import { Link, Stack, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { FondoTeclado } from '@/components/fondo-teclado';
import { Icono } from '@/components/icono';
import { PildoraExportada } from '@/components/pildora-exportada';
import { PildoraTipo, SelectorFiltroTipo, type FiltroTipo } from '@/components/tipo-carga';
import { Colors, FontFamily, FontSize, Radius, Shadow } from '@/constants/theme';
import { useUsuario } from '@/context/usuario';
import { listarCargas, netoTotal, type CargaResumen } from '@/db/repositorio';
import { formatearFecha } from '@/lib/fechas';
import { formatearKilos } from '@/lib/kilos';

const c = Colors.light;

/** Minusculas y sin tildes, para que "apicola" encuentre "Apícola". */
function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

/** Pantalla principal: listado de todas las cargas, de la mas nueva a la mas vieja. */
export default function Cargas() {
  const db = useSQLiteContext();
  const { nombre } = useUsuario();
  const insets = useSafeAreaInsets();
  const [cargas, setCargas] = useState<CargaResumen[] | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todas');

  // Se recarga cada vez que se vuelve a esta pantalla (despues de escanear, borrar, etc.)
  useFocusEffect(
    useCallback(() => {
      listarCargas(db).then(setCargas);
    }, [db])
  );

  // Los dos filtros se combinan: cliente que contiene lo escrito y tipo elegido
  const textoBuscado = normalizar(busqueda);
  const filtradas = (cargas ?? []).filter(
    (carga) =>
      (filtroTipo === 'todas' || carga.tipo === filtroTipo) &&
      (!textoBuscado || normalizar(carga.cliente).includes(textoBuscado))
  );
  const hayFiltros = textoBuscado !== '' || filtroTipo !== 'todas';
  const hayCargas = (cargas?.length ?? 0) > 0;

  function limpiarFiltros() {
    setBusqueda('');
    setFiltroTipo('todas');
  }

  const botonUsuario = (
    <Link href="/usuario" asChild>
      <Pressable style={styles.usuario} accessibilityLabel={`Usuario: ${nombre}. Cambiar nombre`}>
        <Icono nombre="persona" color={c.textMuted} tamanio={18} />
        <Text style={styles.usuarioTexto} numberOfLines={1}>
          {nombre}
        </Text>
      </Pressable>
    </Link>
  );

  return (
    <View style={styles.pantalla}>
      <Stack.Screen
        options={{
          headerRight: () => botonUsuario,
          // En iOS 26 los botones del header van sobre una burbuja de vidrio: se oculta
          unstable_headerRightItems: () => [
            { type: 'custom', element: botonUsuario, hidesSharedBackground: true },
          ],
        }}
      />

      <FlatList
        data={filtradas}
        keyExtractor={(carga) => carga.id}
        contentContainerStyle={[styles.lista, { paddingBottom: insets.bottom + 100 }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          hayCargas ? (
            <View style={styles.filtros}>
              <View style={styles.buscador}>
                <Icono nombre="buscar" color={c.iconSubtle} tamanio={18} />
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="Buscar cliente"
                  placeholderTextColor={c.textSubtle}
                  selectionColor={c.brandActive}
                  cursorColor={c.brandActive}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  clearButtonMode="while-editing"
                  style={styles.buscadorInput}
                  accessibilityLabel="Filtrar por cliente"
                />
                {busqueda !== '' && (
                  <Pressable
                    onPress={() => setBusqueda('')}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Borrar búsqueda">
                    <Icono nombre="cerrar" color={c.iconSubtle} tamanio={16} />
                  </Pressable>
                )}
              </View>
              <SelectorFiltroTipo valor={filtroTipo} onCambiar={setFiltroTipo} />
              {hayFiltros && (
                <Text style={styles.resultado}>
                  {filtradas.length} de {cargas?.length}{' '}
                  {cargas?.length === 1 ? 'carga' : 'cargas'}
                </Text>
              )}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !cargas ? undefined : hayCargas ? (
            <SinResultados onLimpiar={limpiarFiltros} />
          ) : (
            <SinCargas />
          )
        }
        renderItem={({ item }) => <TarjetaCarga carga={item} />}
      />

      <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
        <Boton titulo="Nueva carga" icono="agregar" onPress={() => router.push('/nueva-carga')} />
      </View>

      <FondoTeclado />
    </View>
  );
}

function TarjetaCarga({ carga }: { carga: CargaResumen }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/carga/[id]', params: { id: carga.id } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.tarjeta, pressed && styles.tarjetaPresionada]}>
      <View style={styles.tarjetaCuerpo}>
        <View style={styles.tarjetaFila}>
          <Text style={styles.cliente} numberOfLines={1}>
            {carga.cliente}
          </Text>
          <PildoraTipo tipo={carga.tipo} />
          {carga.exportada_en && <PildoraExportada />}
        </View>
        <Text style={styles.detalle}>
          {formatearFecha(carga.fecha)} · {carga.cantidad}{' '}
          {carga.tipo === 'cera'
            ? carga.cantidad === 1
              ? 'pesada'
              : 'pesadas'
            : carga.cantidad === 1
              ? 'tambor'
              : 'tambores'}
        </Text>
        <Text style={styles.neto}>{formatearKilos(netoTotal(carga))} kg neto</Text>
      </View>
      <Icono nombre="flecha" color={c.iconSubtle} tamanio={18} />
    </Pressable>
  );
}

function SinResultados({ onLimpiar }: { onLimpiar: () => void }) {
  return (
    <View style={styles.vacio}>
      <Icono nombre="buscar" color={c.iconSubtle} tamanio={40} />
      <Text style={styles.vacioTitulo}>Ninguna carga coincide</Text>
      <Text style={styles.vacioTexto}>Probá con otro cliente o cambiá el tipo.</Text>
      <Pressable onPress={onLimpiar} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.limpiar}>Limpiar filtros</Text>
      </Pressable>
    </View>
  );
}

function SinCargas() {
  return (
    <View style={styles.vacio}>
      <Icono nombre="cargas" color={c.iconSubtle} tamanio={44} />
      <Text style={styles.vacioTitulo}>Todavía no hay cargas</Text>
      <Text style={styles.vacioTexto}>
        Tocá “Nueva carga”, completá el cliente y empezá a escanear los tambores.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
  },
  lista: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  filtros: {
    gap: 10,
    marginBottom: 4,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: c.borderDefault,
    backgroundColor: c.surfaceCard,
  },
  buscadorInput: {
    flex: 1,
    paddingVertical: 10,
    fontFamily: FontFamily.medium,
    // Piso de 16px en campos de texto (regla del repo)
    fontSize: FontSize.base,
    color: c.textStrong,
  },
  resultado: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
  limpiar: {
    marginTop: 4,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.brandSecondary,
    textDecorationLine: 'underline',
  },
  usuario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 160,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: c.surfaceSunken,
  },
  usuarioTexto: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textBody,
    flexShrink: 1,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.surfaceCard,
    ...Shadow.xs,
  },
  tarjetaPresionada: {
    backgroundColor: c.surfaceHover,
  },
  tarjetaCuerpo: {
    flex: 1,
    gap: 4,
  },
  tarjetaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cliente: {
    flexShrink: 1,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: c.textStrong,
  },
  detalle: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
  neto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.brandSecondary,
    fontVariant: ['tabular-nums'],
  },
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 64,
  },
  vacioTitulo: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: c.textStrong,
  },
  vacioTexto: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 22,
    color: c.textMuted,
    textAlign: 'center',
  },
  pie: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: c.surfaceApp,
    borderTopWidth: 1,
    borderTopColor: c.borderSubtle,
  },
});
