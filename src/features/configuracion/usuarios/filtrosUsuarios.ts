import type { Filtro } from '../../../shared/ui/filtros'
import { coincideTexto, filtroDeActivos, pasaActivo } from '../../../shared/ui/filtrosComunes'
import type { Rol, Usuario } from '../acceso/accesoApi'
import { temporalVencida } from './temporal'

export type ParametroDeUsuarios = 'q' | 'estado' | 'rol' | 'acceso'

export function filtrosDeUsuarios(roles: readonly Rol[]): Filtro<ParametroDeUsuarios>[] {
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar nombre o correo' },
    filtroDeActivos('estado', { porDefecto: 'todos' }),
    {
      tipo: 'opciones',
      param: 'rol',
      etiqueta: 'Rol',
      opciones: roles.map((r) => ({ valor: r.code, etiqueta: r.name })),
    },
    {
      tipo: 'opciones',
      param: 'acceso',
      etiqueta: 'Acceso',
      opciones: [
        { valor: 'nunca', etiqueta: 'Nunca entró' },
        { valor: 'temporal', etiqueta: 'Con contraseña temporal' },
        { valor: 'vencida', etiqueta: 'Contraseña temporal vencida' },
      ],
    },
  ]
}

function pasaAcceso(u: Usuario, acceso: string): boolean {
  if (acceso === 'nunca') return u.lastLoginAt === null
  if (acceso === 'vencida') return temporalVencida(u)
  return u.mustChangePassword
}

export function filtrarUsuarios(
  usuarios: readonly Usuario[],
  { q, estado, rol, acceso }: Record<ParametroDeUsuarios, string | null>,
): Usuario[] {
  return usuarios.filter(
    (u) =>
      pasaActivo(u.active, estado, 'todos') &&
      (!rol || u.role === rol) &&
      (!acceso || pasaAcceso(u, acceso)) &&
      coincideTexto(q, u.fullName, u.email),
  )
}
