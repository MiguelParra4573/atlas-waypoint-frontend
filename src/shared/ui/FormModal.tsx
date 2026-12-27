import type { ReactNode } from 'react'
import { Modal } from './Modal'
import { Boton } from './Boton'
import type { NombreIcono } from './iconos'

/** Un texto propio para Guardar exige decir qué icono le corresponde. */
type Guardar =
  | { textoGuardar?: undefined; iconoGuardar?: NombreIcono }
  | { textoGuardar: string; iconoGuardar: NombreIcono }

interface Base {
  abierto: boolean
  titulo: string
  /** Línea pequeña sobre el título, p. ej. "Flota · Vehículos". */
  seccion?: string
  onCerrar: () => void
  /** Se llama al enviar el formulario (botón Guardar o Enter en un campo). */
  onGuardar: () => void
  guardando?: boolean
  /** Impide cerrar (Cancelar, X y Escape); quien lo use debe acotar la duración de la petición. */
  bloqueado?: boolean
  /** Bloquea Guardar mientras el formulario tenga errores de validación. */
  guardarDeshabilitado?: boolean
  /** Nota a la izquierda del pie, p. ej. "Se registra en Auditoría". */
  nota?: ReactNode
  /** Botones extra del pie, antes de Cancelar (p. ej. "Eliminar rol"). */
  acciones?: ReactNode
  /** Mensaje general de error (el que no pertenece a ningún campo), sobre el pie. */
  error?: string | null
  /** Ventana más ancha, para tablas. */
  ancha?: boolean
  children: ReactNode
}

type Props = Base & Guardar

/**
 * Ventana modal centrada con un formulario: título, cuerpo con scroll y pie Cancelar/Guardar.
 * El clic fuera no la cierra, para no perder lo escrito.
 */
export function FormModal({
  abierto,
  titulo,
  seccion,
  onCerrar,
  onGuardar,
  guardando = false,
  bloqueado = false,
  guardarDeshabilitado = false,
  textoGuardar = 'Guardar',
  iconoGuardar = 'guardar',
  nota,
  acciones,
  error,
  ancha,
  children,
}: Props) {
  function alEnviar() {
    if (!guardando && !guardarDeshabilitado) onGuardar()
  }

  return (
    <Modal
      abierto={abierto}
      titulo={titulo}
      seccion={seccion}
      ancha={ancha}
      bloqueado={bloqueado}
      onCerrar={onCerrar}
      onEnviar={alEnviar}
    >
      <div className="modal__cuerpo">{children}</div>
      {/* Enfocable solo por programa, para llevar ahí el foco tras un guardado fallido. */}
      {error && (
        <p role="alert" className="modal__error" tabIndex={-1}>
          {error}
        </p>
      )}
      <footer className="modal__pie">
        <span className="modal__nota">{nota}</span>
        {acciones}
        <Boton icono="cancelar" disabled={bloqueado} onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton
          type="submit"
          icono={iconoGuardar}
          variante="primaria"
          disabled={guardando || guardarDeshabilitado}
        >
          {guardando ? 'Guardando…' : textoGuardar}
        </Boton>
      </footer>
    </Modal>
  )
}
