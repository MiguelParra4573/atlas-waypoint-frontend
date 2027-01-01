import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import type { Permission } from '../auth/permissions'
import { RequirePermission } from '../auth/RequirePermission'
import { diferida } from '../../shared/ui/diferida'
import './iconosSecciones.css'

// Cada pantalla baja en su propio bloque, y solo cuando su permiso deja mostrarla.
const AuditoriaPage = diferida(() =>
  import('./auditoria/AuditoriaPage').then((m) => m.AuditoriaPage),
)
const CentrosPage = diferida(() => import('./centros/CentrosPage').then((m) => m.CentrosPage))
const ReglasAlertaPage = diferida(() =>
  import('./alertas/ReglasAlertaPage').then((m) => m.ReglasAlertaPage),
)
const ConductoresPage = diferida(() =>
  import('./conductores/ConductoresPage').then((m) => m.ConductoresPage),
)
const DispositivosPage = diferida(() =>
  import('./gps/DispositivosPage').then((m) => m.DispositivosPage),
)
const EntregasPage = diferida(() => import('./entregas/EntregasPage').then((m) => m.EntregasPage))
const FeriadosPage = diferida(() => import('./feriados/FeriadosPage').then((m) => m.FeriadosPage))
const GeocercasPage = diferida(() =>
  import('./geocercas/GeocercasPage').then((m) => m.GeocercasPage),
)
const HorarioPage = diferida(() => import('./horario/HorarioPage').then((m) => m.HorarioPage))
const IndicadoresPage = diferida(() =>
  import('./indicadores/IndicadoresPage').then((m) => m.IndicadoresPage),
)
const PlantillasPage = diferida(() =>
  import('./plantillas/PlantillasPage').then((m) => m.PlantillasPage),
)
const PuntosDeEntregaPage = diferida(() =>
  import('./puntos-de-entrega/PuntosDeEntregaPage').then((m) => m.PuntosDeEntregaPage),
)
const RolesPermisosPage = diferida(() =>
  import('./roles/RolesPermisosPage').then((m) => m.RolesPermisosPage),
)
const UsuariosPage = diferida(() => import('./usuarios/UsuariosPage').then((m) => m.UsuariosPage))
const TiposVehiculoPage = diferida(() =>
  import('./tipos/TiposVehiculoPage').then((m) => m.TiposVehiculoPage),
)
const VehiculosPage = diferida(() =>
  import('./vehiculos/VehiculosPage').then((m) => m.VehiculosPage),
)

export interface SeccionConfiguracion {
  /** Segmento de ruta bajo `/configuracion`; también es la clave del ítem del menú. */
  ruta: string
  etiqueta: string
  /** Clase del icono (`.i-*`) que acompaña a la opción en el menú. */
  icono: string
  /** Permiso que exige el backend para los endpoints de la pantalla. */
  permiso: Permission
  pagina: ReactElement
}

/** Color sobrio de cada grupo (`--tono-*` en `configuracion.css`), aparte de los de estado. */
export type TonoGrupo = 'acceso' | 'flota' | 'zonas' | 'operacion'

export interface GrupoConfiguracion {
  etiqueta: string
  icono: string
  tono: TonoGrupo
  secciones: SeccionConfiguracion[]
}

/**
 * Fuente única de Configuración: el menú lateral (con sus iconos y colores), las rutas y los
 * permisos salen de esta lista.
 * Agregar o tocar una pantalla es editar una sola entrada.
 *
 * Los permisos siguen `SecurityConfig` del backend: `/users`, `/roles` -> GESTIONAR_USUARIOS;
 * `/vehicles`, `/drivers`, `/vehicle-types`, `/gps-devices` -> GESTIONAR_FLOTA; `/geofences`, `/locations` -> GESTIONAR_GEOCERCAS;
 * `/deliveries`, `/distribution-centers`, `/delivery-window-templates` -> GESTIONAR_ENTREGAS
 * (lectura VER_OPERACION); `/audit` -> GESTIONAR_USUARIOS; `/alert-rules`, `/holidays` -> GESTIONAR_ALERTAS;
 * `/kpi-settings` -> GESTIONAR_INDICADORES (lectura VER_OPERACION);
 * `/work-schedules` -> GESTIONAR_ENTREGAS (lectura VER_OPERACION).
 */
export const GRUPOS_CONFIGURACION: GrupoConfiguracion[] = [
  {
    etiqueta: 'Acceso',
    icono: 'i-lock-keyhole',
    tono: 'acceso',
    secciones: [
      {
        ruta: 'usuarios',
        etiqueta: 'Usuarios',
        icono: 'i-users',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <UsuariosPage />,
      },
      {
        ruta: 'roles',
        etiqueta: 'Roles y permisos',
        icono: 'i-shield-check',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <RolesPermisosPage />,
      },
      {
        ruta: 'auditoria',
        etiqueta: 'Auditoría',
        icono: 'i-scroll-text',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <AuditoriaPage />,
      },
    ],
  },
  {
    etiqueta: 'Flota',
    icono: 'i-truck',
    tono: 'flota',
    secciones: [
      {
        ruta: 'vehiculos',
        etiqueta: 'Vehículos',
        icono: 'i-van',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <VehiculosPage />,
      },
      {
        ruta: 'conductores',
        etiqueta: 'Conductores',
        icono: 'i-id-card',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <ConductoresPage />,
      },
      {
        ruta: 'tipos-de-vehiculo',
        etiqueta: 'Tipos de vehículo',
        icono: 'i-shapes',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <TiposVehiculoPage />,
      },
      {
        ruta: 'dispositivos-gps',
        etiqueta: 'Dispositivos GPS',
        icono: 'i-satellite-dish',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <DispositivosPage />,
      },
    ],
  },
  {
    etiqueta: 'Zonas',
    icono: 'i-map-pinned',
    tono: 'zonas',
    secciones: [
      {
        ruta: 'geocercas',
        etiqueta: 'Geocercas',
        icono: 'i-fence',
        permiso: 'GESTIONAR_GEOCERCAS',
        pagina: <GeocercasPage />,
      },
      {
        ruta: 'puntos-de-entrega',
        etiqueta: 'Puntos de entrega',
        icono: 'i-pin',
        permiso: 'GESTIONAR_GEOCERCAS',
        pagina: <PuntosDeEntregaPage />,
      },
      {
        ruta: 'centros-de-distribucion',
        etiqueta: 'Centros de distribución',
        icono: 'i-warehouse',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <CentrosPage />,
      },
    ],
  },
  {
    etiqueta: 'Operación',
    icono: 'i-clipboard-list',
    tono: 'operacion',
    secciones: [
      {
        ruta: 'entregas',
        etiqueta: 'Entregas',
        icono: 'i-package',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <EntregasPage />,
      },
      {
        ruta: 'plantillas-de-ventana',
        etiqueta: 'Plantillas de ventana',
        icono: 'i-calendar-clock',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <PlantillasPage />,
      },
      {
        ruta: 'horario-de-trabajo',
        etiqueta: 'Horario de trabajo',
        icono: 'i-clock',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <HorarioPage />,
      },
      {
        ruta: 'reglas-de-alerta',
        etiqueta: 'Reglas de alerta',
        icono: 'i-bell-ring',
        permiso: 'GESTIONAR_ALERTAS',
        pagina: <ReglasAlertaPage />,
      },
      {
        ruta: 'feriados',
        etiqueta: 'Feriados',
        icono: 'i-calendar-off',
        permiso: 'GESTIONAR_ALERTAS',
        pagina: <FeriadosPage />,
      },
      {
        ruta: 'indicadores',
        etiqueta: 'Indicadores',
        icono: 'i-gauge',
        permiso: 'GESTIONAR_INDICADORES',
        pagina: <IndicadoresPage />,
      },
    ],
  },
]

export const SECCIONES_CONFIGURACION: SeccionConfiguracion[] = GRUPOS_CONFIGURACION.flatMap(
  (g) => g.secciones,
)

/** Los permisos que abren alguna pantalla: con uno basta para ver el enlace "Configuración". */
export const PERMISOS_CONFIGURACION: Permission[] = [
  ...new Set(SECCIONES_CONFIGURACION.map((s) => s.permiso)),
]

/** El menú del usuario: solo los grupos y secciones que su sesión puede abrir. */
export function gruposPermitidos(permisos: readonly Permission[]): GrupoConfiguracion[] {
  return GRUPOS_CONFIGURACION.map((g) => ({
    etiqueta: g.etiqueta,
    icono: g.icono,
    tono: g.tono,
    secciones: g.secciones.filter((s) => permisos.includes(s.permiso)),
  })).filter((g) => g.secciones.length > 0)
}

/** Una ruta hija de `/configuracion` por sección, cada una exigiendo su permiso. */
export const rutasConfiguracion: RouteObject[] = SECCIONES_CONFIGURACION.map((s) => ({
  element: <RequirePermission permission={s.permiso} />,
  children: [{ path: s.ruta, element: s.pagina }],
}))
