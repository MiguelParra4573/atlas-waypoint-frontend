import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { PicoYPlacaBloque } from './PicoYPlacaBloque'
import { ReglaAlertaCard } from './ReglaAlertaCard'
import { CLAVE_REGLAS, listarReglas, type ReglaAlerta } from './reglasApi'
import { ReglaPropiaPanel } from './ReglaPropiaPanel'
import { ReglasPorTipo } from './ReglasPorTipo'
import './reglas.css'

export function ReglasAlertaPage() {
  const reglas = useQuery({ queryKey: CLAVE_REGLAS, queryFn: listarReglas })
  const { avisar } = useToast()
  // `undefined` = ventana cerrada; `null` = alta; con regla = edición.
  const [editando, setEditando] = useState<ReglaAlerta | null | undefined>(undefined)
  // Pico y placa también es de fábrica, pero tiene su propio bloque y formulario.
  const generales =
    reglas.data?.filter((r) => r.deFabrica !== false && r.type !== 'PICO_Y_PLACA') ?? []
  const propias = reglas.data?.filter((r) => r.deFabrica === false) ?? []

  return (
    <PaginaConfiguracion
      subtitulo="Cuándo se genera cada tipo de alerta y con qué severidad."
      acciones={
        <button
          type="button"
          className="a-btn a-btn--primary a-btn--alto"
          onClick={() => setEditando(null)}
        >
          Nueva regla
        </button>
      }
    >
      {reglas.isError && <p role="alert">No se pudieron cargar las reglas de alerta.</p>}
      {reglas.isPending && <p role="status">Cargando reglas…</p>}
      {reglas.data && (
        <>
          <div className="reglas-bloque">
            <h2 className="a-h2">Reglas generales</h2>
            <p className="muted reglas-bloque__nota">Rigen para toda la flota.</p>
            <div className="reglas">
              {generales.map((r) => (
                // `updatedAt` en la clave reinicia el formulario con lo que el servidor guardó.
                <ReglaAlertaCard key={`${r.type}-${r.updatedAt ?? ''}`} regla={r} />
              ))}
            </div>
          </div>
          <ReglasPorTipo reglas={propias} onEditar={setEditando} />
        </>
      )}
      <PicoYPlacaBloque />
      {editando !== undefined && (
        <ReglaPropiaPanel
          key={editando?.id ?? 'nueva'}
          regla={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
    </PaginaConfiguracion>
  )
}
