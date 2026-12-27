import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable } from '../../../shared/ui/DataTable'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { columnasReglas } from './columnasReglas'
import { mensajeDeDesactivar, mensajeDeEliminar } from './confirmaciones'
import { filasDe, type Fila } from './filas'
import { PicoYPlacaPanel } from './PicoYPlacaPanel'
import { CLAVE_PICO_CONFIG, leerPicoYPlaca } from './picoYPlacaApi'
import { ReglaGeneralPanel } from './ReglaGeneralPanel'
import { ReglaPropiaPanel } from './ReglaPropiaPanel'
import { CLAVE_REGLAS, listarReglas } from './reglasApi'
import { useAccionesDeRegla } from './useAccionesDeRegla'
import { useTiposDeVehiculo } from './useTiposDeVehiculo'
import { useZonas } from './useZonas'
import './reglas.css'

interface Confirmacion {
  accion: 'desactivar' | 'eliminar'
  fila: Fila
}

export function ReglasAlertaPage() {
  const reglas = useQuery({ queryKey: CLAVE_REGLAS, queryFn: listarReglas })
  const pico = useQuery({ queryKey: CLAVE_PICO_CONFIG, queryFn: leerPicoYPlaca })
  const { nombreDe } = useTiposDeVehiculo()
  const { zonas } = useZonas()
  const { avisar } = useToast()
  // `null` = ventana cerrada.
  const [editando, setEditando] = useState<Fila | 'nueva' | null>(null)
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const { cambiarEstado, eliminar } = useAccionesDeRegla(() => setConfirmacion(null))

  const filas = filasDe(reglas.data ?? [], pico.data, { zonas, nombreDe })
  const hayDatos = reglas.data !== undefined || pico.data !== undefined
  const pag = usePaginaEnPantalla(hayDatos ? filas : undefined)
  const sinPropias = reglas.data?.every((r) => r.deFabrica !== false) ?? false

  function alternar(fila: Fila) {
    if (fila.activa) return setConfirmacion({ accion: 'desactivar', fila })
    const { origen } = fila
    // Sin una zona que sirva el servidor no la enciende: la ventana lo explica y deja elegirla.
    const faltaZona = fila.zonaConProblema || (origen.clase === 'pico' && !origen.config.geofenceId)
    if (faltaZona) return setEditando(fila)
    cambiarEstado.mutate({ fila, activa: true })
  }

  function desactivar(fila: Fila) {
    // El pico y placa no se guarda, ni apagado, con una zona que ya no sirve.
    if (fila.origen.clase === 'pico' && fila.zonaConProblema) {
      setConfirmacion(null)
      setEditando(fila)
      return
    }
    cambiarEstado.mutate({ fila, activa: false })
  }

  const cerrar = () => setEditando(null)
  const guardado = (mensaje: string) => {
    cerrar()
    avisar(mensaje)
  }

  function ventana() {
    if (editando === null) return null
    if (editando === 'nueva')
      return <ReglaPropiaPanel regla={null} onCerrar={cerrar} onGuardado={guardado} />
    const { origen, clave } = editando
    if (origen.clase === 'pico')
      return (
        <PicoYPlacaPanel
          config={origen.config}
          onCerrar={cerrar}
          onGuardado={() => guardado('Pico y placa guardado')}
        />
      )
    const Panel = origen.clase === 'general' ? ReglaGeneralPanel : ReglaPropiaPanel
    return <Panel key={clave} regla={origen.regla} onCerrar={cerrar} onGuardado={guardado} />
  }

  const eliminando = confirmacion?.accion === 'eliminar'

  return (
    <PaginaConfiguracion
      subtitulo="Cuándo se genera cada alerta. Una regla propia activa reemplaza a la de fábrica en sus tipos de vehículo; las de entrada a una zona y fuera de horario se suman."
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando('nueva')}>
          Nueva regla
        </Boton>
      }
    >
      {reglas.isError && <p role="alert">No se pudieron cargar las reglas de alerta.</p>}
      {pico.isError && !pico.data && (
        <p role="alert">No se pudo cargar la configuración de pico y placa.</p>
      )}
      {sinPropias && (
        <p className="muted reglas-nota">
          No hay reglas propias. Crea una con «Nueva regla» cuando un tipo de vehículo necesite un
          umbral distinto del de fábrica; por ejemplo, motos a más de 60 km/h.
        </p>
      )}
      {(hayDatos || reglas.isPending) && (
        <div className="reglas-tabla">
          <DataTable
            etiqueta="Reglas de alerta"
            columnas={columnasReglas({
              onEditar: setEditando,
              onAlternar: alternar,
              onEliminar: (fila) => setConfirmacion({ accion: 'eliminar', fila }),
            })}
            filas={pag.visibles}
            clave={(f) => f.clave}
            cargando={reglas.isPending}
          />
        </div>
      )}
      <Paginador pagina={pag.pagina} total={pag.total} onCambio={pag.irA} />
      {ventana()}
      <ConfirmDialog
        abierto={confirmacion !== null}
        titulo={eliminando ? 'Eliminar la regla' : 'Desactivar la regla'}
        mensaje={
          confirmacion
            ? (eliminando ? mensajeDeEliminar : mensajeDeDesactivar)(confirmacion.fila)
            : ''
        }
        textoConfirmar={eliminando ? 'Eliminar' : 'Desactivar'}
        iconoConfirmar={eliminando ? 'eliminar' : 'darDeBaja'}
        peligro
        procesando={cambiarEstado.isPending || eliminar.isPending}
        onConfirmar={() => {
          if (!confirmacion) return
          if (eliminando) eliminar.mutate(confirmacion.fila)
          else desactivar(confirmacion.fila)
        }}
        onCancelar={() => setConfirmacion(null)}
      />
    </PaginaConfiguracion>
  )
}
