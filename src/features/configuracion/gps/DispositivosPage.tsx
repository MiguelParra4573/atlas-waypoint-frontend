import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { useVehiculos } from '../vehiculos/vehiculosQueries'
import { AsignarDispositivoPanel } from './AsignarDispositivoPanel'
import { DispositivoPanel } from './DispositivoPanel'
import {
  CLAVE_GPS,
  cambiarActivoDispositivo,
  liberarDispositivo,
  listarDispositivos,
  type Dispositivo,
} from './gpsApi'

type Filtro = 'activos' | 'inactivos' | 'todos'
interface Accion {
  tipo: 'baja' | 'reactivar' | 'liberar'
  d: Dispositivo
}

interface Acciones {
  placa: (id: string) => string
  onEditar: (d: Dispositivo) => void
  onAsignar: (d: Dispositivo) => void
  onConfirmar: (a: Accion) => void
}

function boton(etiqueta: string, d: Dispositivo, onClick: () => void) {
  return (
    <button
      type="button"
      className="a-btn a-btn--secondary a-btn--sm"
      aria-label={`${etiqueta} ${d.imei}`}
      onClick={onClick}
    >
      {etiqueta}
    </button>
  )
}

function columnasGps({
  placa,
  onEditar,
  onAsignar,
  onConfirmar,
}: Acciones): Columna<Dispositivo>[] {
  return [
    { id: 'imei', encabezado: 'IMEI', celda: (d) => <strong>{d.imei}</strong> },
    { id: 'modelo', encabezado: 'Modelo', celda: (d) => d.model },
    {
      id: 'vehiculo',
      encabezado: 'Vehículo',
      celda: (d) => (d.vehicleId ? placa(d.vehicleId) : 'Sin asignar'),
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
          {boton('Editar', d, () => onEditar(d))}
          {d.active &&
            (d.vehicleId
              ? boton('Liberar', d, () => onConfirmar({ tipo: 'liberar', d }))
              : boton('Asignar', d, () => onAsignar(d)))}
          {d.active
            ? boton('Dar de baja', d, () => onConfirmar({ tipo: 'baja', d }))
            : boton('Reactivar', d, () => onConfirmar({ tipo: 'reactivar', d }))}
        </span>
      ),
    },
  ]
}

const TEXTOS = {
  baja: {
    titulo: 'Dar de baja el dispositivo',
    boton: 'Dar de baja',
    hecho: 'dado de baja',
    mensaje: (d: Dispositivo) =>
      `El dispositivo ${d.imei} quedará inactivo${d.vehicleId ? ' y se liberará su vehículo' : ''}.`,
  },
  reactivar: {
    titulo: 'Reactivar el dispositivo',
    boton: 'Reactivar',
    hecho: 'reactivado',
    mensaje: (d: Dispositivo) => `El dispositivo ${d.imei} volverá a poder asignarse.`,
  },
  liberar: {
    titulo: 'Liberar el dispositivo',
    boton: 'Liberar',
    hecho: 'liberado',
    mensaje: (d: Dispositivo) => `El dispositivo ${d.imei} dejará de estar asignado a su vehículo.`,
  },
}

export function DispositivosPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const consulta = useQuery({ queryKey: CLAVE_GPS, queryFn: listarDispositivos })
  const vehiculosConsulta = useVehiculos()
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [editando, setEditando] = useState<Dispositivo | null | undefined>(undefined)
  const [asignando, setAsignando] = useState<Dispositivo | null>(null)
  const [accion, setAccion] = useState<Accion | null>(null)

  const dispositivos = useMemo(() => consulta.data ?? [], [consulta.data])
  const vehiculos = useMemo(() => vehiculosConsulta.data ?? [], [vehiculosConsulta.data])
  const activos = dispositivos.filter((d) => d.active).length
  const visibles = dispositivos.filter(
    (d) => filtro === 'todos' || (filtro === 'activos') === d.active,
  )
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

  const textos = accion ? TEXTOS[accion.tipo] : null

  return (
    <PaginaConfiguracion
      subtitulo={`${activos} dispositivos activos.`}
      acciones={
        <button type="button" className="a-btn a-btn--primary" onClick={() => setEditando(null)}>
          Nuevo dispositivo
        </button>
      }
    >
      <div className="cfgbarra">
        <FilterChips<Filtro>
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'activos', etiqueta: 'Activos', conteo: activos },
            { valor: 'inactivos', etiqueta: 'Inactivos', conteo: dispositivos.length - activos },
            { valor: 'todos', etiqueta: 'Todos', conteo: dispositivos.length },
          ]}
        />
      </div>
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los dispositivos GPS.</p>
      ) : (
        <DataTable
          etiqueta="Dispositivos GPS"
          columnas={columnasGps({
            placa,
            onEditar: setEditando,
            onAsignar: setAsignando,
            onConfirmar: setAccion,
          })}
          filas={visibles}
          clave={(d) => d.id}
          cargando={consulta.isPending}
          vacio="Ningún dispositivo coincide."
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
          vehiculos={vehiculos.filter((v) => v.status !== 'DECOMMISSIONED')}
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
        peligro={accion?.tipo === 'baja'}
        procesando={ejecutar.isPending}
        onConfirmar={() => accion && ejecutar.mutate(accion)}
        onCancelar={() => setAccion(null)}
      />
    </PaginaConfiguracion>
  )
}
