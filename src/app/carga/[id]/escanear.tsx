import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/boton';
import { FormTambor, type DatosTambor } from '@/components/form-tambor';
import { Icono, type NombreIcono } from '@/components/icono';
import { Colors, FontFamily, FontSize, Paleta, Radius } from '@/constants/theme';
import {
  agregarTambor,
  codigoYaCargado,
  obtenerCarga,
  siguientePesada,
  type CargaResumen,
  type TipoCarga,
} from '@/db/repositorio';
import { formatearKilos } from '@/lib/kilos';

const c = Colors.light;

// Formatos comunes en etiquetas de tambores (1D) y codigos 2D por si acaso
const TIPOS_CODIGO: BarcodeType[] = [
  'code128',
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code39',
  'code93',
  'itf14',
  'codabar',
  'qr',
  'datamatrix',
  'pdf417',
];

/**
 * Ultimo paso de la carga: precio y pago. Se abre encima de esta pantalla, asi
 * se puede volver a seguir cargando. Sin tambores no hay que cobrar: se sale.
 */
function finalizarCarga(id: string, cantidad: number) {
  if (cantidad === 0) {
    router.back();
    return;
  }
  router.push({ pathname: '/carga/[id]/pago', params: { id, paso: 'final' } });
}

type Aviso = { tipo: 'ok' | 'alerta'; texto: string };

/**
 * Carga de tambores. La miel se escanea: al leer un codigo se pausa la lectura
 * y se abre el panel para cargar bruto y tara; al guardar se vuelve a escanear
 * el siguiente. La cera no tiene codigo de barras: se cargan pesadas seguidas
 * sin camara (ver CargaCera).
 */
export default function Escanear() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [tipo, setTipo] = useState<TipoCarga | null>(null);

  useEffect(() => {
    obtenerCarga(db, id).then((datos) => setTipo(datos?.tipo ?? null));
  }, [db, id]);

  if (tipo === 'cera') return <CargaCera id={id} />;
  if (tipo === 'miel') return <EscanerMiel id={id} />;
  return <View style={styles.pantalla} />;
}

/**
 * Pesadas de cera una atras de otra: calidad y peso, y al guardar el formulario
 * se vacia con el numero de la pesada siguiente.
 */
function CargaCera({ id }: { id: string }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [carga, setCarga] = useState<CargaResumen | null>(null);
  const [numero, setNumero] = useState<string | null>(null);
  const [ultima, setUltima] = useState<string | null>(null);

  const leer = useCallback(
    () => Promise.all([obtenerCarga(db, id), siguientePesada(db, id)]),
    [db, id]
  );

  useEffect(() => {
    leer().then(([datos, siguiente]) => {
      setCarga(datos);
      setNumero(siguiente);
    });
  }, [leer]);

  async function guardar(datos: DatosTambor) {
    await agregarTambor(db, { cargaId: id, ...datos });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setUltima(`Pesada ${datos.codigo} guardada: ${formatearKilos(datos.bruto)} kg.`);
    const [datosCarga, siguiente] = await leer();
    setCarga(datosCarga);
    setNumero(siguiente);
  }

  if (!carga || numero === null) return null;

  return (
    <KeyboardAvoidingView
      style={styles.cera}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.ceraContenido,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.ceraTitulo}>Cargar pesadas de cera</Text>
        <Text style={styles.ceraResumen}>
          {carga.cliente} · {carga.cantidad} {carga.cantidad === 1 ? 'pesada' : 'pesadas'} ·{' '}
          {formatearKilos(carga.bruto_total)} kg
        </Text>
        {ultima && (
          <View style={[styles.aviso, styles.avisoOk]}>
            <Text style={styles.avisoTexto}>{ultima}</Text>
          </View>
        )}
        <FormTambor
          key={numero}
          tipo="cera"
          inicial={{ codigo: numero }}
          tituloBoton="Guardar y cargar otra"
          onGuardar={guardar}>
          <Boton
            titulo="Finalizar carga"
            variante="secundario"
            onPress={() => finalizarCarga(id, carga.cantidad)}
          />
        </FormTambor>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Escaner de codigos de barras de los tambores de miel. */
function EscanerMiel({ id }: { id: string }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [permiso, pedirPermiso] = useCameraPermissions();

  const [carga, setCarga] = useState<CargaResumen | null>(null);
  const [cantidad, setCantidad] = useState(0);
  // null: escaneando. string: panel abierto con ese codigo ('' = carga manual)
  const [codigo, setCodigo] = useState<string | null>(null);
  // Con precio y pago abierto encima, la camara se apaga para que no siga leyendo
  const [enfocada, setEnfocada] = useState(true);
  const [linterna, setLinterna] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  // La camara dispara el evento varias veces por segundo: este candado evita procesar el mismo codigo dos veces
  const procesando = useRef(false);
  const ultimoRepetido = useRef<string | null>(null);
  const temporizadorAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    obtenerCarga(db, id).then((datos) => {
      setCarga(datos);
      setCantidad(datos?.cantidad ?? 0);
    });
  }, [db, id]);

  useEffect(
    () => () => {
      if (temporizadorAviso.current) clearTimeout(temporizadorAviso.current);
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      setEnfocada(true);
      return () => setEnfocada(false);
    }, [])
  );

  function mostrarAviso(nuevo: Aviso) {
    setAviso(nuevo);
    if (temporizadorAviso.current) clearTimeout(temporizadorAviso.current);
    temporizadorAviso.current = setTimeout(() => setAviso(null), 2500);
  }

  async function alEscanear({ data }: { data: string }) {
    const leido = data.trim();
    if (procesando.current || !leido || leido === ultimoRepetido.current) return;
    procesando.current = true;
    try {
      if (await codigoYaCargado(db, id, leido)) {
        // Se ignora ese codigo hasta que se lea otro, para no repetir el aviso en cada cuadro
        ultimoRepetido.current = leido;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        mostrarAviso({ tipo: 'alerta', texto: `El tambor ${leido} ya está en esta carga.` });
        return;
      }
      ultimoRepetido.current = null;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAviso(null);
      setCodigo(leido);
    } finally {
      procesando.current = false;
    }
  }

  async function guardar(datos: DatosTambor) {
    await agregarTambor(db, { cargaId: id, ...datos });
    // La camara sigue apuntando al tambor recien guardado: se ignora hasta leer otro
    ultimoRepetido.current = datos.codigo;
    setCantidad((anterior) => anterior + 1);
    setCodigo(null);
    mostrarAviso({ tipo: 'ok', texto: `Tambor ${datos.codigo} guardado.` });
  }

  if (!permiso) return <View style={styles.pantalla} />;

  if (!permiso.granted) {
    return (
      <View style={[styles.pantalla, styles.permiso, { paddingTop: insets.top + 24 }]}>
        <Icono nombre="escanear" color={c.brand} tamanio={48} />
        <Text style={styles.permisoTitulo}>Falta el permiso de la cámara</Text>
        <Text style={styles.permisoTexto}>
          La cámara se usa solo para leer el código de barras de los tambores.
        </Text>
        <View style={styles.permisoBotones}>
          {permiso.canAskAgain ? (
            <Boton titulo="Permitir cámara" onPress={pedirPermiso} />
          ) : (
            <Boton titulo="Abrir ajustes" onPress={() => Linking.openSettings()} />
          )}
          {cantidad > 0 && <BotonFinalizar onPress={() => finalizarCarga(id, cantidad)} />}
          <Boton
            titulo="Escribir el código a mano"
            variante="secundario"
            onPress={() => setCodigo('')}
          />
          {cantidad === 0 && (
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          )}
        </View>
        {codigo !== null && (
          <PanelTambor
            codigo={codigo}
            tipo={carga?.tipo}
            inferior={insets.bottom}
            onGuardar={guardar}
            onCancelar={() => setCodigo(null)}
          />
        )}
      </View>
    );
  }

  const escaneando = codigo === null;

  return (
    <View style={styles.pantalla}>
      {enfocada && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={linterna}
          barcodeScannerSettings={{ barcodeTypes: TIPOS_CODIGO }}
          onBarcodeScanned={escaneando ? alEscanear : undefined}
        />
      )}

      {/* Barra superior */}
      <View style={[styles.barra, { paddingTop: insets.top + 8 }]}>
        <BotonRedondo
          icono="cerrar"
          etiqueta="Terminar de escanear"
          onPress={() => finalizarCarga(id, cantidad)}
        />
        <View style={styles.barraTexto}>
          <Text style={styles.barraCliente} numberOfLines={1}>
            {carga?.cliente ?? ''}
          </Text>
          <Text style={styles.barraCantidad}>
            {cantidad} {cantidad === 1 ? 'tambor' : 'tambores'}
          </Text>
        </View>
        <BotonRedondo
          icono={linterna ? 'linternaOn' : 'linternaOff'}
          etiqueta={linterna ? 'Apagar linterna' : 'Prender linterna'}
          onPress={() => setLinterna((prendida) => !prendida)}
          activo={linterna}
        />
      </View>

      {escaneando && (
        <>
          <View style={styles.visor} pointerEvents="none">
            <View style={styles.marco} />
            <Text style={styles.ayuda}>Apuntá al código de barras del tambor</Text>
          </View>

          <View style={[styles.inferior, { paddingBottom: insets.bottom + 16 }]}>
            {aviso && (
              <View
                style={[
                  styles.aviso,
                  aviso.tipo === 'alerta' ? styles.avisoAlerta : styles.avisoOk,
                ]}>
                <Text style={styles.avisoTexto}>{aviso.texto}</Text>
              </View>
            )}
            {/* Aparece desde el primer tambor guardado: pasa a precio y pago */}
            {cantidad > 0 && <BotonFinalizar onPress={() => finalizarCarga(id, cantidad)} />}
            <Boton
              titulo="Escribir el código a mano"
              icono="teclado"
              variante="secundario"
              onPress={() => setCodigo('')}
            />
          </View>
        </>
      )}

      {codigo !== null && (
        <PanelTambor
          codigo={codigo}
          tipo={carga?.tipo}
          inferior={insets.bottom}
          onGuardar={guardar}
          onCancelar={() => setCodigo(null)}
        />
      )}
    </View>
  );
}

function BotonFinalizar({ onPress }: { onPress: () => void }) {
  return <Boton titulo="Finalizar carga" icono="check" onPress={onPress} />;
}

type PanelProps = {
  codigo: string;
  /** undefined mientras se lee la carga de la base */
  tipo: TipoCarga | undefined;
  inferior: number;
  onGuardar: (datos: DatosTambor) => Promise<void>;
  onCancelar: () => void;
};

/** Panel inferior con el formulario del tambor recien escaneado. */
function PanelTambor({ codigo, tipo, inferior, onGuardar, onCancelar }: PanelProps) {
  if (!tipo) return null;
  return (
    <View style={styles.velo}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.panel}
          contentContainerStyle={[styles.panelContenido, { paddingBottom: inferior + 16 }]}
          keyboardShouldPersistTaps="handled">
          <View style={styles.agarre} />
          <FormTambor
            key={codigo}
            tipo={tipo}
            inicial={{ codigo: codigo || undefined }}
            tituloBoton="Guardar y seguir escaneando"
            onGuardar={onGuardar}>
            <Boton titulo="Cancelar" variante="secundario" onPress={onCancelar} />
          </FormTambor>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

type BotonRedondoProps = {
  icono: NombreIcono;
  etiqueta: string;
  onPress: () => void;
  activo?: boolean;
};

function BotonRedondo({ icono, etiqueta, onPress, activo }: BotonRedondoProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [
        styles.redondo,
        activo && styles.redondoActivo,
        pressed && styles.redondoPresionado,
      ]}>
      <Icono nombre={icono} color={activo ? c.textOnHoney : c.textOnInverse} tamanio={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: Paleta.pine950,
  },
  barra: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: c.overlay,
  },
  barraTexto: {
    flex: 1,
    alignItems: 'center',
  },
  barraCliente: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.textOnInverse,
  },
  barraCantidad: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: c.textOnInverse,
    opacity: 0.8,
  },
  redondo: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Paleta.blancoTransparente12,
  },
  redondoActivo: {
    backgroundColor: c.brand,
  },
  redondoPresionado: {
    opacity: 0.7,
  },
  visor: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  marco: {
    width: '80%',
    maxWidth: 360,
    aspectRatio: 2,
    borderRadius: Radius.xl,
    borderWidth: 3,
    borderColor: c.brand,
  },
  ayuda: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: c.overlay,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textOnInverse,
  },
  inferior: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 12,
    paddingHorizontal: 16,
  },
  aviso: {
    padding: 14,
    borderRadius: Radius.lg,
  },
  avisoOk: {
    backgroundColor: c.success,
  },
  avisoAlerta: {
    backgroundColor: c.danger,
  },
  avisoTexto: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: c.textOnInverse,
    textAlign: 'center',
  },
  velo: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: c.overlay,
  },
  panel: {
    flexGrow: 0,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    backgroundColor: c.surfaceApp,
  },
  panelContenido: {
    padding: 20,
    gap: 12,
  },
  agarre: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: c.borderDefault,
  },
  permiso: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: c.surfaceApp,
  },
  permisoTitulo: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: c.textStrong,
    textAlign: 'center',
  },
  permisoTexto: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 22,
    color: c.textMuted,
    textAlign: 'center',
  },
  cera: {
    flex: 1,
    backgroundColor: c.surfaceApp,
  },
  ceraContenido: {
    gap: 16,
    padding: 20,
  },
  ceraTitulo: {
    fontFamily: FontFamily.extra,
    fontSize: FontSize.xl,
    color: c.textStrong,
  },
  ceraResumen: {
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    color: c.textMuted,
  },
  permisoBotones: {
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 12,
  },
});
