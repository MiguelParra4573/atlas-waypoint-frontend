import { useQuery } from '@tanstack/react-query'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { ReglaAlertaCard } from './ReglaAlertaCard'
import { CLAVE_REGLAS, listarReglas } from './reglasApi'
import './reglas.css'

export function ReglasAlertaPage() {
  const reglas = useQuery({ queryKey: CLAVE_REGLAS, queryFn: listarReglas })
  return (
    <PaginaConfiguracion subtitulo="Cuándo se genera cada tipo de alerta y con qué severidad.">
      {reglas.isError && <p role="alert">No se pudieron cargar las reglas de alerta.</p>}
      {reglas.isPending && <p role="status">Cargando reglas…</p>}
      <div className="reglas">
        {reglas.data?.map((r) => (
          // `updatedAt` en la clave reinicia el formulario con lo que el servidor guardó.
          <ReglaAlertaCard key={`${r.type}-${r.updatedAt ?? ''}`} regla={r} />
        ))}
      </div>
    </PaginaConfiguracion>
  )
}
