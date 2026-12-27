import { createPortal } from 'react-dom'
import { etiquetaPermiso } from '../../shared/ui/etiquetas'
import { Modal } from '../../shared/ui/Modal'
import { PERMISSIONS } from '../auth/permissions'
import { useSessionStore } from '../auth/sessionStore'
import { Avatar } from './Avatar'
import { usePerfil } from './usePerfil'

/**
 * "Mi perfil": los datos propios y lo que la sesión puede hacer, solo para leer. Se pinta en el
 * `body` para no heredar los colores de la cabecera desde la que se abre.
 */
export function PerfilModal({ onCerrar }: { onCerrar: () => void }) {
  const { perfil, cargando, reintentar } = usePerfil()
  const permisos = useSessionStore((s) => s.user?.permissions)
  const propios = PERMISSIONS.filter((p) => permisos?.includes(p))

  return createPortal(
    <Modal abierto titulo="Mi perfil" seccion="Cuenta" onCerrar={onCerrar}>
      <div className="modal__cuerpo">
        {perfil ? (
          <>
            <div className="perfil__cab">
              <Avatar nombre={perfil.fullName} tamano="lg" />
              <div className="perfil__identidad">
                <p className="a-h2">{perfil.fullName}</p>
                <p className="muted">{perfil.roleName}</p>
              </div>
            </div>
            <dl className="a-kv perfil__datos">
              <dt>Correo</dt>
              <dd>{perfil.email}</dd>
              <dt>Cargo</dt>
              <dd>{perfil.roleName}</dd>
              <dt>Descripción</dt>
              <dd>{perfil.roleDescription}</dd>
            </dl>
          </>
        ) : cargando ? (
          <p role="status">Cargando tus datos…</p>
        ) : (
          <div className="perfil__fallo">
            <p role="alert">No se pudieron cargar tus datos.</p>
            <button type="button" className="a-btn a-btn--secondary" onClick={reintentar}>
              Reintentar
            </button>
          </div>
        )}
        <section>
          <h3 className="a-cap">Lo que puedes hacer</h3>
          {propios.length === 0 ? (
            <p className="muted">Tu sesión no tiene permisos asignados.</p>
          ) : (
            <ul className="perfil__permisos">
              {propios.map((p) => (
                <li key={p}>
                  <span className="i i-check" aria-hidden="true" />
                  {etiquetaPermiso(p)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <footer className="modal__pie">
        <span className="modal__nota">El nombre y el cargo los cambia un administrador.</span>
        <button type="button" className="a-btn a-btn--secondary" onClick={onCerrar}>
          Entendido
        </button>
      </footer>
    </Modal>,
    document.body,
  )
}
