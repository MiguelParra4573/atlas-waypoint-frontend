import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { EnlaceInterno } from '../../../shared/ui/EnlaceInterno'
import { useToast } from '../../../shared/ui/useToast'
import { CLAVE_CENTROS, listarCentros } from '../centros/centrosApi'
import { CentroHorarioPanel } from './CentroHorarioPanel'
import {
  CLAVE_HORARIOS,
  quitarHorarioDeCentro,
  type DatosHorario,
  type Horario,
} from './horarioApi'
import { resumirHorario } from './resumen'

const RUTA_CENTROS = '/configuracion/centros-de-distribucion'

interface Fila {
  id: string
  nombre: string
  inactivo: boolean
  horario: Horario
}

export function CentrosConHorario({
  horarios,
  general,
}: {
  horarios: Horario[]
  /** Con lo que arranca un horario nuevo. */
  general: DatosHorario
}) {
  const id = useId()
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const centros = useQuery({ queryKey: CLAVE_CENTROS, queryFn: listarCentros })
  // `undefined` = ventana cerrada; `null` = alta; con fila = edición.
  const [editando, setEditando] = useState<Fila | null | undefined>(undefined)
  const [aQuitar, setAQuitar] = useState<Fila | null>(null)

  const filas: Fila[] = horarios.flatMap((horario) => {
    if (horario.centerId === null) return []
    const centro = centros.data?.find((c) => c.id === horario.centerId)
    return [
      {
        id: horario.centerId,
        nombre: centro?.name ?? 'Centro sin nombre',
        inactivo: centro?.active === false,
        horario,
      },
    ]
  })
  const disponibles = (centros.data ?? []).filter(
    (c) => c.active && !filas.some((f) => f.id === c.id),
  )

  /** Deja la lista al día sin volver a pedirla; el general sigue primero. */
  function reemplazar(centerId: string, nuevo: Horario | null) {
    cliente.setQueryData<Horario[]>(CLAVE_HORARIOS, (lista = []) => {
      if (!nuevo) return lista.filter((h) => h.centerId !== centerId)
      return lista.some((h) => h.centerId === centerId)
        ? lista.map((h) => (h.centerId === centerId ? nuevo : h))
        : [...lista, nuevo]
    })
  }

  const quitar = useMutation({
    mutationFn: (f: Fila) => quitarHorarioDeCentro(f.id),
    onSuccess: (_, f) => {
      reemplazar(f.id, null)
      avisar(`${f.nombre} usa el horario general`)
    },
    onError: (e) => avisar(erroresDeFormulario(e).general ?? 'No se pudo quitar', 'error'),
    onSettled: () => setAQuitar(null),
  })

  return (
    <section className="horario__centros" aria-labelledby={id}>
      <h2 id={id} className="a-h2">
        Centros con horario propio
      </h2>
      <p className="muted">Los demás centros usan el horario general.</p>
      {centros.isPending ? (
        <p role="status">Cargando centros…</p>
      ) : centros.isError ? (
        <div>
          <p role="alert">No se pudieron cargar los centros de distribución.</p>
          <Boton icono="reintentar" onClick={() => void centros.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <>
          {filas.length > 0 && (
            <ul className="horario__lista">
              {filas.map((f) => (
                <li key={f.id} className="a-card horario__centro">
                  <div>
                    <h3>
                      {f.nombre}
                      {f.inactivo && <span className="muted"> (inactivo)</span>}
                    </h3>
                    {resumirHorario(f.horario.days, f.horario).map((linea) => (
                      <p key={linea}>{linea}</p>
                    ))}
                  </div>
                  <span className="horario__botones">
                    <Boton
                      icono="editar"
                      tamano="alto"
                      aria-label={`Editar el horario de ${f.nombre}`}
                      onClick={() => setEditando(f)}
                    >
                      Editar
                    </Boton>
                    <Boton
                      icono="deshacer"
                      tamano="alto"
                      aria-label={`Usar el general en ${f.nombre}`}
                      onClick={() => setAQuitar(f)}
                    >
                      Usar el general
                    </Boton>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {centros.data.length === 0 ? (
            <div className="horario__vacio">
              <p>Todavía no hay centros de distribución.</p>
              <EnlaceInterno a={RUTA_CENTROS} icono="crear">
                Crear un centro
              </EnlaceInterno>
            </div>
          ) : disponibles.length > 0 ? (
            <Boton icono="crear" tamano="alto" onClick={() => setEditando(null)}>
              Agregar horario de un centro
            </Boton>
          ) : (
            <p className="muted">Todos los centros activos tienen su propio horario.</p>
          )}
        </>
      )}
      {editando !== undefined && (
        <CentroHorarioPanel
          key={editando?.id ?? 'nuevo'}
          centro={editando}
          disponibles={disponibles}
          inicial={editando?.horario ?? general}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(horario, nombre) => {
            reemplazar(horario.centerId!, horario)
            setEditando(undefined)
            avisar(`Horario de ${nombre} guardado`)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aQuitar !== null}
        titulo="Usar el horario general"
        mensaje={
          aQuitar
            ? `Se borrará el horario propio de ${aQuitar.nombre} y el centro pasará a usar el general.`
            : ''
        }
        textoConfirmar="Usar el general"
        iconoConfirmar="deshacer"
        peligro
        procesando={quitar.isPending}
        onConfirmar={() => aQuitar && quitar.mutate(aQuitar)}
        onCancelar={() => setAQuitar(null)}
      />
    </section>
  )
}
