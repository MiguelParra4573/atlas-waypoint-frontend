import { createPortal } from 'react-dom'
import { etiquetaPermiso } from '../../shared/ui/etiquetas'
import { fechaHora } from '../../shared/tiempo'
import { Modal } from '../../shared/ui/Modal'
import { PERMISSIONS } from '../auth/permissions'
import { useSessionStore } from '../auth/sessionStore'
import { Avatar } from './Avatar'
import { usePerfil } from './usePerfil'
import { Boton } from '../../shared/ui/Boton'

const SIN_REGISTRAR = 'Sin registrar'

/**
 * "Mi perfil": los datos propios y lo que la sesión puede hacer, solo para leer. Se pinta en el
 * `body` para no heredar los colores de la cabecera desde la que se abre.
 */
export function PerfilModal({ onCerrar }: { onCerrar: () => void }) {
  const { perfil, cargando, desactualizado, reintentar } = usePerfil({ alAbrir: true })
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
                <p className="muted">{perfil.jobTitle || perfil.roleName}</p>
              </div>
            </div>
            <dl className="a-kv perfil__datos">
              <dt>Correo</dt>
              <dd>{perfil.email}</dd>
              <dt>Teléfono</dt>
              <dd>{perfil.phone || SIN_REGISTRAR}</dd>
              <dt>Cargo</dt>
              <dd>{perfil.jobTitle || SIN_REGISTRAR}</dd>
              <dt>Cédula</dt>
              <dd>{perfil.document || SIN_REGISTRAR}</dd>
              <dt>Rol</dt>
              <dd>{perfil.roleName}</dd>
              <dt>Descripción del rol</dt>
              <dd>{perfil.roleDescription}</dd>
              <dt>Último acceso</dt>
              <dd>{perfil.lastLoginAt ? fechaHora(perfil.lastLoginAt) : SIN_REGISTRAR}</dd>
            </dl>
            {desactualizado && (
              <div className="perfil__fallo">
                <p role="alert">No pudimos actualizar tus datos: pueden no ser los últimos.</p>
                <Boton icono="reintentar" onClick={reintentar}>
                  Reintentar
                </Boton>
              </div>
            )}
          </>
        ) : cargando ? (
          <p role="status">Cargando tus datos…</p>
        ) : (
          <div className="perfil__fallo">
            <p role="alert">No se pudieron cargar tus datos.</p>
            <Boton icono="reintentar" onClick={reintentar}>
              Reintentar
            </Boton>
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
        <span className="modal__nota">Estos datos los cambia un administrador.</span>
        <Boton icono="confirmar" onClick={onCerrar}>
          Entendido
        </Boton>
      </footer>
    </Modal>,
    document.body,
  )
}
