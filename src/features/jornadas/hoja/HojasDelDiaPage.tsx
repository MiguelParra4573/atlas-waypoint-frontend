import { useSearchParams } from 'react-router'
import { hoyEnQuito } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { diaLargo, diaPedido } from '../dias'
import { useJornadas } from '../jornadasQueries'
import type { ResumenJornada } from '../types'
import { BarraDeHoja } from './BarraDeHoja'
import { claveDeMapa } from './claveDeMapa'
import { Hoja } from './Hoja'
import './hoja.css'
import { useEsperaDeMapas } from './useEsperaDeMapas'
import { useJornadasAImprimir } from './useJornadasAImprimir'

function Fallo({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return (
    <div className="hojas__aviso">
      <p role="alert">{texto}</p>
      <Boton icono="reintentar" tamano="alto" onClick={onReintentar}>
        Reintentar
      </Boton>
    </div>
  )
}

/** Las hojas de todas las rutas confirmadas de un día, una tras otra. */
export function HojasDelDiaPage() {
  const [params] = useSearchParams()
  const dia = diaPedido(params.get('dia'), hoyEnQuito())
  const { data, error, isFetchedAfterMount, refetch } = useJornadas(dia, dia)
  const volver = { a: `/jornadas?dia=${dia}`, texto: 'Volver a Jornadas' }

  if (data && isFetchedAfterMount) {
    const confirmadas = data.filter((j) => j.status === 'CONFIRMED')
    return <Todas dia={dia} rutas={confirmadas} volver={volver} />
  }
  return (
    <main className="hojas">
      <BarraDeHoja volver={volver} lista={false} />
      {error && !data ? (
        <Fallo
          texto={`No pudimos cargar las rutas del día. ${error.message}`}
          onReintentar={() => void refetch()}
        />
      ) : (
        <p className="hojas__estado">Cargando las rutas…</p>
      )}
    </main>
  )
}

interface Props {
  dia: string
  rutas: ResumenJornada[]
  volver: { a: string; texto: string }
}

const placas = (rutas: ResumenJornada[]) => rutas.map((r) => r.vehicle.plate).join(', ')

function Todas({ dia, rutas, volver }: Props) {
  const { jornadas, terminadas, fallidas, reintentar } = useJornadasAImprimir(rutas)
  // Pudo cancelarse entre la lista y el detalle.
  const hojas = jornadas.filter((j) => j.status !== 'CANCELLED')
  const { lista, vencida, marcar } = useEsperaDeMapas(hojas.map(claveDeMapa), terminadas)
  const sinHoja = fallidas.filter((r) => !jornadas.some((j) => j.id === r.id))
  const atrasadas = fallidas.filter((r) => !sinHoja.includes(r))
  const rotulo =
    hojas.length < rutas.length ? `Imprimir ${hojas.length} de ${rutas.length} hojas` : 'Imprimir'

  return (
    <main className="hojas">
      <BarraDeHoja volver={volver} lista={lista && hojas.length > 0} rotulo={rotulo} />
      {rutas.length === 0 && (
        <p className="hojas__estado">No hay rutas confirmadas para el {diaLargo(dia)}.</p>
      )}
      {sinHoja.length > 0 && (
        <Fallo texto={`Faltan las hojas de: ${placas(sinHoja)}.`} onReintentar={reintentar} />
      )}
      {atrasadas.length > 0 && (
        <Fallo
          texto={`No se pudieron actualizar: ${placas(atrasadas)}. Muestran los últimos datos.`}
          onReintentar={reintentar}
        />
      )}
      <div className="hojas__papel">
        {hojas.map((j) => (
          <Hoja key={j.id} jornada={j} vencida={vencida} onMapaCargado={marcar} />
        ))}
      </div>
    </main>
  )
}
