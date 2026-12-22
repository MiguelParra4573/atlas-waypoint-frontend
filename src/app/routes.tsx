import { Navigate, type RouteObject } from 'react-router'
import { AlertasPage } from '../features/alertas/AlertasPage'
import { CambiarClavePage } from '../features/auth/CambiarClavePage'
import { LoginPage } from '../features/auth/LoginPage'
import { RequireAuth } from '../features/auth/RequireAuth'
import { RequirePermission } from '../features/auth/RequirePermission'
import { ConfigLayout, ConfiguracionInicio } from '../features/configuracion/ConfigLayout'
import { rutasConfiguracion } from '../features/configuracion/secciones'
import { FlotaPage } from '../features/flota/FlotaPage'
import { VehiculoPage } from '../features/vehiculo/VehiculoPage'
import { AppLayout } from './AppLayout'
import { NoEncontrada } from './NoEncontrada'

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/cambiar-clave', element: <CambiarClavePage /> },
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
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/flota" replace /> },
          {
            element: <RequirePermission permission="VER_OPERACION" />,
            children: [
              { path: 'flota', element: <FlotaPage /> },
              { path: 'vehiculos/:id', element: <VehiculoPage /> },
              { path: 'alertas', element: <AlertasPage /> },
            ],
          },
          { path: '*', element: <NoEncontrada /> },
        ],
      },
    ],
  },
]
