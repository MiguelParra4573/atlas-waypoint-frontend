import { useRef, useState, type DragEvent, type Ref } from 'react'
import { Field } from '../ui/Field'
import { EnlaceBoton } from '../ui/Boton'
import { decodificar, esLibroExcel, EXPLICACION_XLSX } from './cargaTabular'
import './cargaTabular.css'

export interface TextosEntrada {
  /** Etiqueta del selector de archivo. */
  archivo: string
  /** Etiqueta del cuadro para pegar. */
  pegar: string
  /** Ayuda bajo el cuadro: columnas y límites de la pantalla. */
  ayudaPegar: string
}

interface Props {
  textos: TextosEntrada
  maximoBytes: number
  /** CSV de ejemplo que se descarga con el botón. */
  plantilla: { nombre: string; contenido: string }
  /** Problema del texto al intentar revisarlo. */
  error: string | null
  cuadro: Ref<HTMLTextAreaElement>
  texto: string
  onTexto: (texto: string) => void
}

/** Primer paso: elegir o soltar un `.csv`, o pegar las celdas copiadas de Excel. */
export function EntradaCarga({
  textos,
  maximoBytes,
  plantilla,
  error,
  cuadro,
  texto,
  onTexto,
}: Props) {
  const [archivo, setArchivo] = useState<{ leido?: string; error?: string }>({})
  const [encima, setEncima] = useState(false)
  // Si se elige otro archivo o se escribe mientras se lee, la lectura anterior ya no vale.
  const turno = useRef(0)

  async function leer(elegido: File) {
    const propio = ++turno.current
    if (elegido.size > maximoBytes) {
      // Un libro de Excel grande merece su explicación, no la del tamaño.
      const excel = esLibroExcel(elegido.name, new Uint8Array())
      setArchivo({
        error: excel ? EXPLICACION_XLSX : `El archivo supera los ${maximoBytes / 1000} kB`,
      })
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
        etiqueta={textos.archivo}
        error={archivo.error}
        ayuda={`Elígelo o arrástralo aquí. Máximo ${maximoBytes / 1000} kB.`}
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
      <Field etiqueta={textos.pegar} error={error} ayuda={textos.ayudaPegar}>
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
        download={plantilla.nombre}
        href={`data:text/csv;charset=utf-8,${encodeURIComponent(plantilla.contenido)}`}
      >
        Descargar plantilla
      </EnlaceBoton>
    </div>
  )
}
