import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { diaSemana, fechaLegible, hoyEnQuito } from '../../../shared/tiempo'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { etiquetaClaseFeriado } from '../../../shared/ui/etiquetas'
import { Field, Select } from '../../../shared/ui/Field'
import { useToast } from '../../../shared/ui/useToast'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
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

export function FeriadosPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const actual = Number(hoyEnQuito().slice(0, 4))
  const [anio, setAnio] = useState(actual)
  const consulta = useQuery(consultaFeriados(anio))
  const pag = usePaginaEnPantalla(consulta.data, String(anio))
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
  // Dos años antes y tres después del actual, más el elegido si queda fuera.
  const anios = [...new Set([anio, ...[-2, -1, 0, 1, 2, 3].map((d) => actual + d)])].toSorted()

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
      <div className="cfgbarra">
        <Field etiqueta="Año" ancho="corto">
          {(p) => (
            <Select {...p} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los feriados.</p>
      ) : (
        <div className="feriados__tabla">
          <DataTable
            etiqueta="Feriados"
            columnas={columnasFeriados(setEditando, setABorrar)}
            filas={pag.visibles}
            clave={(f) => f.id}
            cargando={consulta.isPending}
            vacio={`No hay feriados ni suspensiones en ${anio}.`}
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
