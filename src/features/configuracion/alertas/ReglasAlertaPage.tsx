import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable } from '../../../shared/ui/DataTable'
import { Paginador } from '../../../shared/ui/Paginador'
import { SinResultados } from '../../../shared/ui/SinResultados'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { columnasReglas } from './columnasReglas'
import { mensajeDeDesactivar, mensajeDeEliminar } from './confirmaciones'
import { filasDe, type Fila } from './filas'
import { FILTROS_REGLAS, filtrarFilas } from './filtrosReglas'
import { PicoYPlacaPanel } from './PicoYPlacaPanel'
import { leerReglaPedida, PARAMETROS_DE_REGLA_PEDIDA } from './reglaPedida'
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
  const [params, setParams] = useSearchParams()
  const [pedida, setPedida] = useState(() => leerReglaPedida(params))
  // `null` = ventana cerrada.
  const [editando, setEditando] = useState<Fila | 'nueva' | null>(pedida ? 'nueva' : null)
  // Atendido el pedido, sale de la dirección: recargar o volver no lo repite.
  const traePedido = params.has('nueva')
  useEffect(() => {
    if (!traePedido) return
    setParams(
      (actuales) => {
        const limpios = new URLSearchParams(actuales)
        for (const nombre of PARAMETROS_DE_REGLA_PEDIDA) limpios.delete(nombre)
        return limpios
      },
      { replace: true },
    )
  }, [traePedido, setParams])
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  // Cuántas filas han salido de la tabla: con cada una, el foco necesita otro sitio.
  const [filasRetiradas, setFilasRetiradas] = useState(0)
  const botonNueva = useRef<HTMLButtonElement>(null)
  // Corre después de que la ventana devuelva el foco a la fila que ya se va.
  useEffect(() => {
    if (filasRetiradas > 0) botonNueva.current?.focus()
  }, [filasRetiradas])
  const { cambiarEstado, eliminar } = useAccionesDeRegla((retirada) => {
    setConfirmacion(null)
    const soloActivas = params.get('estado') === 'activa'
    if (retirada === 'eliminada' || (retirada === 'desactivada' && soloActivas))
      setFilasRetiradas((n) => n + 1)
  })

  const filas = filasDe(reglas.data ?? [], pico.data, { zonas, nombreDe })
  const hayDatos = reglas.data !== undefined || pico.data !== undefined
  const vista = useFiltros(FILTROS_REGLAS)
  const { tamano, irA } = vista
  const filtradas = filtrarFilas(filas, vista.valores)
  // Si la página quedó más allá del final (se eliminó su última fila), pasa a la última.
  const ultima = Math.max(0, Math.ceil(filtradas.length / tamano) - 1)
  const pagina = Math.min(vista.pagina, ultima)
  const fueraDeRango = hayDatos && !reglas.isPending && !pico.isPending && vista.pagina > ultima
  useEffect(() => {
    if (fueraDeRango) irA(ultima, true)
  }, [fueraDeRango, ultima, irA])
  const sinCoincidencias = hayDatos && vista.hayFiltros && filtradas.length === 0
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

  const cerrar = () => {
    setEditando(null)
    setPedida(null)
  }
  const guardado = (mensaje: string) => {
    cerrar()
    avisar(mensaje)
  }

  function ventana() {
    if (editando === null) return null
    if (editando === 'nueva')
      return (
        <ReglaPropiaPanel regla={null} pedida={pedida} onCerrar={cerrar} onGuardado={guardado} />
      )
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
        <Boton
          ref={botonNueva}
          icono="crear"
          variante="primaria"
          onClick={() => setEditando('nueva')}
        >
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
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar reglas de alerta"
        resultados={reglas.isPending || !hayDatos ? undefined : filtradas.length}
        unidad={['regla', 'reglas']}
      />
      {sinCoincidencias ? (
        <SinResultados
          filtrado
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ninguna regla coincide con los filtros"
        >
          {null}
        </SinResultados>
      ) : (
        (hayDatos || reglas.isPending) && (
          <div className="reglas-tabla">
            <DataTable
              etiqueta="Reglas de alerta"
              columnas={columnasReglas({
                onEditar: setEditando,
                onAlternar: alternar,
                onEliminar: (fila) => setConfirmacion({ accion: 'eliminar', fila }),
              })}
              filas={filtradas.slice(pagina * tamano, (pagina + 1) * tamano)}
              clave={(f) => f.clave}
              cargando={reglas.isPending}
            />
          </div>
        )
      )}
      <Paginador pagina={pagina} total={filtradas.length} onCambio={irA} />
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
