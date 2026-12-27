import { fechaHora } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import type { Columna } from '../../../shared/ui/DataTable'
import { MenuAcciones, type Accion } from '../../../shared/ui/MenuAcciones'
import type { Usuario } from '../acceso/accesoApi'

export type AccionDeFila = 'editar' | 'restablecer' | 'desactivar' | 'reactivar'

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
  const acciones: Accion[] = []
  if (!u.active) {
    acciones.push({
      texto: 'Reactivar',
      icono: 'reintentar',
      onElegir: () => onAccion('reactivar', u),
    })
  } else if (u.id !== yoId) {
    // La propia se cambia en «Cambiar contraseña»; la de un inactivo, al reactivarlo.
    acciones.push({
      texto: 'Restablecer contraseña',
      icono: 'contrasena',
      onElegir: () => onAccion('restablecer', u),
    })
    acciones.push({
      texto: 'Desactivar',
      icono: 'darDeBaja',
      peligro: true,
      onElegir: () => onAccion('desactivar', u),
    })
  }
  return acciones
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
      celda: (u) => {
        const secundarias = accionesSecundarias(u, contexto)
        return (
          <div className="acc__fila-acciones cfgacciones">
            <Boton
              icono="editar"
              tamano="sm"
              aria-label={`Editar ${u.email}`}
              onClick={() => onAccion('editar', u)}
            >
              Editar
            </Boton>
            {secundarias.length > 0 && (
              <MenuAcciones etiqueta={`Más acciones de ${u.email}`} acciones={secundarias} />
            )}
          </div>
        )
      },
    },
  ]
}
