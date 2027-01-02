import { useEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { hoyEnQuito } from '../../shared/tiempo'
import { BarraFiltros } from '../../shared/ui/BarraFiltros'
import { Boton } from '../../shared/ui/Boton'
import { CabeceraPagina } from '../../shared/ui/CabeceraPagina'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { FranjaTotales } from '../../shared/ui/FranjaTotales'
import { SinResultados } from '../../shared/ui/SinResultados'
import { ToastProvider } from '../../shared/ui/Toast'
import { useFiltros } from '../../shared/ui/useFiltros'
import { useToast } from '../../shared/ui/useToast'
import { useTienePermiso } from '../auth/sessionStore'
import { AvisoDePlanificacion } from './AvisoDePlanificacion'
import { diaLargo, diaPedido, tiraDe } from './dias'
import { FilaJornada } from './FilaJornada'
import { FILTROS_JORNADAS } from './filtrosJornadas'
import './jornadas.css'
import { useJornadas } from './jornadasQueries'
import { PANTALLAS_DE_JORNADA } from './pantallas'
import { TiraDeDias } from './TiraDeDias'
import type { ResumenJornada } from './types'

const porClave = (jornadas: ResumenJornada[], clave: (j: ResumenJornada) => string) => {
  const cuenta: Record<string, number> = {}
  for (const j of jornadas) cuenta[clave(j)] = (cuenta[clave(j)] ?? 0) + 1
  return cuenta
}

/** Dice una sola vez lo que trae quien llega, p. ej. «Guardamos 3 rutas en borrador». */
function AvisoDeLlegada() {
  const { state, pathname, search } = useLocation()
  const navegar = useNavigate()
  const { avisar } = useToast()
  const dicho = useRef(false)
  const aviso = (state as { aviso?: string } | null)?.aviso
  useEffect(() => {
    if (!aviso || dicho.current) return
    dicho.current = true
    avisar(aviso)
    // Recargar o volver atrás no debe repetirlo.
    void navegar({ pathname, search }, { replace: true, state: null })
  }, [aviso, avisar, navegar, pathname, search])
  return null
}

/** Rutas de reparto planificadas, un día a la vez y una fila por vehículo. */
export function JornadasPage() {
  return (
    <ToastProvider>
      <AvisoDeLlegada />
      <Jornadas />
    </ToastProvider>
  )
}

function Jornadas() {
  const [params, setParams] = useSearchParams()
  const hoy = hoyEnQuito()
  const dia = diaPedido(params.get('dia'), hoy)
  const dias = tiraDe(dia, hoy)
  const consulta = useJornadas(dias[0] ?? dia, dias.at(-1) ?? dia)
  const filtrado = useFiltros(FILTROS_JORNADAS)
  const puedePlanificar = useTienePermiso('GESTIONAR_ENTREGAS')
  const { data, error } = consulta

  const elegirDia = (nuevo: string) =>
    setParams((actuales) => {
      const nuevos = new URLSearchParams(actuales)
      nuevos.set('dia', nuevo)
      return nuevos
    })

  const { estado } = filtrado.valores
  const placa = filtrado.valores.q?.toUpperCase() ?? ''
  const delDia = data?.filter((j) => j.date === dia) ?? []
  const dePlaca = delDia.filter((j) => j.vehicle.plate.toUpperCase().includes(placa))
  const visibles = dePlaca.filter((j) => (estado ? j.status === estado : j.status !== 'CANCELLED'))
  const filtros = filtrado.hayFiltros
  const nombreDelDia = diaLargo(dia)
  const planificable = PANTALLAS_DE_JORNADA.planificar && puedePlanificar
  // Siempre a la vista: sin rutas confirmadas, la propia pantalla lo explica.
  const imprimible = PANTALLAS_DE_JORNADA.detalle

  return (
    <section className="pagina jornadas">
      <CabeceraPagina
        titulo="Jornadas"
        detalle={`Rutas del ${nombreDelDia}`}
        acciones={
          (planificable || imprimible) && (
            <>
              {imprimible && (
                <EnlaceInterno a={`/jornadas/hojas?dia=${dia}`} icono="imprimir" tamano="alto">
                  Hojas de ruta
                </EnlaceInterno>
              )}
              {planificable && (
                <EnlaceInterno
                  a="/jornadas/planificar"
                  icono="crear"
                  variante="primaria"
                  tamano="alto"
                >
                  Planificar
                </EnlaceInterno>
              )}
            </>
          )
        }
      />

      <AvisoDePlanificacion />

      <TiraDeDias
        dias={dias}
        elegido={dia}
        hoy={hoy}
        cuantas={
          data &&
          new Map(
            Object.entries(
              porClave(
                data.filter((j) => j.status !== 'CANCELLED'),
                (j) => j.date,
              ),
            ),
          )
        }
        alElegir={elegirDia}
      />

      {consulta.isPending && (
        <p role="status" className="muted">
          Cargando jornadas…
        </p>
      )}
      {error && (
        <div className="jornadas__fallo">
          <p role="alert">
            {data ? 'No pudimos actualizar las jornadas.' : 'No pudimos cargar las jornadas.'}{' '}
            {error.message}
          </p>
          <Boton icono="reintentar" tamano="alto" onClick={() => void consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      )}

      {data && (delDia.length > 0 || filtros) && (
        <>
          <BarraFiltros
            filtrado={filtrado}
            etiqueta="Filtrar las jornadas"
            resultados={visibles.length}
            unidad={['ruta', 'rutas']}
          />
          <FranjaTotales
            etiqueta="Rutas por estado"
            catalogo="jornada"
            totales={porClave(dePlaca, (j) => j.status)}
            seleccionado={estado}
            alElegir={(nuevo) => filtrado.cambiar({ estado: nuevo })}
          />
        </>
      )}

      {data && visibles.length === 0 && (
        <SinResultados
          filtrado={filtros}
          alLimpiar={filtrado.limpiar}
          sinCoincidencias={`Ninguna ruta del ${nombreDelDia} coincide con los filtros`}
        >
          <p className="a-h2">No hay rutas planificadas para el {nombreDelDia}</p>
        </SinResultados>
      )}

      {visibles.length > 0 && (
        <ul className="jornadas__lista" aria-label="Rutas del día">
          {visibles.map((j) => (
            <FilaJornada key={j.id} jornada={j} />
          ))}
        </ul>
      )}
    </section>
  )
}
