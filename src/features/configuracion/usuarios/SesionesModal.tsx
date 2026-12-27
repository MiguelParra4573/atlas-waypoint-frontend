import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { fechaHora } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Modal } from '../../../shared/ui/Modal'
import { useToast } from '../../../shared/ui/useToast'
import {
  cerrarSesionDeUsuario,
  cerrarSesionesDeUsuario,
  listarSesiones,
  type Sesion,
  type Usuario,
} from '../acceso/accesoApi'
import { dispositivoLegible } from './dispositivo'

interface Props {
  usuario: Usuario
  /** Las sesiones son de quien mira: cerrar todas incluye la que está usando. */
  esPropio: boolean
  onCerrar: () => void
}

/** Sesiones vigentes de un usuario, con la opción de cerrar una o todas. */
export function SesionesModal({ usuario, esPropio, onCerrar }: Props) {
  const { avisar } = useToast()
  const consulta = useQuery({
    queryKey: ['sesiones', usuario.id],
    queryFn: () => listarSesiones(usuario.id),
    gcTime: 0,
  })
  const [porCerrar, setPorCerrar] = useState<Sesion | 'todas' | null>(null)
  const [procesando, setProcesando] = useState(false)
  const cuerpo = useRef<HTMLDivElement>(null)
  const sesiones = consulta.data ?? []

  // Si el botón que abrió la confirmación ya no existe, el foco se queda dentro de la ventana.
  const confirmando = porCerrar !== null
  const huboConfirmacion = useRef(false)
  useEffect(() => {
    if (confirmando) huboConfirmacion.current = true
    else if (huboConfirmacion.current && document.activeElement === document.body) {
      cuerpo.current?.focus()
    }
  }, [confirmando])

  async function cerrar() {
    if (porCerrar === null) return
    setProcesando(true)
    try {
      if (porCerrar === 'todas') await cerrarSesionesDeUsuario(usuario.id)
      else await cerrarSesionDeUsuario(usuario.id, porCerrar.id)
      avisar(porCerrar === 'todas' ? 'Sesiones cerradas' : 'Sesión cerrada')
    } catch (e) {
      avisar(esApiError(e) || e instanceof Error ? e.message : 'No se pudo cerrar', 'error')
    }
    // También tras un fallo: la sesión pudo haber terminado por su cuenta.
    await consulta.refetch()
    setProcesando(false)
    setPorCerrar(null)
  }

  return (
    <>
      <Modal
        abierto
        seccion="Acceso · Usuarios"
        titulo={`Sesiones de ${usuario.fullName}`}
        onCerrar={() => !procesando && onCerrar()}
      >
        <div className="modal__cuerpo" ref={cuerpo} tabIndex={-1}>
          <p className="muted">
            Al cerrar una sesión, el acceso ya entregado puede seguir sirviendo hasta 15 minutos.
          </p>
          {esPropio && (
            <p>
              Son tus sesiones y no se puede saber cuál es la que estás usando: «Cerrar todas»
              incluye esta.
            </p>
          )}
          {consulta.isPending ? (
            <p role="status">Cargando las sesiones…</p>
          ) : consulta.isError ? (
            <div>
              <p role="alert">No se pudieron cargar las sesiones.</p>
              <Boton
                icono="reintentar"
                onClick={() => {
                  // El botón desaparece al recargar: el foco no debe salir de la ventana.
                  cuerpo.current?.focus()
                  void consulta.refetch()
                }}
              >
                Reintentar
              </Boton>
            </div>
          ) : sesiones.length === 0 ? (
            <p>No tiene sesiones abiertas.</p>
          ) : (
            <ul className="usr__sesiones" aria-label="Sesiones abiertas">
              {sesiones.map((s) => (
                <li key={s.id}>
                  <div className="usr__sesion-datos">
                    <strong>{dispositivoLegible(s.userAgent)}</strong>
                    <dl className="a-kv">
                      <dt>IP</dt>
                      <dd>{s.ip ?? 'Sin registrar'}</dd>
                      <dt>Inicio</dt>
                      <dd>{fechaHora(s.startedAt)}</dd>
                      <dt>Última actividad</dt>
                      <dd>{fechaHora(s.lastActivityAt)}</dd>
                    </dl>
                  </div>
                  <Boton
                    icono="cerrarSesion"
                    tamano="sm"
                    aria-label={`Cerrar sesión de ${dispositivoLegible(s.userAgent)}, iniciada el ${fechaHora(s.startedAt)}`}
                    onClick={() => setPorCerrar(s)}
                  >
                    Cerrar sesión
                  </Boton>
                </li>
              ))}
            </ul>
          )}
        </div>
        <footer className="modal__pie">
          {!consulta.isError && sesiones.length > 0 && (
            <Boton icono="cerrarSesion" variante="peligro" onClick={() => setPorCerrar('todas')}>
              Cerrar todas
            </Boton>
          )}
          <Boton icono="confirmar" disabled={procesando} onClick={onCerrar}>
            Entendido
          </Boton>
        </footer>
      </Modal>
      <ConfirmDialog
        abierto={porCerrar !== null}
        titulo={porCerrar === 'todas' ? 'Cerrar todas las sesiones' : 'Cerrar sesión'}
        mensaje={
          porCerrar === 'todas'
            ? `${usuario.fullName} tendrá que volver a iniciar sesión en todos sus dispositivos.${esPropio ? ' Incluye la sesión que estás usando.' : ''}`
            : porCerrar &&
              `Se cerrará la sesión de ${usuario.fullName} en ${dispositivoLegible(porCerrar.userAgent)}.`
        }
        textoConfirmar={porCerrar === 'todas' ? 'Cerrar todas' : 'Cerrar sesión'}
        iconoConfirmar="cerrarSesion"
        peligro
        procesando={procesando}
        bloqueado
        onConfirmar={() => void cerrar()}
        onCancelar={() => setPorCerrar(null)}
      />
    </>
  )
}
