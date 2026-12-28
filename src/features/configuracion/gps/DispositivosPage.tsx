import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import { useToast } from '../../../shared/ui/useToast'
import { Paginador } from '../../../shared/ui/Paginador'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { useAhora } from '../../flota/useAhora'
import { useVehiculos } from '../vehiculos/vehiculosQueries'
import { AsignarDispositivoPanel } from './AsignarDispositivoPanel'
import { CeldaSenal } from './CeldaSenal'
import { filtrarDispositivos, filtrosDeDispositivos } from './filtrosDispositivos'
import { ConexionDispositivo } from './ConexionDispositivo'
import { DispositivoPanel } from './DispositivoPanel'
import {
  CLAVE_GPS,
  cambiarActivoDispositivo,
  liberarDispositivo,
  listarDispositivos,
  type Dispositivo,
} from './gpsApi'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useListaPaginada } from '../../../shared/ui/usePaginaDeFiltros'
import { Boton } from '../../../shared/ui/Boton'
import type { NombreIcono } from '../../../shared/ui/iconos'

/** Cada cuánto se vuelve a pedir la lista y cada cuánto se recalcula «hace…». */
const REFRESCO_SENAL_MS = 15_000
const RELOJ_MS = 5_000

interface Accion {
  tipo: 'baja' | 'reactivar' | 'liberar'
  d: Dispositivo
}

interface Acciones {
  ahora: number
  placa: (id: string) => string
  onEditar: (d: Dispositivo) => void
  onAsignar: (d: Dispositivo) => void
  onConectar: (d: Dispositivo) => void
  onConfirmar: (a: Accion) => void
}

function boton(etiqueta: string, icono: NombreIcono, d: Dispositivo, onClick: () => void) {
  return (
    <Boton icono={icono} tamano="sm" aria-label={`${etiqueta} ${d.imei}`} onClick={onClick}>
      {etiqueta}
    </Boton>
  )
}

function columnasGps({
  ahora,
  placa,
  onEditar,
  onAsignar,
  onConectar,
  onConfirmar,
}: Acciones): Columna<Dispositivo>[] {
  return [
    { id: 'imei', encabezado: 'IMEI', celda: (d) => <strong>{d.imei}</strong> },
    {
      id: 'modelo',
      encabezado: 'Modelo',
      celda: (d) => (
        <>
          {d.model}
          <span className="gps__sub">
            {d.tieneToken ? 'Con dirección de celular' : 'Sin dirección de celular'}
          </span>
        </>
      ),
    },
    {
      id: 'vehiculo',
      encabezado: 'Vehículo',
      sinCorte: true,
      celda: (d) => (d.vehicleId ? placa(d.vehicleId) : 'Sin asignar'),
    },
    {
      id: 'senal',
      encabezado: 'Última señal',
      celda: (d) => <CeldaSenal estado={d} ahora={ahora} />,
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (d) => (
        <span className={`a-badge ${d.active ? 'is-ok' : 'is-ne'}`}>
          {d.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (d) => (
        <span className="cfgacciones">
          {boton('Editar', 'editar', d, () => onEditar(d))}
          {d.active && boton('Conectar dispositivo', 'conectar', d, () => onConectar(d))}
          {d.active &&
            (d.vehicleId
              ? boton('Liberar', 'liberar', d, () => onConfirmar({ tipo: 'liberar', d }))
              : boton('Asignar', 'asignar', d, () => onAsignar(d)))}
          {d.active
            ? boton('Dar de baja', 'darDeBaja', d, () => onConfirmar({ tipo: 'baja', d }))
            : boton('Reactivar', 'reintentar', d, () => onConfirmar({ tipo: 'reactivar', d }))}
        </span>
      ),
    },
  ]
}

const TEXTOS = {
  baja: {
    titulo: 'Dar de baja el dispositivo',
    boton: 'Dar de baja',
    icono: 'darDeBaja' as const,
    hecho: 'dado de baja',
    mensaje: (d: Dispositivo) =>
      `El dispositivo ${d.imei} quedará inactivo${d.vehicleId ? ' y se liberará su vehículo' : ''}.`,
  },
  reactivar: {
    titulo: 'Reactivar el dispositivo',
    boton: 'Reactivar',
    icono: 'reintentar' as const,
    hecho: 'reactivado',
    mensaje: (d: Dispositivo) => `El dispositivo ${d.imei} volverá a poder asignarse.`,
  },
  liberar: {
    titulo: 'Liberar el dispositivo',
    boton: 'Liberar',
    icono: 'liberar' as const,
    hecho: 'liberado',
    mensaje: (d: Dispositivo) => `El dispositivo ${d.imei} dejará de estar asignado a su vehículo.`,
  },
}

export function DispositivosPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const consulta = useQuery({
    queryKey: CLAVE_GPS,
    queryFn: listarDispositivos,
    refetchInterval: REFRESCO_SENAL_MS,
  })
  const ahora = useAhora(RELOJ_MS)
  const vehiculosConsulta = useVehiculos()
  const [editando, setEditando] = useState<Dispositivo | null | undefined>(undefined)
  const [asignando, setAsignando] = useState<Dispositivo | null>(null)
  const [accion, setAccion] = useState<Accion | null>(null)
  const [conectandoId, setConectandoId] = useState<string | null>(null)

  const dispositivos = useMemo(() => consulta.data ?? [], [consulta.data])
  const vehiculos = useMemo(() => vehiculosConsulta.data ?? [], [vehiculosConsulta.data])
  const placaDe = (d: Dispositivo) =>
    d.vehicleId ? (vehiculos.find((v) => v.id === d.vehicleId)?.plate ?? null) : null
  const vista = useFiltros(filtrosDeDispositivos(dispositivos))
  const filtrados = filtrarDispositivos(dispositivos, vista.valores, placaDe, ahora)
  const pag = useListaPaginada(vista, consulta.data && filtrados)
  const conectando = dispositivos.find((d) => d.id === conectandoId)
  const placa = (id: string) => vehiculos.find((v) => v.id === id)?.plate ?? id.slice(0, 8)

  const ejecutar = useMutation({
    mutationFn: ({ tipo, d }: Accion) =>
      tipo === 'liberar'
        ? liberarDispositivo(d.id)
        : cambiarActivoDispositivo(d.id, tipo === 'reactivar').then(() => undefined),
    onSuccess: async (_r, { tipo, d }) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_GPS })
      avisar(`Dispositivo ${d.imei} ${TEXTOS[tipo].hecho}`)
      setAccion(null)
    },
    onError: (e) => {
      avisar(erroresDeFormulario(e).general ?? 'No se pudo completar la acción', 'error')
      setAccion(null)
    },
  })

  async function copiar(etiqueta: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      avisar(`${etiqueta} copiado`)
    } catch {
      avisar('No se pudo copiar; selecciónalo y cópialo a mano', 'error')
    }
  }

  const textos = accion ? TEXTOS[accion.tipo] : null

  return (
    <PaginaConfiguracion
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nuevo dispositivo
        </Boton>
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar dispositivos GPS"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['dispositivo', 'dispositivos']}
      />
      {consulta.isError && !consulta.data ? (
        <p role="alert">No se pudieron cargar los dispositivos GPS.</p>
      ) : consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún dispositivo coincide con los filtros"
        >
          <p className="a-h2">No hay dispositivos GPS activos</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Dispositivos GPS"
          columnas={columnasGps({
            ahora,
            placa,
            onEditar: setEditando,
            onAsignar: setAsignando,
            onConectar: (d) => setConectandoId(d.id),
            onConfirmar: setAccion,
          })}
          filas={pag.visibles}
          clave={(d) => d.id}
          cargando={consulta.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={pag.total} onCambio={pag.irA} />
      {conectando && (
        <ConexionDispositivo
          key={conectando.id}
          dispositivo={conectando}
          onCopiar={(e, t) => void copiar(e, t)}
          onCerrar={() => setConectandoId(null)}
        />
      )}
      {editando !== undefined && (
        <DispositivoPanel
          key={editando?.id ?? 'nuevo'}
          dispositivo={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      {asignando && (
        <AsignarDispositivoPanel
          key={asignando.id}
          dispositivo={asignando}
          onCerrar={() => setAsignando(null)}
          onGuardado={(mensaje) => {
            setAsignando(null)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={accion !== null}
        titulo={textos?.titulo ?? ''}
        mensaje={accion && textos ? textos.mensaje(accion.d) : ''}
        textoConfirmar={textos?.boton ?? ''}
        iconoConfirmar={textos?.icono ?? 'confirmar'}
        peligro={accion?.tipo === 'baja'}
        procesando={ejecutar.isPending}
        onConfirmar={() => accion && ejecutar.mutate(accion)}
        onCancelar={() => setAccion(null)}
      />
    </PaginaConfiguracion>
  )
}
