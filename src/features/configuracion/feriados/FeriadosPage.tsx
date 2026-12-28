import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { diaSemana, fechaLegible, hoyEnQuito } from '../../../shared/tiempo'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Select } from '../../../shared/ui/Field'
import { etiquetaClaseFeriado } from '../../../shared/ui/etiquetas'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import type { Filtro } from '../../../shared/ui/filtros'
import { coincideTexto } from '../../../shared/ui/filtrosComunes'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useListaPaginada } from '../../../shared/ui/usePaginaDeFiltros'
import { useToast } from '../../../shared/ui/useToast'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { Paginador } from '../../../shared/ui/Paginador'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { FeriadoPanel } from './FeriadoPanel'
import { CargaMasivaModal } from './CargaMasivaModal'
import { borrarFeriado, CLAVE_FERIADOS, consultaFeriados, type Feriado } from './feriadosApi'
import './feriados.css'
import { Boton } from '../../../shared/ui/Boton'

function columnasFeriados(
  onEditar: (f: Feriado) => void,
  onBorrar: (f: Feriado) => void,
): Columna<Feriado>[] {
  return [
    { id: 'fecha', encabezado: 'Fecha', celda: (f) => fechaLegible(f.date) },
    { id: 'dia', encabezado: 'Día', celda: (f) => diaSemana(f.date) },
    { id: 'nombre', encabezado: 'Nombre', celda: (f) => <strong>{f.name}</strong> },
    {
      id: 'clase',
      encabezado: 'Clase',
      celda: (f) => (
        <span className={`a-badge ${f.kind === 'FERIADO' ? 'is-in' : 'is-wa'}`}>
          {etiquetaClaseFeriado(f.kind)}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (f) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="alto"
            aria-label={`Editar ${f.name}`}
            onClick={() => onEditar(f)}
          >
            Editar
          </Boton>
          <Boton
            icono="eliminar"
            tamano="alto"
            aria-label={`Borrar ${f.name}`}
            onClick={() => onBorrar(f)}
          >
            Borrar
          </Boton>
        </span>
      ),
    },
  ]
}

/** El año va primero: es lo que se pide al servidor. Sin elegirlo, el actual. */
function filtrosDeFeriados(actual: number, pedido: number): Filtro<'q' | 'anio' | 'clase'>[] {
  // Del antepasado al tercero que viene, y el de la dirección si queda fuera.
  const anios = [...new Set([pedido, ...[-2, -1, 0, 1, 2, 3].map((d) => actual + d)])].toSorted()
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por nombre' },
    // Control propio: la lista común pone primero lo elegido por defecto y desordena los años.
    {
      tipo: 'lista',
      param: 'anio',
      etiqueta: 'Año',
      nombreDe: (valor) => valor,
      admite: (valor) => valor !== String(actual) && anios.includes(Number(valor)),
      control: ({ valor, alCambiar, ...campo }) => (
        <Select
          {...campo}
          value={valor ?? String(actual)}
          onChange={(e) => alCambiar(e.target.value === String(actual) ? null : e.target.value)}
        >
          {anios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
      ),
    },
    {
      tipo: 'opciones',
      param: 'clase',
      etiqueta: 'Clase',
      sinFiltro: 'Todas',
      opciones: (['FERIADO', 'SUSPENSION'] as const).map((c) => ({
        valor: c,
        etiqueta: etiquetaClaseFeriado(c),
      })),
    },
  ]
}

export function FeriadosPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const actual = Number(hoyEnQuito().slice(0, 4))
  const [direccion] = useSearchParams()
  const escrito = direccion.get('anio') ?? ''
  const vista = useFiltros(
    filtrosDeFeriados(actual, /^\d{4}$/.test(escrito) ? Number(escrito) : actual),
  )
  const { q, clase } = vista.valores
  const anio = Number(vista.valores.anio ?? actual)
  const setAnio = (a: number) => vista.cambiar({ anio: a === actual ? null : String(a) })
  const consulta = useQuery(consultaFeriados(anio))
  const filtrados = (consulta.data ?? []).filter(
    (f) => (!clase || f.kind === clase) && coincideTexto(q, f.name),
  )
  const pag = useListaPaginada(vista, consulta.data && filtrados)
  const vigilados = [actual, actual + 1]
  const cargas = useQueries({ queries: vigilados.map(consultaFeriados) })
  // Solo con respuesta: mientras carga o si falla no se sabe si faltan.
  const faltan = vigilados.filter((_, i) => {
    const datos = cargas[i]?.data
    return datos !== undefined && !datos.some((f) => f.kind === 'FERIADO')
  })
  // `undefined` = ventana cerrada; `null` = alta; con feriado = edición.
  const [editando, setEditando] = useState<Feriado | null | undefined>(undefined)
  const [aBorrar, setABorrar] = useState<Feriado | null>(null)
  const [cargando, setCargando] = useState(false)

  const borrar = useMutation({
    mutationFn: (f: Feriado) => borrarFeriado(f.id),
    onSuccess: async (_, f) => {
      await Promise.all([
        cliente.invalidateQueries({ queryKey: CLAVE_FERIADOS }),
        cliente.invalidateQueries({ queryKey: CLAVE_AVISO_PICO }),
      ])
      avisar(`«${f.name}» borrado`)
    },
    onError: (e) => avisar(erroresDeFormulario(e).general ?? 'No se pudo borrar', 'error'),
    onSettled: () => setABorrar(null),
  })

  return (
    <PaginaConfiguracion
      subtitulo="Días sin pico y placa. Feriado: día festivo. Suspensión: el Municipio levanta la restricción ese día."
      acciones={
        <>
          <Boton icono="subir" tamano="alto" onClick={() => setCargando(true)}>
            Carga masiva
          </Boton>
          <Boton icono="crear" variante="primaria" tamano="alto" onClick={() => setEditando(null)}>
            Nuevo feriado
          </Boton>
        </>
      }
    >
      {faltan.length > 0 && (
        <p role="alert" className="feriados__aviso is-wa">
          No hay feriados cargados para {faltan.join(' ni para ')}. Sin ellos, pico y placa se
          aplicaría en los feriados.
        </p>
      )}
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar feriados"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['día', 'días']}
      />
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los feriados.</p>
      ) : consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={Boolean(q || clase)}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún día coincide con los filtros"
        >
          <p className="a-h2">No hay feriados ni suspensiones en {anio}.</p>
        </SinResultados>
      ) : (
        <div className="feriados__tabla">
          <DataTable
            etiqueta="Feriados"
            columnas={columnasFeriados(setEditando, setABorrar)}
            filas={pag.visibles}
            clave={(f) => f.id}
            cargando={consulta.isPending}
          />
        </div>
      )}
      <Paginador pagina={pag.pagina} total={consulta.isError ? 0 : pag.total} onCambio={pag.irA} />
      {editando !== undefined && (
        <FeriadoPanel
          key={editando?.id ?? 'nuevo'}
          feriado={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje, fecha) => {
            setEditando(undefined)
            setAnio(Number(fecha.slice(0, 4)))
            avisar(mensaje)
          }}
        />
      )}
      {cargando && (
        <CargaMasivaModal
          anio={anio}
          onCerrar={() => setCargando(false)}
          onGuardado={(mensaje, anioCargado) => {
            setCargando(false)
            setAnio(anioCargado)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo="Borrar del calendario"
        mensaje={
          aBorrar
            ? `«${aBorrar.name}» (${fechaLegible(aBorrar.date)}) se borrará y ese día volverá a regir pico y placa si le corresponde.`
            : ''
        }
        textoConfirmar="Borrar"
        iconoConfirmar="eliminar"
        peligro
        procesando={borrar.isPending}
        onConfirmar={() => aBorrar && borrar.mutate(aBorrar)}
        onCancelar={() => setABorrar(null)}
      />
    </PaginaConfiguracion>
  )
}
