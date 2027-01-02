import { useState, type Ref } from 'react'
import { EntradaCarga } from '../../../shared/cargaTabular/EntradaCarga'
import { hoyEnQuito, sumarDias } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { MAXIMO_BYTES, MAXIMO_FILAS, CAMPOS, NOMBRE_CAMPO } from './analizarPegado'

/** Tres filas de muestra para mañana, separadas como al copiar de Excel. */
function ejemplo(separador: string): string {
  const dia = sumarDias(hoyEnQuito(), 1).split('-').reverse().join('/')
  return [
    CAMPOS.map((c) => NOMBRE_CAMPO[c]),
    [dia, 'PBA-1234', 'PQ-001', 'María Pérez', 'Av. Amazonas N34-120', '12,5', '09:00', '12:00'],
    [dia, 'PBA-1234', 'PQ-002', 'Juan Andrade', 'Calle Guayaquil 456', '8', '', ''],
    [dia, 'PBB-5678', 'PQ-003', 'Tienda La Esquina', 'Av. 6 de Diciembre 789', '40', '', ''],
  ]
    .map((fila) => fila.join(separador))
    .join('\n')
}

interface Props {
  texto: string
  onTexto: (texto: string) => void
  error: string | null
  cuadro: Ref<HTMLTextAreaElement>
}

export function PasoPegar({ texto, onTexto, error, cuadro }: Props) {
  const [copia, setCopia] = useState('')
  const muestra = ejemplo('\t')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(muestra)
      setCopia('Ejemplo copiado: pégalo en el cuadro.')
    } catch {
      setCopia('No se pudo copiar: selecciona el ejemplo y cópialo.')
    }
  }

  return (
    <>
      <EntradaCarga
        textos={{
          archivo: 'Archivo CSV (opcional)',
          pegar: 'Pega las filas copiadas de Excel o escríbelas',
          ayudaPegar:
            'Columnas: Fecha (día/mes/año), Placa, Código, Destinatario, Dirección, Peso (kg) y, ' +
            'si hay horario, Desde y Hasta. Con encabezado pueden ir en otro orden. Al escribir, ' +
            `separa con punto y coma. Hasta ${MAXIMO_FILAS} filas.`,
        }}
        maximoBytes={MAXIMO_BYTES}
        plantilla={{
          nombre: 'plantilla-jornada.csv',
          contenido: `\uFEFF${ejemplo(';').replaceAll('\n', '\r\n')}\r\n`,
        }}
        texto={texto}
        onTexto={onTexto}
        error={error}
        cuadro={cuadro}
      />
      <details className="plan__ejemplo">
        <summary>Ver un ejemplo</summary>
        <pre tabIndex={0}>{muestra}</pre>
        <Boton icono="copiar" tamano="alto" onClick={() => void copiar()}>
          Copiar ejemplo
        </Boton>
        <span role="status" className="muted">
          {copia}
        </span>
      </details>
    </>
  )
}
