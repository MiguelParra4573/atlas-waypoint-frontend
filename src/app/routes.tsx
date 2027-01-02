import { Navigate, type RouteObject } from 'react-router'
import { CambiarClavePage } from '../features/auth/CambiarClavePage'
import { CrearClavePage } from '../features/auth/CrearClavePage'
import { LoginPage } from '../features/auth/LoginPage'
import { OlvideClavePage } from '../features/auth/OlvideClavePage'
import { RequireAuth } from '../features/auth/RequireAuth'
import { RequirePermission } from '../features/auth/RequirePermission'
import { ConfiguracionInicio } from '../features/configuracion/ConfiguracionInicio'
import { rutasConfiguracion } from '../features/configuracion/secciones'
import { diferida } from '../shared/ui/diferida'
import { Rastro } from '../shared/ui/Rastro'
import { AppLayout } from './AppLayout'
import { NoEncontrada } from './NoEncontrada'

const FlotaPage = diferida(() => import('../features/flota/FlotaPage').then((m) => m.FlotaPage))
const VehiculoPage = diferida(() =>
  import('../features/vehiculo/VehiculoPage').then((m) => m.VehiculoPage),
)
const AlertasPage = diferida(() =>
  import('../features/alertas/AlertasPage').then((m) => m.AlertasPage),
)
const JornadasPage = diferida(() =>
  import('../features/jornadas/JornadasPage').then((m) => m.JornadasPage),
)
const PlanificarPage = diferida(() =>
  import('../features/jornadas/planificar/PlanificarPage').then((m) => m.PlanificarPage),
)
const JornadaPage = diferida(() =>
  import('../features/jornadas/detalle/JornadaPage').then((m) => m.JornadaPage),
)
const HojaPage = diferida(() =>
  import('../features/jornadas/hoja/HojaPage').then((m) => m.HojaPage),
)
const HojasDelDiaPage = diferida(() =>
  import('../features/jornadas/hoja/HojasDelDiaPage').then((m) => m.HojasDelDiaPage),
)
const ConfigLayout = diferida(() =>
  import('../features/configuracion/ConfigLayout').then((m) => m.ConfigLayout),
)

const pantallas: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/cambiar-clave', element: <CambiarClavePage /> },
  { path: '/recuperar-contrasena', element: <OlvideClavePage /> },
  { path: '/crear-contrasena', element: <CrearClavePage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        path: 'configuracion',
        element: <ConfigLayout />,
        children: [
          { index: true, element: <ConfiguracionInicio /> },
          ...rutasConfiguracion,
          { path: '*', element: <NoEncontrada /> },
        ],
      },
      {
        // Fuera del marco: lo que se ve es lo que sale por la impresora.
        element: <RequirePermission permission="VER_OPERACION" />,
        children: [
          { path: 'jornadas/hojas', element: <HojasDelDiaPage /> },
          { path: 'jornadas/:id/hoja', element: <HojaPage /> },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/flota" replace /> },
          {
            element: <RequirePermission permission="VER_OPERACION" />,
            children: [
              { path: 'flota', element: <FlotaPage /> },
              { path: 'vehiculos/:id', element: <VehiculoPage /> },
              { path: 'alertas', element: <AlertasPage /> },
              { path: 'jornadas', element: <JornadasPage /> },
              { path: 'jornadas/:id', element: <JornadaPage /> },
            ],
          },
          {
            element: <RequirePermission permission="GESTIONAR_ENTREGAS" />,
            children: [{ path: 'jornadas/planificar', element: <PlanificarPage /> }],
          },
          { path: '*', element: <NoEncontrada /> },
        ],
      },
    ],
  },
]

/** Todo pasa por `Rastro`, que anota desde dónde se llega a cada pantalla. */
export const routes: RouteObject[] = [{ element: <Rastro />, children: pantallas }]
