import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { Boton } from './Boton'
import { filtrar, indexar, palabrasDe, resaltar } from './buscarEnLista'
import './combobox.css'
import { aLaVista, MARGEN, SEPARACION, seguirMovimiento } from './flotante'
import { CLASE_ICONO } from './iconos'
import { refSalida } from './movimiento'
import './primitivas.css'
import { type Buscar, useBusqueda } from './useBusqueda'
import { useValorDiferido } from './useValorDiferido'

export interface Opcion<V extends string | number = string> {
  valor: V
  etiqueta: string
  /** Segunda línea, también se busca en ella. */
  detalle?: string | undefined
  deshabilitada?: boolean | undefined
}

interface PropsComunes<O> {
  /** Recibe la opción elegida, o `null` al limpiar. */
  alCambiar: (opcion: O | null) => void
  /** Los cuatro siguientes son los que entrega `Field`. */
  id?: string | undefined
  'aria-invalid'?: true | undefined
  'aria-describedby'?: string | undefined
  /** Solo hace falta fuera de un `Field`. */
  'aria-label'?: string | undefined
  /** Sin botón para limpiar. */
  requerido?: boolean | undefined
  deshabilitado?: boolean | undefined
  placeholder?: string | undefined
  textoVacio?: string | undefined
  /** Cuántos caracteres se pueden escribir. */
  largoMaximo?: number | undefined
  /** El foco salió de todo el control; sirve para `useErroresEnLinea`. */
  onBlur?: (() => void) | undefined
}

/** Con la lista ya cargada: se filtra aquí. */
interface PropsDeLista<O extends Opcion<string | number>> extends PropsComunes<O> {
  opciones: readonly O[]
  /** El `valor` de la opción elegida. */
  valor: O['valor'] | null
  cargando?: boolean | undefined
  /** No se pudo cargar la lista: se muestra dentro de ella, con Reintentar. */
  error?: string | null | undefined
  alReintentar?: (() => void) | undefined
  buscar?: undefined
}

/** Buscando en el servidor: filtra y ordena él. */
interface PropsDeBusqueda<O extends Opcion<string | number>> extends PropsComunes<O> {
  buscar: Buscar<O>
  /** La opción elegida entera: así se muestra su etiqueta sin haber buscado. */
  valor: O | null
  /** Con menos letras no se pide nada. Por omisión, 2. */
  minimoLetras?: number | undefined
  /** Qué decir cuando la búsqueda falla; por omisión, «No se pudo buscar.». */
  mensajeDeFallo?: ((error: unknown) => string) | undefined
  opciones?: undefined
}

export type ComboboxProps<O extends Opcion<string | number>> = PropsDeLista<O> | PropsDeBusqueda<O>

/** Cuántas opciones se pintan como mucho; el resto se alcanza escribiendo. */
const MAXIMO = 100
const ALTO_MAXIMO = 320
const ALTO_MINIMO = 96
const ANCHO_MINIMO = 240

/**
 * Pega la lista al campo: debajo si cabe y arriba si no, dentro de lo que se ve de la ventana (el
 * teclado del celular le quita una parte).
 */
function ubicar(campo: HTMLElement, panel: HTMLElement) {
  const r = campo.getBoundingClientRect()
  const vista = window.visualViewport
  const inicio = vista?.offsetTop ?? 0
  const borde = vista?.offsetLeft ?? 0
  const alto = vista?.height ?? window.innerHeight
  const ancho = vista?.width ?? window.innerWidth
  const anchoPanel = Math.min(Math.max(r.width, ANCHO_MINIMO), ancho - 2 * MARGEN)
  panel.style.width = `${anchoPanel}px`
  panel.style.left = `${Math.max(borde + MARGEN, Math.min(r.left, borde + ancho - anchoPanel - MARGEN))}px`

  const lista = panel.firstElementChild as HTMLElement
  // Con el alto ya limitado, `scrollHeight` sigue diciendo cuánto ocuparía entera.
  const entera = lista.scrollHeight + panel.offsetHeight - lista.offsetHeight
  const debajo = inicio + alto - r.bottom - SEPARACION - MARGEN
  const encima = r.top - inicio - SEPARACION - MARGEN
  const arriba = Math.min(entera, ALTO_MAXIMO) > debajo && encima > debajo
  const maximo = Math.max(ALTO_MINIMO, Math.min(ALTO_MAXIMO, arriba ? encima : debajo))
  panel.style.maxHeight = `${maximo}px`
  panel.style.top = `${arriba ? r.top - SEPARACION - panel.offsetHeight : r.bottom + SEPARACION}px`
}

function Resaltado({ texto, palabras }: { texto: string; palabras: string[] }) {
  let posicion = 0
  return resaltar(texto, palabras).map((tramo) => {
    const desde = posicion
    posicion += tramo.texto.length
    return tramo.marcado ? <mark key={desde}>{tramo.texto}</mark> : tramo.texto
  })
}

/** Dónde pintar la lista y cómo llamarla; `null` con la lista cerrada. */
interface Apertura {
  destino: Element
  nombre: string | undefined
}

/**
 * Lista con búsqueda, según el patrón «combobox» de WAI-ARIA: el foco no sale del campo y
 * `aria-activedescendant` señala la opción que Enter elegiría. Salir sin Enter no elige nada.
 */
export function Combobox<O extends Opcion<string | number>>(props: ComboboxProps<O>) {
  const {
    alCambiar,
    requerido = false,
    deshabilitado = false,
    placeholder,
    textoVacio = 'Sin resultados',
    onBlur,
  } = props
  const base = useId()
  const id = props.id ?? `${base}-campo`
  const idLista = `${base}-lista`
  const [apertura, setApertura] = useState<Apertura | null>(null)
  /** Lo escrito y todavía no elegido; `null` mientras el campo muestra la opción elegida. */
  const [texto, setTexto] = useState<string | null>(null)
  const [activo, setActivo] = useState<Opcion<string | number>['valor'] | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const recienAbierta = useRef(true)

  // Si se deshabilita estando abierta, se cierra: no debe reaparecer al habilitarse.
  if (deshabilitado && apertura) {
    setApertura(null)
    setTexto(null)
    setActivo(null)
  }
  const abierto = apertura !== null
  const escrito = texto
  const elegida = props.buscar
    ? props.valor
    : (props.opciones.find((o) => o.valor === props.valor) ?? null)
  const valor = props.buscar ? (props.valor?.valor ?? null) : props.valor

  // En el servidor solo se busca con la lista abierta y con letras suficientes.
  const consulta = props.buscar && abierto ? (escrito ?? '').trim() : null
  const minimo = props.buscar ? (props.minimoLetras ?? 2) : 0
  const faltanLetras = consulta !== null && consulta.length < minimo
  const busqueda = useBusqueda(props.buscar, faltanLetras ? null : consulta)

  const opciones = props.buscar ? null : props.opciones
  const indice = useMemo(
    () => (abierto && opciones ? indexar(opciones) : null),
    [abierto, opciones],
  )
  let filtradas: O[] = indice ? filtrar(indice, escrito ?? '') : [...busqueda.opciones]
  // Sin haber escrito, lo ya elegido está en la lista aunque la búsqueda no lo traiga.
  const sinBuscar = props.buscar && abierto && escrito === null
  if (sinBuscar && elegida && !filtradas.some((o) => o.valor === valor)) {
    filtradas = [elegida, ...filtradas]
  }
  const visibles = filtradas.slice(0, MAXIMO)
  // La elegida siempre está, aunque quede más allá del tope.
  const fuera = filtradas.findIndex((o) => o.valor === valor)
  if (fuera >= MAXIMO) visibles[MAXIMO - 1] = filtradas[fuera] as O

  const cargando = props.buscar ? busqueda.cargando : (props.cargando ?? false)
  // Al escribir queda señalada la primera coincidencia: Enter la elige sin pasar por las flechas.
  // Mientras se busca no, porque lo que se ve todavía es de lo escrito antes.
  const sugerir = activo === null && !cargando && (escrito ?? '').trim() !== ''
  const posActiva = visibles.findIndex((o) => (sugerir ? !o.deshabilitada : o.valor === activo))
  const posMarcada =
    posActiva >= 0 || escrito !== null ? posActiva : visibles.findIndex((o) => o.valor === valor)
  const palabras = palabrasDe(escrito ?? '')
  const limpiable = !requerido && !deshabilitado && valor !== null && valor !== ''
  let error = props.buscar ? null : props.error
  if (busqueda.fallo) {
    error = (props.buscar && props.mensajeDeFallo?.(busqueda.error)) || 'No se pudo buscar.'
  }
  const conError = Boolean(error)
  const alReintentar = props.buscar ? busqueda.reintentar : props.alReintentar

  let estado = ''
  if (faltanLetras) estado = `Escribe al menos ${minimo} letras para buscar.`
  else if (conError) estado = error ?? ''
  else if (cargando) estado = props.buscar ? 'Buscando…' : 'Cargando…'
  else if (filtradas.length === 0) estado = textoVacio
  else if (filtradas.length > visibles.length) {
    estado = `Mostrando ${visibles.length} de ${filtradas.length}. Escribe para ver más.`
  }

  // Lo que oye un lector de pantalla: con espera, para no interrumpir en cada tecla.
  let aviso = estado
  if (conError) aviso = `${estado} Pulsa Enter para reintentar.`
  else if (!cargando && !faltanLetras && filtradas.length > 0) {
    aviso = filtradas.length === 1 ? '1 resultado' : `${filtradas.length} resultados`
  }
  const anunciado = useValorDiferido(abierto ? aviso : '', 500)

  function abrir(enfocar?: 'primera' | 'ultima') {
    const control = campo.current
    if (!control || deshabilitado) return
    setApertura({
      // Dentro de una ventana se pinta en ella: sigue siendo parte del diálogo para todos.
      destino: control.closest('[role="dialog"], [role="alertdialog"]') ?? document.body,
      nombre: props['aria-label'] ?? control.labels?.[0]?.textContent.replace(/\s*\*$/, ''),
    })
    if (!enfocar) return setActivo(elegida?.valor ?? null)
    const posibles = (opciones ?? []).filter((o) => !o.deshabilitada)
    const extremo = posibles.slice(0, MAXIMO).at(enfocar === 'primera' ? 0 : -1)
    setActivo((elegida ?? extremo)?.valor ?? null)
  }

  const cerrar = useCallback(() => {
    setApertura(null)
    setTexto(null)
    setActivo(null)
  }, [])

  function elegir(opcion: O) {
    if (opcion.deshabilitada) return
    cerrar()
    alCambiar(opcion)
  }

  function mover(paso: 1 | -1) {
    const posibles = visibles.filter((o) => !o.deshabilitada)
    const actual = posibles.findIndex((o) => o === visibles[posActiva])
    const desde = actual < 0 && paso < 0 ? 0 : actual
    const siguiente = posibles.at((desde + paso) % posibles.length)
    if (siguiente) setActivo(siguiente.valor)
  }

  function alTeclear(e: KeyboardEvent) {
    // Mientras se compone un carácter (tildes muertas, IME), las teclas son del teclado.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault()
        const abajo = e.key === 'ArrowDown'
        if (e.altKey) {
          if (!abajo) cerrar()
          else if (!abierto) abrir()
        } else if (!abierto) abrir(abajo ? 'primera' : 'ultima')
        else mover(abajo ? 1 : -1)
        break
      }
      case 'Home':
      case 'End': {
        if (!abierto || e.shiftKey) break
        e.preventDefault()
        const posibles = visibles.filter((o) => !o.deshabilitada)
        setActivo(posibles.at(e.key === 'Home' ? 0 : -1)?.valor ?? null)
        break
      }
      case 'Enter': {
        if (!abierto) break
        // Con la lista abierta, Enter nunca envía el formulario.
        e.preventDefault()
        const opcion = visibles[posActiva]
        if (conError) alReintentar?.()
        else if (opcion) elegir(opcion)
        break
      }
      case 'Escape':
        if (!abierto) break
        // Este Escape es de la lista: no debe cerrar también la ventana que la contiene.
        e.preventDefault()
        e.stopPropagation()
        cerrar()
        break
      case 'Tab':
        cerrar()
    }
  }

  const esPropio = (nodo: Node | null) =>
    Boolean(raiz.current?.contains(nodo) || panel.current?.contains(nodo))

  function alSalir(e: FocusEvent) {
    if (esPropio(e.relatedTarget)) return
    cerrar()
    onBlur?.()
  }

  const etiqueta = elegida?.etiqueta ?? ''
  // Al cerrarse con el foco puesto, lo elegido queda seleccionado: lo que se escriba lo reemplaza
  // en lugar de añadirse detrás.
  useLayoutEffect(() => {
    const control = campo.current
    if (!abierto && control === document.activeElement && control?.value === etiqueta) {
      control.select()
    }
  }, [abierto, etiqueta])

  // Un clic fuera cierra, aunque el foco no se mueva (el velo de una ventana lo retiene).
  useEffect(() => {
    if (!abierto) return
    function alPulsar(e: Event) {
      const destino = e.target as Node
      if (!raiz.current?.contains(destino) && !panel.current?.contains(destino)) cerrar()
    }
    document.addEventListener('pointerdown', alPulsar, true)
    return () => document.removeEventListener('pointerdown', alPulsar, true)
  }, [abierto, cerrar])

  // En cada pintado: al filtrar cambia el alto, y con él dónde queda la lista si va arriba.
  useLayoutEffect(() => {
    if (abierto && campo.current && panel.current) ubicar(campo.current, panel.current)
  })

  useLayoutEffect(() => {
    if (!abierto) return
    return seguirMovimiento(
      () => {
        if (campo.current && panel.current) ubicar(campo.current, panel.current)
      },
      (e) => {
        if (!campo.current || !panel.current) return
        // Desplazar la propia lista no mueve el campo.
        if (e.target instanceof Node && panel.current.contains(e.target)) return
        if (aLaVista(campo.current)) ubicar(campo.current, panel.current)
        else cerrar()
      },
    )
  }, [abierto, cerrar])

  // Deja a la vista la opción marcada, moviendo solo la lista y no la página.
  useLayoutEffect(() => {
    const caja = lista.current
    if (!abierto || !caja) {
      recienAbierta.current = true
      return
    }
    const opcion = caja.children[posMarcada] as HTMLElement | undefined
    if (!opcion) {
      if (escrito !== null) caja.scrollTop = 0
    } else {
      const { offsetTop: arriba, offsetHeight: alto } = opcion
      if (recienAbierta.current) caja.scrollTop = arriba - (caja.clientHeight - alto) / 2
      else if (arriba < caja.scrollTop) caja.scrollTop = arriba
      else if (arriba + alto > caja.scrollTop + caja.clientHeight) {
        caja.scrollTop = arriba + alto - caja.clientHeight
      }
    }
    recienAbierta.current = false
  }, [abierto, posMarcada, escrito])

  return (
    <div
      ref={raiz}
      className={limpiable ? 'combobox combobox--limpiable' : 'combobox'}
      onBlur={alSalir}
    >
      <input
        ref={campo}
        id={id}
        type="text"
        role="combobox"
        className="a-input"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-label={props['aria-label']}
        aria-invalid={props['aria-invalid']}
        aria-describedby={props['aria-describedby']}
        aria-required={requerido || undefined}
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        aria-activedescendant={
          abierto && !conError && posActiva >= 0 ? `${idLista}-${posActiva}` : undefined
        }
        disabled={deshabilitado}
        placeholder={cargando && !props.buscar ? 'Cargando…' : placeholder}
        maxLength={props.largoMaximo}
        value={escrito ?? etiqueta}
        onChange={(e) => {
          if (!abierto) abrir()
          setTexto(e.target.value)
          setActivo(null)
        }}
        // Con lo elegido seleccionado, escribir lo reemplaza.
        onFocus={(e) => e.target.select()}
        onClick={(e) => {
          if (!abierto) abrir()
          if (escrito === null) e.currentTarget.select()
        }}
        onKeyDown={alTeclear}
      />
      <span className="combobox__botones">
        {limpiable && (
          <button
            type="button"
            className="combobox__boton"
            aria-label="Limpiar selección"
            title="Limpiar selección"
            // Safari no enfoca los botones: sin esto, el foco «saldría» del control un instante.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              // Antes del cambio: el botón desaparece y se llevaría el foco.
              campo.current?.focus()
              cerrar()
              alCambiar(null)
            }}
          >
            <span className={`i ${CLASE_ICONO.limpiar}`} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="combobox__boton"
          tabIndex={-1}
          aria-label="Mostrar opciones"
          aria-expanded={abierto}
          aria-controls={abierto ? idLista : undefined}
          disabled={deshabilitado}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            campo.current?.focus()
            if (abierto) cerrar()
            else abrir()
          }}
        >
          <span className={`i ${CLASE_ICONO.desplegar}`} aria-hidden="true" />
        </button>
      </span>
      <span role="status" className="sr">
        {abierto ? anunciado : ''}
      </span>
      {abierto &&
        createPortal(
          <div ref={refSalida}>
            {/* Pulsar en la lista (o en su barra de desplazamiento) no saca el foco del campo. */}
            <div ref={panel} className="combobox__panel" onMouseDown={(e) => e.preventDefault()}>
              <div
                ref={lista}
                id={idLista}
                role="listbox"
                className="combobox__lista"
                aria-label={apertura.nombre}
                // Sin esto, el navegador haría enfocable con Tab una lista que se desplaza.
                tabIndex={-1}
              >
                {!conError &&
                  visibles.map((o, i) => (
                    <div
                      key={o.valor}
                      id={`${idLista}-${i}`}
                      role="option"
                      className="combobox__opcion"
                      aria-selected={o.valor === valor}
                      aria-disabled={o.deshabilitada || undefined}
                      data-activa={i === posActiva || undefined}
                      onClick={() => elegir(o)}
                    >
                      <span className="combobox__texto">
                        <span>
                          <Resaltado texto={o.etiqueta} palabras={palabras} />
                        </span>
                        {o.detalle && (
                          <span className="combobox__detalle">
                            <Resaltado texto={o.detalle} palabras={palabras} />
                          </span>
                        )}
                      </span>
                      {o.valor === valor && (
                        <span className={`i ${CLASE_ICONO.seleccionada}`} aria-hidden="true" />
                      )}
                    </div>
                  ))}
              </div>
              {estado && (
                <div className="combobox__estado">
                  <span>{estado}</span>
                  {conError && alReintentar && (
                    <Boton icono="reintentar" tamano="sm" tabIndex={-1} onClick={alReintentar}>
                      Reintentar
                    </Boton>
                  )}
                </div>
              )}
            </div>
          </div>,
          apertura.destino,
        )}
    </div>
  )
}
