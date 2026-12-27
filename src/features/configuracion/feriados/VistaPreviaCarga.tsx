import type { Ref } from 'react'
import { diaSemana, fechaLegible } from '../../../shared/tiempo'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { etiquetaClaseFeriado } from '../../../shared/ui/etiquetas'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import type { SiExiste } from './feriadosApi'
import { resumen, type FilaPrevia } from './vistaPrevia'
import { Boton } from '../../../shared/ui/Boton'

function Estado({ fila }: { fila: FilaPrevia }) {
  if (fila.estado === 'error') {
    return (
      <>
        <span className="a-badge is-er">Error</span>
        <span className="carga__detalle">{fila.error}</span>
      </>
    )
  }
  if (fila.estado === 'sin-comprobar') return <span className="a-badge is-ne">Sin comprobar</span>
  if (fila.estado === 'nuevo') return <span className="a-badge is-ok">Nuevo</span>
  const { actual } = fila
  const difiere = actual && (actual.name !== fila.nombre || actual.kind !== fila.clase)
  return (
    <>
      <span className="a-badge is-wa">Ya existe</span>
      {difiere && (
        <span className="carga__detalle">
          Ahora: «{actual.name}» ({etiquetaClaseFeriado(actual.kind)})
        </span>
      )}
    </>
  )
}

const COLUMNAS: Columna<FilaPrevia>[] = [
  { id: 'fila', encabezado: 'Fila', celda: (f) => f.numero },
  {
    id: 'fecha',
    encabezado: 'Fecha',
    celda: (f) => (f.fechaValida ? fechaLegible(f.fecha) : f.fecha || '—'),
  },
  { id: 'dia', encabezado: 'Día', celda: (f) => (f.fechaValida ? diaSemana(f.fecha) : '—') },
  { id: 'nombre', encabezado: 'Nombre', celda: (f) => f.nombre || '—' },
  {
    id: 'clase',
    encabezado: 'Clase',
    celda: (f) => (f.clase ? etiquetaClaseFeriado(f.clase) : f.claseTexto),
  },
  { id: 'estado', encabezado: 'Estado', celda: (f) => <Estado fila={f} /> },
]

const OPCIONES: [SiExiste, string][] = [
  ['SKIP', 'Conservar las actuales'],
  ['UPDATE', 'Actualizar nombre y clase'],
]

interface Props {
  filas: FilaPrevia[]
  comprobando: boolean
  /** Avisos que no impiden guardar. */
  avisos: string[]
  siExiste: SiExiste
  onSiExiste: (valor: SiExiste) => void
  onQuitarErrores: () => void
  encabezado: Ref<HTMLParagraphElement>
}

/** Segundo paso: cómo quedaría cada fila antes de guardar. */
export function VistaPreviaCarga({
  filas,
  comprobando,
  avisos,
  siExiste,
  onSiExiste,
  onQuitarErrores,
  encabezado,
}: Props) {
  const erroneas = filas.filter((f) => f.estado === 'error')
  const conError = erroneas.length > 0
  // Solo cambia lo que se ve: las filas se envían en el orden en que se pegaron.
  const ordenadas = [...erroneas, ...filas.filter((f) => f.estado !== 'error')]
  // Si cambian las filas con error (rechazo del servidor, o se quitan), se vuelve a la primera.
  const pag = usePaginaEnPantalla(
    comprobando ? undefined : ordenadas,
    erroneas.map((f) => f.numero).join(),
  )
  const puedenExistir = filas.some((f) => f.estado === 'existe' || f.estado === 'sin-comprobar')
  return (
    <>
      <p ref={encabezado} tabIndex={-1} role="status" className="carga__resumen">
        {comprobando
          ? 'Comprobando cuáles ya existen…'
          : resumen(filas) || 'No queda ninguna fila: vuelve atrás para corregir.'}
      </p>
      {avisos.map((aviso) => (
        <p key={aviso} role="status" className="feriados__aviso carga__aviso is-wa">
          {aviso}
        </p>
      ))}
      {conError && (
        <div className="carga__errores">
          <p className="muted">
            Para guardar, corrige el texto o quita las filas con error. Se muestran primero.
          </p>
          <Boton icono="eliminar" tamano="alto" onClick={onQuitarErrores}>
            Quitar filas con error
          </Boton>
        </div>
      )}
      {puedenExistir && (
        <fieldset className="carga__opciones">
          <legend className="a-label">Para las que ya existen</legend>
          {OPCIONES.map(([valor, etiqueta]) => (
            <label key={valor} className="a-casilla">
              <input
                type="radio"
                name="si-existe"
                checked={siExiste === valor}
                onChange={() => onSiExiste(valor)}
              />
              {etiqueta}
            </label>
          ))}
        </fieldset>
      )}
      <div className="feriados__tabla" role="region" aria-label="Filas a cargar" tabIndex={0}>
        <DataTable
          etiqueta="Vista previa"
          columnas={COLUMNAS}
          filas={pag.visibles}
          clave={(f) => String(f.numero)}
          cargando={comprobando}
          vacio="No queda ninguna fila."
        />
      </div>
      <Paginador pagina={pag.pagina} total={pag.total} onCambio={pag.irA} />
    </>
  )
}
