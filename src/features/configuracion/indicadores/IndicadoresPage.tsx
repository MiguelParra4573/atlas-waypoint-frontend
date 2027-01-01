import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  CLAVE_INDICADORES,
  guardarIndicadores,
  useIndicadores,
  type AjusteIndicador,
} from '../../../shared/indicadores/api'
import { INDICADORES } from '../../../shared/indicadores/catalogo'
import { Boton } from '../../../shared/ui/Boton'
import { Field } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { aAjuste, aBorrador, errorDeMeta, filtrarMeta, mover, type Borrador } from './borrador'
import './indicadores.css'

const SUBTITULO =
  'Qué indicadores se ven en la Torre, en qué orden y con qué meta. Vale para todos los usuarios.'

function Fila({
  ajuste,
  puesto,
  total,
  onCambiar,
  onMover,
}: {
  ajuste: Borrador
  puesto: number
  total: number
  onCambiar: (cambio: Partial<Borrador>) => void
  onMover: (paso: -1 | 1) => void
}) {
  const { titulo, descripcion, unidad, meta } = INDICADORES[ajuste.code]
  const sentido = meta === 'minimo' ? 'Meta mínima' : 'Meta máxima'
  return (
    <li className={`indic${ajuste.visible ? '' : ' indic--oculto'}`}>
      <div className="indic__orden">
        {([-1, 1] as const).map((paso) => (
          <button
            key={paso}
            type="button"
            className="a-icon-btn"
            aria-label={`${paso === -1 ? 'Subir' : 'Bajar'} ${titulo}`}
            // No `disabled`: al llegar al borde el botón perdería el foco.
            aria-disabled={paso === -1 ? puesto === 0 : puesto === total - 1}
            onClick={() => onMover(paso)}
          >
            <span className={`i ${paso === -1 ? 'i-up' : 'i-down'}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      <label className="indic__nombre">
        <input
          type="checkbox"
          checked={ajuste.visible}
          onChange={(e) => onCambiar({ visible: e.target.checked })}
        />
        <span>
          <strong>{titulo}</strong>
          <span className="muted">{descripcion}</span>
        </span>
      </label>
      <Field
        etiqueta={`${sentido}${unidad && ` (${unidad})`}`}
        ancho="corto"
        error={errorDeMeta(ajuste)}
      >
        {(p) => (
          <InputFiltrado
            {...p}
            aria-label={`${sentido} de ${titulo}${unidad && ` (${unidad})`}`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="Sin meta"
            value={ajuste.meta}
            filtrar={filtrarMeta}
            onValor={(valor) => onCambiar({ meta: valor })}
          />
        )}
      </Field>
    </li>
  )
}

function Editor({ guardados }: { guardados: AjusteIndicador[] }) {
  const { avisar } = useToast()
  const cliente = useQueryClient()
  const inicial = guardados.map(aBorrador)
  const [lista, setLista] = useState(inicial)
  const [anuncio, setAnuncio] = useState('')
  const guardar = useMutation({
    mutationFn: () => guardarIndicadores(lista.map(aAjuste)),
    onSuccess: (nuevos) => {
      cliente.setQueryData(CLAVE_INDICADORES, nuevos)
      setLista(nuevos.map(aBorrador))
      avisar('Indicadores guardados')
    },
    onError: (e) => avisar(e.message, 'error'),
  })
  const cambios = JSON.stringify(lista) !== JSON.stringify(inicial)
  const ninguno = lista.every((a) => !a.visible)
  const conError = ninguno || lista.some((a) => errorDeMeta(a) !== null)

  function reordenar(desde: number, paso: -1 | 1) {
    const nueva = mover(lista, desde, paso)
    if (nueva === lista) return
    setLista(nueva)
    const { titulo } = INDICADORES[lista[desde]!.code]
    setAnuncio(`${titulo}: puesto ${desde + paso + 1} de ${lista.length}`)
  }

  return (
    <form
      className="indics__form"
      onSubmit={(e) => {
        e.preventDefault()
        if (cambios && !conError && !guardar.isPending) guardar.mutate()
      }}
    >
      <ol className="indics">
        {lista.map((a, i) => (
          <Fila
            key={a.code}
            ajuste={a}
            puesto={i}
            total={lista.length}
            onCambiar={(cambio) =>
              setLista((l) => l.map((x) => (x.code === a.code ? { ...x, ...cambio } : x)))
            }
            onMover={(paso) => reordenar(i, paso)}
          />
        ))}
      </ol>
      <p className="sr" role="status">
        {anuncio}
      </p>
      <p className="muted">
        El color sale de la meta: verde en meta, amarillo a menos del 10 % de incumplirla y rojo
        fuera de ella. Sin meta, el indicador se ve sin color.
      </p>
      {ninguno && (
        <p role="alert" className="a-field__error">
          Deja visible al menos un indicador.
        </p>
      )}
      <div className="indics__acciones">
        <Boton
          icono="deshacer"
          disabled={!cambios || guardar.isPending}
          onClick={() => setLista(inicial)}
        >
          Descartar
        </Boton>
        <Boton
          type="submit"
          icono="guardar"
          variante="primaria"
          disabled={!cambios || conError || guardar.isPending}
        >
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </Boton>
      </div>
    </form>
  )
}

export function IndicadoresPage() {
  const consulta = useIndicadores()
  return (
    <PaginaConfiguracion subtitulo={SUBTITULO}>
      {consulta.data ? (
        <Editor guardados={consulta.data} />
      ) : consulta.isError ? (
        <div>
          <p role="alert">No se pudieron cargar los indicadores.</p>
          <Boton icono="reintentar" onClick={() => void consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <p role="status">Cargando…</p>
      )}
    </PaginaConfiguracion>
  )
}
