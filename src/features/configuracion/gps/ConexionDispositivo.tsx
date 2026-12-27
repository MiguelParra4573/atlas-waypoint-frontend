import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Modal } from '../../../shared/ui/Modal'
import { GuiaCelular } from './GuiaCelular'
import { GuiaGps } from './GuiaGps'
import { PruebaConexion } from './PruebaConexion'
import {
  CLAVE_GPS,
  CLAVE_GUIA,
  generarTokenDispositivo,
  obtenerGuiaConexion,
  type Dispositivo,
  type GuiaConexion,
} from './gpsApi'
import './gps.css'
import { Boton } from '../../../shared/ui/Boton'
import type { NombreIcono } from '../../../shared/ui/iconos'

interface Props {
  dispositivo: Dispositivo
  onCopiar: (etiqueta: string, texto: string) => void
  onCerrar: () => void
}

type Tipo = 'celular' | 'gps'

const TIPOS: { valor: Tipo; etiqueta: string; icono: NombreIcono }[] = [
  { valor: 'celular', etiqueta: 'Celular', icono: 'celular' },
  { valor: 'gps', etiqueta: 'GPS físico', icono: 'gps' },
]

/** Ventana para conectar un dispositivo: primero se elige celular o GPS físico. */
export function ConexionDispositivo({ dispositivo, onCopiar, onCerrar }: Props) {
  const cliente = useQueryClient()
  const [tipo, setTipo] = useState<Tipo | null>(null)
  const guia = useQuery({ queryKey: CLAVE_GUIA, queryFn: obtenerGuiaConexion })
  // El token vive solo aquí: se pierde al cerrar la ventana y no se guarda en caché.
  const [token, setToken] = useState<string | null>(null)
  const generar = useMutation({
    gcTime: 0,
    mutationFn: () => generarTokenDispositivo(dispositivo.id).then((r) => setToken(r.token)),
    onSuccess: () => cliente.invalidateQueries({ queryKey: CLAVE_GPS }),
  })

  function elegir(nuevo: Tipo) {
    setTipo(nuevo)
    // Generar una dirección nueva desconecta al celular anterior: si ya había una, se pregunta.
    if (nuevo === 'celular' && !dispositivo.tieneToken && !token && !generar.isPending)
      generar.mutate()
  }

  function contenido(datos: GuiaConexion): ReactNode {
    if (tipo === 'gps')
      return <GuiaGps imei={dispositivo.imei} gateway={datos.gateway} onCopiar={onCopiar} />
    return (
      <GuiaCelular
        imei={dispositivo.imei}
        base={datos.phoneUrlBase}
        token={token}
        yaTenia={dispositivo.tieneToken}
        generando={generar.isPending}
        error={
          generar.isError
            ? (erroresDeFormulario(generar.error).general ?? 'No se pudo crear la dirección')
            : null
        }
        onGenerar={() => generar.mutate()}
        onCopiar={onCopiar}
      />
    )
  }

  return (
    <Modal
      abierto
      seccion="Flota · Dispositivos GPS"
      titulo={`Conectar el dispositivo ${dispositivo.imei}`}
      onCerrar={onCerrar}
    >
      <div className="modal__cuerpo">
        {!dispositivo.vehicleId && (
          <p className="gps__aviso">
            Este dispositivo no tiene vehículo: lo que envíe se va a rechazar. Asígnale uno antes de
            probar la conexión.
          </p>
        )}
        <div role="group" aria-label="¿Qué vas a conectar?" className="gps__tipos">
          <span>¿Qué vas a conectar?</span>
          {TIPOS.map((t) => (
            <Boton
              key={t.valor}
              icono={t.icono}
              variante={tipo === t.valor ? 'primaria' : 'secundaria'}
              aria-pressed={tipo === t.valor}
              onClick={() => elegir(t.valor)}
            >
              {t.etiqueta}
            </Boton>
          ))}
        </div>
        {tipo &&
          (guia.data ? (
            contenido(guia.data)
          ) : guia.isError ? (
            <div role="alert">
              <p>No se pudieron cargar los datos de conexión.</p>
              <Boton icono="reintentar" tamano="sm" onClick={() => void guia.refetch()}>
                Reintentar
              </Boton>
            </div>
          ) : (
            <p role="status">Cargando los datos de conexión…</p>
          ))}
        {tipo && guia.data && (tipo === 'celular' || guia.data.gateway.enabled) && (
          <PruebaConexion key={tipo} dispositivoId={dispositivo.id} tipo={tipo} />
        )}
      </div>
      <footer className="modal__pie">
        <Boton icono="cancelar" onClick={onCerrar}>
          Cerrar ventana
        </Boton>
      </footer>
    </Modal>
  )
}
