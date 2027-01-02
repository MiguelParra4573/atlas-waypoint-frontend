import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { enumerar } from '../../../shared/picoYPlaca'
import { FormModal } from '../../../shared/ui/FormModal'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { EntradaCarga } from '../../../shared/cargaTabular/EntradaCarga'
import {
  analizarCarga,
  MAXIMO_BYTES,
  MAXIMO_FILAS,
  plantillaCsv,
  type FilaCarga,
} from './analizarCarga'
import {
  cargarFeriados,
  CLAVE_FERIADOS,
  consultaFeriados,
  type ResultadoCarga,
  type SiExiste,
} from './feriadosApi'
import { anioPrincipal, aniosDe, avisoDeAnios, previsualizar } from './vistaPrevia'
import { VistaPreviaCarga } from './VistaPreviaCarga'
import { Boton } from '../../../shared/ui/Boton'

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const textoResultado = ({ created, updated, skipped }: ResultadoCarga) =>
  `Carga completa: ${contar(created, 'nuevo', 'nuevos')}, ` +
  `${contar(updated, 'actualizado', 'actualizados')}, ${contar(skipped, 'omitido', 'omitidos')}`

interface Rechazos {
  porFila: Record<number, string>
  general: string | null
}

const SIN_RECHAZOS: Rechazos = { porFila: {}, general: null }

/** Reparte los errores del servidor (`holidays[3].date`, índice desde 0) entre las filas enviadas. */
function leerRechazos(error: unknown, enviadas: FilaCarga[]): Rechazos {
  if (esApiError(error) && error.status === 409) {
    return {
      porFila: {},
      general:
        'Otro cambio coincidió con esta carga y no se guardó nada. Revisa y vuelve a guardar.',
    }
  }
  const { campos, general } = erroresDeFormulario(error)
  const porFila: Record<number, string> = {}
  const sueltos: string[] = []
  for (const [campo, mensaje] of Object.entries(campos)) {
    const indice = /^holidays\[(\d+)\]/.exec(campo)?.[1]
    const fila = indice === undefined ? undefined : enviadas[Number(indice)]
    if (fila) porFila[fila.numero] ??= mensaje
    else sueltos.push(mensaje)
  }
  return { porFila, general: general ?? (sueltos.join('. ') || null) }
}

interface Props {
  /** Año elegido en la pantalla. */
  anio: number
  onCerrar: () => void
  onGuardado: (mensaje: string, anio: number) => void
}

export function CargaMasivaModal({ anio, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [texto, setTexto] = useState('')
  /** `null` en el paso de entrada; con filas, en la vista previa. */
  const [filas, setFilas] = useState<FilaCarga[] | null>(null)
  const [errorTexto, setErrorTexto] = useState<string | null>(null)
  const [siExiste, setSiExiste] = useState<SiExiste>('SKIP')
  const [rechazos, setRechazos] = useState(SIN_RECHAZOS)
  const cuadro = useRef<HTMLTextAreaElement>(null)
  const encabezado = useRef<HTMLParagraphElement>(null)
  // Al cambiar de paso o quitar filas desaparece el control enfocado: el foco no debe perderse.
  const enfocar = useRef<'cuadro' | 'encabezado' | null>(null)
  useEffect(() => {
    if (enfocar.current === 'cuadro') cuadro.current?.focus()
    if (enfocar.current === 'encabezado') encabezado.current?.focus()
    enfocar.current = null
  })

  const anios = aniosDe(filas ?? [])
  const consultas = useQueries({ queries: anios.map(consultaFeriados) })
  const comprobando = consultas.some((c) => c.isPending)
  const fallidos = anios.filter((_, i) => consultas[i]?.isError && !consultas[i].data)
  const previa = previsualizar(
    filas ?? [],
    consultas.flatMap((c) => c.data ?? []),
    new Set(fallidos),
    rechazos.porFila,
  )
  const aviso = avisoDeAnios(anios, anio)
  const avisos = [
    ...(fallidos.length > 0
      ? [
          `No se pudo comprobar cuáles ya existen en ${enumerar(fallidos)}. ` +
            'Puedes guardar: el servidor lo resuelve según lo que elijas.',
        ]
      : []),
    ...(aviso ? [aviso] : []),
  ]

  const guardar = useMutation({
    mutationFn: (enviadas: FilaCarga[]) =>
      cargarFeriados(
        enviadas.map((f) => ({ date: f.fecha, name: f.nombre, kind: f.clase! })),
        siExiste,
      ),
    onSuccess: (resultado, enviadas) => {
      void cliente.invalidateQueries({ queryKey: CLAVE_FERIADOS })
      void cliente.invalidateQueries({ queryKey: CLAVE_AVISO_PICO })
      onGuardado(textoResultado(resultado), anioPrincipal(enviadas))
    },
    onError: (error, enviadas) => {
      setRechazos(leerRechazos(error, enviadas))
      // Tras un choque, lo que ya existe pudo cambiar.
      void cliente.invalidateQueries({ queryKey: CLAVE_FERIADOS })
      enfocar.current = 'encabezado'
    },
  })

  function revisar() {
    const analisis = analizarCarga(texto)
    setErrorTexto(analisis.error)
    if (analisis.error) return
    setFilas(analisis.filas)
    setRechazos(SIN_RECHAZOS)
    enfocar.current = 'encabezado'
  }

  function volver() {
    setFilas(null)
    enfocar.current = 'cuadro'
  }

  const enPrevia = filas !== null
  const bloqueado = comprobando || previa.length === 0 || previa.some((f) => f.estado === 'error')

  return (
    <FormModal
      abierto
      ancha
      seccion="Operación · Feriados"
      titulo="Carga masiva de feriados"
      textoGuardar={enPrevia ? 'Guardar' : 'Revisar'}
      iconoGuardar={enPrevia ? 'guardar' : 'revisar'}
      guardando={guardar.isPending}
      guardarDeshabilitado={enPrevia ? bloqueado : texto.trim() === ''}
      error={rechazos.general}
      acciones={
        enPrevia && (
          <Boton icono="volver" disabled={guardar.isPending} onClick={volver}>
            Volver
          </Boton>
        )
      }
      onCerrar={onCerrar}
      onGuardar={() => {
        if (!enPrevia) return revisar()
        setRechazos(SIN_RECHAZOS)
        guardar.mutate(previa)
      }}
    >
      {enPrevia ? (
        <VistaPreviaCarga
          filas={previa}
          comprobando={comprobando}
          avisos={avisos}
          siExiste={siExiste}
          onSiExiste={setSiExiste}
          onQuitarErrores={() => {
            const malas = new Set(previa.filter((f) => f.estado === 'error').map((f) => f.numero))
            setFilas(filas.filter((f) => !malas.has(f.numero)))
            setRechazos(SIN_RECHAZOS)
            enfocar.current = 'encabezado'
          }}
          encabezado={encabezado}
        />
      ) : (
        <EntradaCarga
          textos={{
            archivo: 'Archivo CSV',
            pegar: 'O pega las filas copiadas de Excel',
            ayudaPegar: `Columnas: fecha (día/mes/año), nombre y clase (Feriado o Suspensión; si falta, Feriado). La cabecera es opcional. Hasta ${MAXIMO_FILAS} filas.`,
          }}
          maximoBytes={MAXIMO_BYTES}
          plantilla={{ nombre: 'plantilla-feriados.csv', contenido: plantillaCsv(anio) }}
          texto={texto}
          error={errorTexto}
          cuadro={cuadro}
          onTexto={(nuevo) => {
            setTexto(nuevo)
            setErrorTexto(null)
          }}
        />
      )}
    </FormModal>
  )
}
