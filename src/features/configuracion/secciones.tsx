import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import type { Permission } from '../auth/permissions'
import { RequirePermission } from '../auth/RequirePermission'
import { AuditoriaPage } from './auditoria/AuditoriaPage'
import { CentrosPage } from './centros/CentrosPage'
import { ReglasAlertaPage } from './alertas/ReglasAlertaPage'
import { ConductoresPage } from './conductores/ConductoresPage'
import { DispositivosPage } from './gps/DispositivosPage'
import { EntregasPage } from './entregas/EntregasPage'
import { GeocercasPage } from './geocercas/GeocercasPage'
import { PlantillasPage } from './plantillas/PlantillasPage'
import { PuntosDeEntregaPage } from './puntos-de-entrega/PuntosDeEntregaPage'
import { RolesPermisosPage } from './roles/RolesPermisosPage'
import { UsuariosPage } from './usuarios/UsuariosPage'
import { TiposVehiculoPage } from './tipos/TiposVehiculoPage'
import { VehiculosPage } from './vehiculos/VehiculosPage'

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
 * (lectura VER_OPERACION); `/audit` -> GESTIONAR_USUARIOS; `/alert-rules` -> GESTIONAR_ALERTAS.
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
