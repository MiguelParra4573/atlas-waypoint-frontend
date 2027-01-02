import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { aBorrador, aDatos, HORARIO_PROPUESTO } from './borrador'
import { CamposHorario } from './CamposHorario'
import { CentrosConHorario } from './CentrosConHorario'
import {
  CLAVE_HORARIOS,
  guardarHorario,
  listarHorarios,
  type DatosHorario,
  type Horario,
} from './horarioApi'
import { useFormularioHorario } from './useFormularioHorario'
import './horario.css'

const SUBTITULO =
  'A qué hora entra y sale tu equipo. Con esto el sistema planificará las rutas de reparto.'

function General({ guardado }: { guardado: Horario | undefined }) {
  const id = useId()
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const [base, setBase] = useState<DatosHorario>(guardado ?? HORARIO_PROPUESTO)
  const [sinGuardar, setSinGuardar] = useState(!guardado)
  const formulario = useFormularioHorario(base)
  const cambios = JSON.stringify(formulario.borrador) !== JSON.stringify(aBorrador(base))
  const guardar = useMutation({
    mutationFn: (datos: DatosHorario) => guardarHorario(null, datos),
    onSuccess: (nuevo) => {
      cliente.setQueryData<Horario[]>(CLAVE_HORARIOS, (lista = []) => [
        nuevo,
        ...lista.filter((h) => h.centerId !== null),
      ])
      setBase(nuevo)
      setSinGuardar(false)
      formulario.reiniciar(nuevo)
      avisar('Horario general guardado')
    },
    onError: (e, datos) => formulario.rechazar(e, datos),
  })
  const puedeGuardar = (cambios || sinGuardar) && !formulario.v.invalido && !guardar.isPending

  return (
    <form
      className="horario__form"
      aria-labelledby={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!puedeGuardar) return
        formulario.limpiarErrores()
        guardar.mutate(aDatos(formulario.borrador))
      }}
    >
      <h2 id={id} className="a-h2">
        Horario general
      </h2>
      {sinGuardar && (
        <p className="muted">
          Todavía no has guardado un horario. Este es una propuesta: ajústalo y guárdalo.
        </p>
      )}
      <CamposHorario formulario={formulario} />
      {formulario.errorGeneral && <p role="alert">{formulario.errorGeneral}</p>}
      <div className="horario__acciones">
        <Boton
          icono="deshacer"
          disabled={!cambios || guardar.isPending}
          onClick={() => formulario.reiniciar(base)}
        >
          Descartar
        </Boton>
        <Boton type="submit" icono="guardar" variante="primaria" disabled={!puedeGuardar}>
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </Boton>
      </div>
    </form>
  )
}

export function HorarioPage() {
  const consulta = useQuery({ queryKey: CLAVE_HORARIOS, queryFn: listarHorarios })
  const general = consulta.data?.find((h) => h.centerId === null)
  return (
    <PaginaConfiguracion subtitulo={SUBTITULO}>
      {consulta.data ? (
        <div className="horario">
          <General guardado={general} />
          <CentrosConHorario horarios={consulta.data} general={general ?? HORARIO_PROPUESTO} />
        </div>
      ) : consulta.isError ? (
        <div>
          <p role="alert">No se pudo cargar el horario de trabajo.</p>
          <Boton icono="reintentar" onClick={() => void consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <p role="status">Cargando…</p>
      )}
    </PaginaConfiguracion>
  )
}
