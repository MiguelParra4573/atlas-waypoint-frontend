import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import type { Permission } from '../auth/permissions'
import { RequirePermission } from '../auth/RequirePermission'
import { diferida } from '../../shared/ui/diferida'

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
  /** Permiso que exige el backend para los endpoints de la pantalla. */
  permiso: Permission
  pagina: ReactElement
}

export interface GrupoConfiguracion {
  etiqueta: string
  secciones: SeccionConfiguracion[]
}

/**
 * Fuente única de Configuración: el menú lateral, las rutas y los permisos salen de esta lista.
 * Agregar o tocar una pantalla es editar una sola entrada.
 *
 * Los permisos siguen `SecurityConfig` del backend: `/users`, `/roles` -> GESTIONAR_USUARIOS;
 * `/vehicles`, `/drivers`, `/vehicle-types`, `/gps-devices` -> GESTIONAR_FLOTA; `/geofences`, `/locations` -> GESTIONAR_GEOCERCAS;
 * `/deliveries`, `/distribution-centers`, `/delivery-window-templates` -> GESTIONAR_ENTREGAS
 * (lectura VER_OPERACION); `/audit` -> GESTIONAR_USUARIOS; `/alert-rules`, `/holidays` -> GESTIONAR_ALERTAS.
 */
export const GRUPOS_CONFIGURACION: GrupoConfiguracion[] = [
  {
    etiqueta: 'Acceso',
    secciones: [
      {
        ruta: 'usuarios',
        etiqueta: 'Usuarios',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <UsuariosPage />,
      },
      {
        ruta: 'roles',
        etiqueta: 'Roles y permisos',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <RolesPermisosPage />,
      },
      {
        ruta: 'auditoria',
        etiqueta: 'Auditoría',
        permiso: 'GESTIONAR_USUARIOS',
        pagina: <AuditoriaPage />,
      },
    ],
  },
  {
    etiqueta: 'Flota',
    secciones: [
      {
        ruta: 'vehiculos',
        etiqueta: 'Vehículos',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <VehiculosPage />,
      },
      {
        ruta: 'conductores',
        etiqueta: 'Conductores',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <ConductoresPage />,
      },
      {
        ruta: 'tipos-de-vehiculo',
        etiqueta: 'Tipos de vehículo',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <TiposVehiculoPage />,
      },
      {
        ruta: 'dispositivos-gps',
        etiqueta: 'Dispositivos GPS',
        permiso: 'GESTIONAR_FLOTA',
        pagina: <DispositivosPage />,
      },
    ],
  },
  {
    etiqueta: 'Zonas',
    secciones: [
      {
        ruta: 'geocercas',
        etiqueta: 'Geocercas',
        permiso: 'GESTIONAR_GEOCERCAS',
        pagina: <GeocercasPage />,
      },
      {
        ruta: 'puntos-de-entrega',
        etiqueta: 'Puntos de entrega',
        permiso: 'GESTIONAR_GEOCERCAS',
        pagina: <PuntosDeEntregaPage />,
      },
      {
        ruta: 'centros-de-distribucion',
        etiqueta: 'Centros de distribución',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <CentrosPage />,
      },
    ],
  },
  {
    etiqueta: 'Operación',
    secciones: [
      {
        ruta: 'entregas',
        etiqueta: 'Entregas',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <EntregasPage />,
      },
      {
        ruta: 'plantillas-de-ventana',
        etiqueta: 'Plantillas de ventana',
        permiso: 'GESTIONAR_ENTREGAS',
        pagina: <PlantillasPage />,
      },
      {
        ruta: 'reglas-de-alerta',
        etiqueta: 'Reglas de alerta',
        permiso: 'GESTIONAR_ALERTAS',
        pagina: <ReglasAlertaPage />,
      },
      {
        ruta: 'feriados',
        etiqueta: 'Feriados',
        permiso: 'GESTIONAR_ALERTAS',
        pagina: <FeriadosPage />,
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
    secciones: g.secciones.filter((s) => permisos.includes(s.permiso)),
  })).filter((g) => g.secciones.length > 0)
}

/** Una ruta hija de `/configuracion` por sección, cada una exigiendo su permiso. */
export const rutasConfiguracion: RouteObject[] = SECCIONES_CONFIGURACION.map((s) => ({
  element: <RequirePermission permission={s.permiso} />,
  children: [{ path: s.ruta, element: s.pagina }],
}))
