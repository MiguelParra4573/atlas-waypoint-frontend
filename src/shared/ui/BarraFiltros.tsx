import { useId, useRef, useState } from 'react'
import { Boton } from './Boton'
import { Field, Select } from './Field'
import { SI, type Filtro } from './filtros'
import './filtros.css'
import { CLASE_ICONO } from './iconos'
import { CONSULTA_CELULAR, useCoincide } from './medios'
import { Modal } from './Modal'
import './primitivas.css'
import type { Filtrado } from './useFiltros'

/** La fecha se escribe por partes: con el año a medias todavía no se busca. */
function CampoFecha({
  etiqueta,
  valor,
  error,
  alCambiar,
}: {
  etiqueta: string
  valor: string
  error?: string | undefined
  alCambiar: (valor: string | null) => void
}) {
  const [texto, setTexto] = useState(valor)
  const [visto, setVisto] = useState(valor)
  if (valor !== visto) {
    setVisto(valor)
    setTexto(valor)
  }
  return (
    <Field etiqueta={etiqueta} error={error}>
      {(campo) => (
        <input
          {...campo}
          type="date"
          className="a-input"
          value={texto}
          onChange={(e) => {
            const nuevo = e.target.value
            setTexto(nuevo)
            if (nuevo === '' || nuevo >= '2000') alCambiar(nuevo || null)
          }}
        />
      )}
    </Field>
  )
}

function Control<P extends string>({
  filtro,
  filtrado,
}: {
  filtro: Exclude<Filtro<P>, { tipo: 'busqueda' }>
  filtrado: Filtrado<P>
}) {
  const { valores, fechas, errores, cambiar } = filtrado
  const poner = (param: P, valor: string | null) =>
    cambiar({ [param]: valor } as Partial<Record<P, string | null>>)

  switch (filtro.tipo) {
    case 'opciones': {
      const valor = valores[filtro.param] ?? ''
      const sobra = valor !== '' && !filtro.opciones.some((o) => o.valor === valor)
      return (
        <Field etiqueta={filtro.etiqueta}>
          {(campo) => (
            <Select {...campo} value={valor} onChange={(e) => poner(filtro.param, e.target.value)}>
              <option value="">{filtro.sinFiltro ?? 'Todos'}</option>
              {/* Mientras llega la lista, lo que pide la dirección no desaparece del campo. */}
              {sobra && <option value={valor}>{valor}</option>}
              {filtro.opciones.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.etiqueta}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )
    }
    case 'lista':
      return (
        <Field etiqueta={filtro.etiqueta}>
          {(campo) =>
            filtro.control({
              ...campo,
              valor: valores[filtro.param],
              alCambiar: (valor) => poner(filtro.param, valor),
            })
          }
        </Field>
      )
    case 'rango':
      return (
        <fieldset className="filtros__rango">
          <legend className="a-label">{filtro.etiqueta}</legend>
          <CampoFecha
            etiqueta="Desde"
            valor={fechas[filtro.desde] ?? ''}
            alCambiar={(v) => poner(filtro.desde, v)}
          />
          <CampoFecha
            etiqueta="Hasta"
            valor={fechas[filtro.hasta] ?? ''}
            error={errores[filtro.desde]}
            alCambiar={(v) => poner(filtro.hasta, v)}
          />
        </fieldset>
      )
    case 'siNo':
      return (
        <label className="a-casilla filtros__casilla">
          <input
            type="checkbox"
            checked={valores[filtro.param] === SI}
            onChange={(e) => poner(filtro.param, e.target.checked ? SI : null)}
          />
          {filtro.etiqueta}
        </label>
      )
  }
}

interface Props<P extends string> {
  filtrado: Filtrado<P>
  /** Nombre accesible de la barra, p. ej. "Filtrar alertas". */
  etiqueta: string
  /** Cuántos resultados hay; `undefined` mientras no se sabe. */
  resultados?: number | undefined
  /** Cómo se cuentan: `['vehículo', 'vehículos']`. */
  unidad: readonly [uno: string, varios: string]
}

/**
 * La barra de filtros de todas las pantallas: la búsqueda y los filtros principales a la vista, el
 * resto en «Más filtros», y debajo los resultados con lo que está puesto. En el celular los filtros
 * se abren en un panel.
 */
export function BarraFiltros<P extends string>({
  filtrado,
  etiqueta,
  resultados,
  unidad,
}: Props<P>) {
  const celular = useCoincide(CONSULTA_CELULAR)
  const [abierto, setAbierto] = useState(false)
  const idMas = useId()
  const barra = useRef<HTMLDivElement>(null)
  const { definicion, hayFiltros, texto, escribir, cambiar, limpiar } = filtrado
  const aplicados = filtrado.aplicados.filter((a) => !a.propio)

  const busqueda = definicion.find((f) => f.tipo === 'busqueda')
  const controles = definicion.filter((f) => f.tipo !== 'busqueda').filter((f) => !f.propio)
  const principales = controles.filter((f) => !f.secundario)
  const secundarios = controles.filter((f) => f.secundario)
  const enMas = aplicados.filter((a) => a.secundario).length
  const cuenta =
    resultados === undefined ? '' : `${resultados} ${resultados === 1 ? unidad[0] : unidad[1]}`

  const pintar = (lista: typeof controles) =>
    lista.map((f) => (
      <Control key={f.tipo === 'rango' ? f.desde : f.param} filtro={f} filtrado={filtrado} />
    ))

  /** Antes de quitar el botón pulsado, el foco pasa a uno que se queda. */
  const salvarFoco = (boton: HTMLElement) => {
    const vecino = boton.parentElement?.nextElementSibling ?? boton.parentElement?.previousSibling
    const destino = (vecino as HTMLElement | null | undefined)?.querySelector('button')
    ;(destino ?? barra.current)?.focus()
  }

  const boton = (nombre: string, puestos: number) => (
    <Boton
      icono="filtros"
      tamano="alto"
      aria-expanded={abierto}
      aria-controls={abierto && !celular ? idMas : undefined}
      aria-haspopup={celular ? 'dialog' : undefined}
      onClick={() => setAbierto(!abierto)}
    >
      {puestos > 0 ? `${nombre} (${puestos})` : nombre}
    </Boton>
  )

  return (
    <div ref={barra} className="filtros" role="search" aria-label={etiqueta} tabIndex={-1}>
      <div className="filtros__fila">
        {busqueda && (
          <div className="a-search filtros__busqueda">
            <span className="i i-20 i-search" aria-hidden="true" />
            <input
              className="a-input"
              type="search"
              aria-label={busqueda.etiqueta}
              placeholder={busqueda.placeholder ?? busqueda.etiqueta}
              value={texto}
              onChange={(e) => escribir(e.target.value)}
            />
          </div>
        )}
        {celular && controles.length > 0 && boton('Filtros', aplicados.length)}
        {!celular && pintar(principales)}
        {!celular && secundarios.length > 0 && boton('Más filtros', enMas)}
      </div>

      {!celular && abierto && secundarios.length > 0 && (
        <div id={idMas} className="filtros__fila filtros__mas">
          {pintar(secundarios)}
        </div>
      )}

      <div className="filtros__resumen">
        <p className="filtros__cuenta num" aria-live="polite" aria-atomic="true">
          {cuenta}
        </p>
        {aplicados.length > 0 && (
          <ul className="filtros__aplicados" aria-label="Filtros aplicados">
            {aplicados.map((a) => (
              <li key={a.params.join()}>
                <button
                  type="button"
                  className="a-chip filtros__chip"
                  aria-label={`Quitar filtro ${a.texto}`}
                  onClick={(e) => {
                    salvarFoco(e.currentTarget)
                    cambiar(
                      Object.fromEntries(a.params.map((p) => [p, null])) as Partial<
                        Record<P, null>
                      >,
                    )
                  }}
                >
                  <span className="filtros__chip-texto">{a.texto}</span>
                  <span className={`i ${CLASE_ICONO.limpiar}`} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {hayFiltros && (
          <Boton
            icono="limpiar"
            onClick={() => {
              barra.current?.focus()
              limpiar()
            }}
          >
            Limpiar todo
          </Boton>
        )}
      </div>

      {celular && (
        <Modal abierto={abierto} titulo="Filtros" onCerrar={() => setAbierto(false)}>
          <div className="modal__cuerpo filtros__panel">{pintar(controles)}</div>
          <div className="modal__pie">
            {hayFiltros && (
              <Boton
                icono="limpiar"
                tamano="alto"
                onClick={(e) => {
                  // El botón desaparece: el foco se queda en el panel.
                  e.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus()
                  limpiar()
                }}
              >
                Limpiar todo
              </Boton>
            )}
            <Boton
              icono="confirmar"
              variante="primaria"
              tamano="alto"
              onClick={() => setAbierto(false)}
            >
              {cuenta ? `Ver ${cuenta}` : 'Ver resultados'}
            </Boton>
          </div>
        </Modal>
      )}
    </div>
  )
}
