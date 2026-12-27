import { fechaHora } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import type { Columna } from '../../../shared/ui/DataTable'
import { MenuAcciones, type Accion } from '../../../shared/ui/MenuAcciones'
import type { Usuario } from '../acceso/accesoApi'

export type AccionDeFila = 'editar' | 'restablecer' | 'sesiones' | 'desactivar' | 'reactivar'

interface Contexto {
  nombreDe: (code: string) => string
  yoId: string | undefined
  onAccion: (accion: AccionDeFila, usuario: Usuario) => void
}

function temporalVencida(u: Usuario): boolean {
  return (
    u.active &&
    u.mustChangePassword &&
    u.temporaryPasswordExpiresAt !== null &&
    Date.parse(u.temporaryPasswordExpiresAt) <= Date.now()
  )
}

/** Lo que va tras «Más»: depende de si la fila es la propia y de si el usuario está activo. */
function accionesSecundarias(u: Usuario, { yoId, onAccion }: Contexto): Accion[] {
  const accion = (
    cual: AccionDeFila,
    texto: string,
    icono: Accion['icono'],
    peligro = false,
  ): Accion => ({ texto, icono, peligro, onElegir: () => onAccion(cual, u) })
  const sesiones = accion('sesiones', 'Sesiones', 'sesiones')

  if (!u.active) return [sesiones, accion('reactivar', 'Reactivar', 'reintentar')]
  // La contraseña propia se cambia en «Cambiar contraseña», y nadie se desactiva a sí mismo.
  if (u.id === yoId) return [sesiones]
  return [
    accion('restablecer', 'Restablecer contraseña', 'contrasena'),
    sesiones,
    accion('desactivar', 'Desactivar', 'darDeBaja', true),
  ]
}

export function columnasUsuarios(contexto: Contexto): Columna<Usuario>[] {
  const { nombreDe, onAccion } = contexto
  return [
    {
      id: 'usuario',
      encabezado: 'Usuario',
      celda: (u) => (
        <span className="usr__quien">
          {u.fullName}
          <span className="acc__sub">{u.email}</span>
        </span>
      ),
    },
    { id: 'cargo', encabezado: 'Cargo', celda: (u) => u.jobTitle ?? '—' },
    { id: 'telefono', encabezado: 'Teléfono', sinCorte: true, celda: (u) => u.phone ?? '—' },
    { id: 'rol', encabezado: 'Rol', celda: (u) => nombreDe(u.role) },
    {
      id: 'acceso',
      encabezado: 'Último acceso',
      celda: (u) =>
        u.lastLoginAt ? fechaHora(u.lastLoginAt) : <span className="muted">Nunca entró</span>,
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (u) => (
        <span className="usr__estado">
          <span className={`a-badge ${u.active ? 'is-ok' : 'is-ne'}`}>
            {u.active ? 'Activo' : 'Inactivo'}
          </span>
          {temporalVencida(u) && (
            <span className="a-badge usr__aviso is-wa">Contraseña temporal vencida</span>
          )}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (u) => (
        <div className="acc__fila-acciones cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${u.email}`}
            onClick={() => onAccion('editar', u)}
          >
            Editar
          </Boton>
          <MenuAcciones
            etiqueta={`Más acciones de ${u.email}`}
            acciones={accionesSecundarias(u, contexto)}
          />
        </div>
      ),
    },
  ]
}
