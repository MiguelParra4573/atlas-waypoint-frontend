import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { Boton } from '../../../shared/ui/Boton'
import { CabeceraPagina } from '../../../shared/ui/CabeceraPagina'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Field, Select } from '../../../shared/ui/Field'
import { FranjaTotales } from '../../../shared/ui/FranjaTotales'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import { CLAVE_CENTROS, listarCentros } from '../../configuracion/centros/centrosApi'
import { CLAVE_JORNADAS } from '../jornadasQueries'
import { analizarPegado, type Campo } from './analizarPegado'
import { CargaPorVehiculo } from './CargaPorVehiculo'
import { FilaRevision } from './FilaRevision'
import { MarcarEnMapa } from './MarcarEnMapa'
import { PasoPegar } from './PasoPegar'
import {
  guardarBorrador,
  revisarLista,
  type CargaVehiculo,
  type EstadoFila,
  type Lugar,
} from './planificarApi'
import './planificar.css'
import {
  aplicarRechazos,
  aplicarRevision,
  contar,
  editarFila,
  elegirLugar,
  filaNueva,
  filasAEnviar,
  heredarLugares,
  ordenar,
  paquetesQueUbica,
  rutasDe,
  type Fila,
} from './revision'
import { useSalidaSegura } from './useSalidaSegura'

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const CHOQUE =
  'Otra persona guardó cambios mientras revisabas y no se guardó nada. Volvimos a revisar la ' +
  'lista: compruébala y guarda de nuevo.'

/** Qué filas se ven y en qué orden: se fija al revisar o filtrar, para que nada salte al corregir. */
interface Vista {
  filtro: EstadoFila | null
  ids: number[]
  vuelta: number
}

/** Planificar las rutas de uno o varios días: pegar, revisar y guardar el borrador (P23). */
export function PlanificarPage() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const centros = useQuery({ queryKey: CLAVE_CENTROS, queryFn: listarCentros })
  const activos = useMemo(() => centros.data?.filter((c) => c.active) ?? [], [centros.data])

  const [centro, setCentro] = useState('')
  const [texto, setTexto] = useState('')
  /** `null` en el paso de pegar. */
  const [filas, setFilas] = useState<Fila[] | null>(null)
  const [cargas, setCargas] = useState<CargaVehiculo[]>([])
  const [vista, setVista] = useState<Vista>({ filtro: null, ids: [], vuelta: 0 })
  /** Hay algo editado o quitado desde la última revisión. */
  const [cambios, setCambios] = useState(false)
  const [corregido, setCorregido] = useState(false)
  const [errorTexto, setErrorTexto] = useState<string | null>(null)
  const [errorCentro, setErrorCentro] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [volviendo, setVolviendo] = useState(false)
  /** La fila cuyo punto se está marcando en el mapa. */
  const [marcando, setMarcando] = useState<number | null>(null)

  const centroElegido = centro || (activos.length === 1 ? (activos[0]?.id ?? '') : '')
  const guardado = useRef(false)
  const enVuelo = useRef(false)
  const blocker = useSalidaSegura(texto.trim() !== '' || filas !== null, guardado)

  // Al cambiar de paso, revisar o quitar desaparece lo enfocado: el foco no debe perderse.
  const cuadro = useRef<HTMLTextAreaElement>(null)
  const resumen = useRef<HTMLHeadingElement>(null)
  const enfocar = useRef<'cuadro' | 'resumen' | number | null>(null)
  useEffect(() => {
    const destino = enfocar.current
    if (destino === null) return
    enfocar.current = null
    if (destino === 'cuadro') cuadro.current?.focus()
    else if (destino === 'resumen') resumen.current?.focus()
    else document.getElementById(`fila-${destino}`)?.focus()
  })

  const mostrar = (lista: Fila[], filtro: EstadoFila | null = null) =>
    setVista((v) => ({ filtro, ids: ordenar(lista, filtro), vuelta: v.vuelta + 1 }))

  const revision = useMutation({
    mutationFn: (enviadas: Fila[]) =>
      revisarLista({ centerId: centroElegido, rows: filasAEnviar(enviadas) }),
    onSuccess: ({ rows, vehicles }, enviadas) => {
      const nuevas = aplicarRevision(enviadas, rows)
      setFilas(nuevas)
      setCargas(vehicles)
      setCambios(false)
      mostrar(nuevas)
      enfocar.current = 'resumen'
    },
    onError: (error) => {
      const { campos, general } = erroresDeFormulario(error)
      // El error del centro va junto a su lista, que solo está en el primer paso.
      if (campos.centerId && !filas) setErrorCentro(campos.centerId)
      else setFallo(general ?? campos.rows ?? campos.centerId ?? error.message)
    },
    onSettled: () => {
      enVuelo.current = false
    },
  })

  function revisar(lista: Fila[]) {
    if (enVuelo.current) return
    enVuelo.current = true
    revision.mutate(heredarLugares(lista))
  }

  const guardar = useMutation({
    mutationFn: (enviadas: Fila[]) =>
      guardarBorrador({ centerId: centroElegido, rows: filasAEnviar(enviadas) }),
    onSuccess: (_, enviadas) => {
      void cliente.invalidateQueries({ queryKey: CLAVE_JORNADAS })
      const { rutas, primerDia } = rutasDe(enviadas)
      guardado.current = true
      void navegar(primerDia ? `/jornadas?dia=${primerDia}` : '/jornadas', {
        state: { aviso: `Guardamos ${plural(rutas, 'ruta', 'rutas')} en borrador` },
      })
    },
    onError: (error, enviadas) => {
      enVuelo.current = false
      if (esApiError(error) && error.status === 409) {
        setFallo(CHOQUE)
        setCambios(true)
        revisar(enviadas)
        return
      }
      const { campos, general } = erroresDeFormulario(error)
      const rechazo = aplicarRechazos(enviadas, campos)
      if (rechazo.marcadas > 0) {
        setFilas(rechazo.filas)
        mostrar(rechazo.filas)
        enfocar.current = 'resumen'
      }
      setErrorCentro(campos.centerId ?? null)
      setFallo(
        [general, ...rechazo.sueltos].filter(Boolean).join('. ') ||
          'No se guardó nada. Corrige las filas marcadas y vuelve a revisar.',
      )
    },
  })

  const ocupado = revision.isPending || guardar.isPending

  function revisarPegado() {
    const analisis = analizarPegado(texto)
    setErrorTexto(analisis.error)
    if (analisis.error) enfocar.current = 'cuadro'
    setErrorCentro(centroElegido ? null : 'Elige el centro de donde salen los vehículos')
    setFallo(null)
    if (analisis.error || !centroElegido) return
    setCorregido(false)
    revisar(analisis.filas.map(filaNueva))
  }

  const marcarCambio = useCallback(() => {
    setCambios(true)
    setCorregido(true)
  }, [])

  const editar = useCallback(
    (id: number, campo: Campo, valor: string) => {
      setFilas((f) => f && f.map((x) => (x.id === id ? editarFila(x, campo, valor) : x)))
      marcarCambio()
    },
    [marcarCambio],
  )

  const elegir = useCallback((id: number, lugar: Lugar | null) => {
    setFilas((f) => f && elegirLugar(f, id, lugar))
    setCorregido(true)
    enfocar.current = id
  }, [])

  const porId = useMemo(() => new Map(filas?.map((f) => [f.id, f])), [filas])
  const enVista = vista.ids.flatMap((id) => porId.get(id) ?? [])
  const filaMarcada = marcando === null ? undefined : porId.get(marcando)
  const pagina = usePaginaEnPantalla(enVista, String(vista.vuelta))

  // Con la lista a la mano, quitar no cambia de función y las demás filas no se repintan.
  const idsVistos = useRef<number[]>([])
  useEffect(() => {
    idsVistos.current = enVista.map((f) => f.id)
  })
  const quitar = useCallback(
    (id: number) => {
      const ids = idsVistos.current
      const donde = ids.indexOf(id)
      setFilas((f) => f && f.filter((x) => x.id !== id))
      marcarCambio()
      enfocar.current = ids[donde + 1] ?? ids[donde - 1] ?? 'resumen'
    },
    [marcarCambio],
  )

  function volverAPegar() {
    setVolviendo(false)
    setFilas(null)
    setFallo(null)
    enfocar.current = 'cuadro'
  }

  const totales = contar(filas ?? [])
  const { rutas } = rutasDe(filas ?? [])
  const pendientes = [
    totales.ERROR > 0 && `${plural(totales.ERROR, 'fila', 'filas')} con errores`,
    totales.UNRESOLVED > 0 && `${totales.UNRESOLVED} por ubicar`,
  ].filter(Boolean)
  let impide: string | null = null
  if (filas?.length === 0) impide = 'No queda ninguna fila.'
  else if (cambios) impide = 'Vuelve a revisar: hay cambios sin revisar.'
  else if (pendientes.length > 0) impide = `Falta resolver ${pendientes.join(' y ')}.`

  // En el pie, que siempre está a la vista.
  const aviso = fallo && (
    <p role="alert" className="plan__aviso">
      {fallo}
    </p>
  )

  return (
    <section className="pagina plan">
      <CabeceraPagina
        volver={{ a: '/jornadas', destino: 'Jornadas' }}
        titulo="Planificar jornadas"
        detalle={filas ? 'Paso 2: revisa y guarda el borrador' : 'Paso 1: pega los paquetes'}
      />

      {centros.error && (
        <div className="plan__fallo">
          <p role="alert">No pudimos cargar los centros. {centros.error.message}</p>
          <Boton icono="reintentar" tamano="alto" onClick={() => void centros.refetch()}>
            Reintentar
          </Boton>
        </div>
      )}
      {centros.data && activos.length === 0 && (
        <p role="alert">
          No hay centros de distribución activos. Crea o reactiva uno en Configuración.
        </p>
      )}

      {filas === null ? (
        <form
          className="plan__pegar"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            revisarPegado()
          }}
        >
          <Field etiqueta="Centro de distribución" error={errorCentro} ancho="medio">
            {(p) => (
              <Select
                {...p}
                value={centroElegido}
                onChange={(e) => {
                  setCentro(e.target.value)
                  setErrorCentro(null)
                }}
              >
                <option value="">{centros.isPending ? 'Cargando…' : 'Elige un centro'}</option>
                {activos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <PasoPegar
            texto={texto}
            error={errorTexto}
            cuadro={cuadro}
            onTexto={(nuevo) => {
              setTexto(nuevo)
              setErrorTexto(null)
            }}
          />
          <div className="plan__pie">
            {aviso}
            <Boton
              type="submit"
              icono="revisar"
              variante="primaria"
              tamano="alto"
              disabled={ocupado || texto.trim() === ''}
            >
              {revision.isPending ? 'Revisando…' : 'Revisar'}
            </Boton>
          </div>
        </form>
      ) : (
        <>
          <div className="plan__encabezado">
            <h2 ref={resumen} tabIndex={-1} className="a-h2">
              {plural(filas.length, 'paquete', 'paquetes')} en {plural(rutas, 'ruta', 'rutas')}
              <span className="sr">
                : {totales.OK} listas, {totales.ERROR} con errores, {totales.UNRESOLVED} por ubicar
              </span>
            </h2>
            <span className="muted">
              Salen de {activos.find((c) => c.id === centroElegido)?.name}
            </span>
            <Boton
              icono="volver"
              tamano="alto"
              disabled={ocupado}
              onClick={() => (corregido ? setVolviendo(true) : volverAPegar())}
            >
              Volver a pegar
            </Boton>
          </div>

          {/* Los totales son el único filtro: al pulsar uno se ven sus filas, y otra vez, todas. */}
          <FranjaTotales
            etiqueta="Filas por resultado"
            catalogo="filaDeCarga"
            totales={totales}
            seleccionado={vista.filtro}
            alElegir={(codigo) => mostrar(filas, codigo as EstadoFila | null)}
          />

          {/* Mientras viaja la petición no se edita: la respuesta va fila por fila. */}
          <fieldset className="plan__bloque" disabled={ocupado}>
            <CargaPorVehiculo cargas={cargas} />
            <ul className="plan__filas" aria-label="Paquetes">
              {pagina.visibles.map((f) => (
                <FilaRevision
                  key={f.id}
                  fila={f}
                  onEditar={editar}
                  onElegir={elegir}
                  onMarcar={setMarcando}
                  onQuitar={quitar}
                />
              ))}
            </ul>
            {enVista.length === 0 && filas.length > 0 && (
              <p className="muted">No hay filas en ese grupo.</p>
            )}
          </fieldset>
          <Paginador pagina={pagina.pagina} total={pagina.total} onCambio={pagina.irA} />

          <div className="plan__pie">
            {aviso}
            <p id="plan-impide" className="muted" role="status">
              {impide}
            </p>
            {cambios && filas.length > 0 && (
              <Boton
                icono="revisar"
                variante="primaria"
                tamano="alto"
                disabled={ocupado}
                onClick={() => {
                  setFallo(null)
                  revisar(filas)
                }}
              >
                {revision.isPending ? 'Revisando…' : 'Revisar de nuevo'}
              </Boton>
            )}
            <Boton
              icono="guardar"
              variante={cambios ? 'secundaria' : 'primaria'}
              tamano="alto"
              disabled={ocupado || impide !== null}
              aria-describedby="plan-impide"
              onClick={() => {
                if (enVuelo.current) return
                enVuelo.current = true
                setFallo(null)
                guardar.mutate(filas)
              }}
            >
              {guardar.isPending
                ? 'Guardando…'
                : `Guardar ${plural(rutas, 'ruta', 'rutas')} en borrador`}
            </Boton>
          </div>
        </>
      )}

      {/* Uno para toda la lista, y fuera del `fieldset` que la bloquea. */}
      {filas && filaMarcada && (
        <MarcarEnMapa
          seccion={`Jornadas · Fila ${filaMarcada.id}`}
          fila={filaMarcada}
          paquetes={paquetesQueUbica(filas, filaMarcada.id)}
          onCerrar={() => setMarcando(null)}
          onConfirmar={(lugar) => {
            setMarcando(null)
            elegir(filaMarcada.id, lugar)
          }}
        />
      )}

      <ConfirmDialog
        abierto={volviendo}
        titulo="Volver a pegar"
        mensaje="Se pierden las correcciones hechas en la revisión. El texto pegado se conserva."
        textoConfirmar="Volver"
        iconoConfirmar="volver"
        textoCancelar="Seguir revisando"
        onConfirmar={volverAPegar}
        onCancelar={() => setVolviendo(false)}
      />
      <ConfirmDialog
        abierto={blocker.state === 'blocked'}
        titulo="Hay una lista sin guardar"
        mensaje="Si sales de esta pantalla se pierde lo que pegaste y corregiste."
        textoConfirmar="Salir sin guardar"
        iconoConfirmar="eliminar"
        textoCancelar="Seguir aquí"
        peligro
        onConfirmar={() => blocker.proceed?.()}
        onCancelar={() => blocker.reset?.()}
      />
    </section>
  )
}
