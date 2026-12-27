import { useRef, useState, type DragEvent, type Ref } from 'react'
import { Field } from '../../../shared/ui/Field'
import {
  decodificar,
  esLibroExcel,
  EXPLICACION_XLSX,
  MAXIMO_BYTES,
  MAXIMO_FILAS,
  plantillaCsv,
} from './analizarCarga'
import { EnlaceBoton } from '../../../shared/ui/Boton'

interface Props {
  anio: number
  texto: string
  /** Problema del texto al intentar revisarlo. */
  error: string | null
  cuadro: Ref<HTMLTextAreaElement>
  onTexto: (texto: string) => void
}

/** Primer paso: elegir o soltar un `.csv`, o pegar las celdas copiadas de Excel. */
export function EntradaCarga({ anio, texto, error, cuadro, onTexto }: Props) {
  const [archivo, setArchivo] = useState<{ leido?: string; error?: string }>({})
  const [encima, setEncima] = useState(false)
  // Si se elige otro archivo o se escribe mientras se lee, la lectura anterior ya no vale.
  const turno = useRef(0)

  async function leer(elegido: File) {
    const propio = ++turno.current
    if (elegido.size > MAXIMO_BYTES) {
      // Un libro de Excel grande merece su explicación, no la del tamaño.
      const excel = esLibroExcel(elegido.name, new Uint8Array())
      setArchivo({ error: excel ? EXPLICACION_XLSX : 'El archivo supera los 200 kB' })
      return
    }
    try {
      const bytes = new Uint8Array(await elegido.arrayBuffer())
      if (propio !== turno.current) return
      if (esLibroExcel(elegido.name, bytes)) {
        setArchivo({ error: EXPLICACION_XLSX })
        return
      }
      onTexto(decodificar(bytes))
      setArchivo({ leido: elegido.name })
    } catch {
      setArchivo({ error: 'No se pudo leer el archivo' })
    }
  }

  function alArrastrar(e: DragEvent) {
    // Sin esto, el navegador abre el archivo soltado y se pierde la ventana.
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setEncima(e.type === 'dragover')
    const soltado = e.type === 'drop' ? e.dataTransfer.files[0] : undefined
    if (soltado) void leer(soltado)
  }

  return (
    <div
      className={encima ? 'carga carga--encima' : 'carga'}
      onDragOver={alArrastrar}
      onDragLeave={alArrastrar}
      onDrop={alArrastrar}
    >
      <Field
        etiqueta="Archivo CSV"
        error={archivo.error}
        ayuda="Elígelo o arrástralo aquí. Máximo 200 kB."
      >
        {(p) => (
          <input
            {...p}
            type="file"
            className="carga__archivo"
            accept=".csv,.txt,.xlsx,.xls,text/csv"
            onChange={(e) => {
              const elegido = e.target.files?.[0]
              // Permite volver a elegir el mismo archivo después de corregirlo.
              e.target.value = ''
              if (elegido) void leer(elegido)
            }}
          />
        )}
      </Field>
      <p role="status" className="muted">
        {archivo.leido ? `Archivo «${archivo.leido}» leído. Revisa su contenido abajo.` : ''}
      </p>
      <Field
        etiqueta="O pega las filas copiadas de Excel"
        error={error}
        ayuda={`Columnas: fecha (día/mes/año), nombre y clase (Feriado o Suspensión; si falta, Feriado). La cabecera es opcional. Hasta ${MAXIMO_FILAS} filas.`}
      >
        {(p) => (
          <textarea
            {...p}
            ref={cuadro}
            className="a-input carga__pegar"
            rows={8}
            wrap="off"
            spellCheck={false}
            value={texto}
            onChange={(e) => {
              turno.current++
              setArchivo({})
              onTexto(e.target.value)
            }}
          />
        )}
      </Field>
      <EnlaceBoton
        icono="descargar"
        tamano="alto"
        className="carga__plantilla"
        download="plantilla-feriados.csv"
        href={`data:text/csv;charset=utf-8,${encodeURIComponent(plantillaCsv(anio))}`}
      >
        Descargar plantilla
      </EnlaceBoton>
    </div>
  )
}
