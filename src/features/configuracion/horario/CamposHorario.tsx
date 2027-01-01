import { useId } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { Field, Input } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { filtrarEntero } from '../../../shared/validacion'
import { aDatos, type CampoMinutos, type DiaBorrador } from './borrador'
import { conMayuscula, diasLibres, nombreDia, resumirHorario } from './resumen'
import type { FormularioHorarioEstado } from './useFormularioHorario'

const filtrarMinutos = filtrarEntero(4)

function FilaDia({
  dia,
  formulario,
  onCambiar,
}: {
  dia: DiaBorrador
  formulario: FormularioHorarioEstado
  onCambiar: (cambio: Partial<DiaBorrador>) => void
}) {
  const { v } = formulario
  const nombre = nombreDia(dia.dayOfWeek)
  return (
    <li className="horario__dia">
      <span className="horario__nombre">{conMayuscula(nombre)}</span>
      <label className="a-casilla horario__trabaja">
        <input
          type="checkbox"
          aria-label={`Trabaja el ${nombre}`}
          checked={dia.trabaja}
          onChange={(e) => onCambiar({ trabaja: e.target.checked })}
        />
        Trabaja
      </label>
      {(['start', 'end'] as const).map((extremo) => {
        const campo = `${extremo}-${dia.dayOfWeek}`
        const etiqueta = extremo === 'start' ? 'Entrada' : 'Salida'
        return (
          <Field key={extremo} etiqueta={etiqueta} error={dia.trabaja ? v.error(campo) : null}>
            {(p) => (
              <Input
                {...p}
                type="time"
                aria-label={`${etiqueta} del ${nombre}`}
                disabled={!dia.trabaja}
                value={dia.trabaja ? dia[extremo] : ''}
                onChange={(e) => onCambiar({ [extremo]: e.target.value })}
                onBlur={() => v.tocar(campo)}
              />
            )}
          </Field>
        )
      })}
    </li>
  )
}

function Resumen({ formulario }: { formulario: FormularioHorarioEstado }) {
  const id = useId()
  const { borrador } = formulario
  const datos = aDatos(borrador)
  // `reparto` no cuenta: el resumen dice en qué días falta tiempo.
  const completo =
    datos.days.length > 0 &&
    datos.days.every((d) => d.start !== '' && d.end > d.start) &&
    borrador.loadMinutes !== '' &&
    borrador.closingMarginMinutes !== '' &&
    (!borrador.conPausa || borrador.breakMinutes !== '')
  const libres = diasLibres(datos.days)
  return (
    <section className="horario__resumen" aria-labelledby={id}>
      <h3 id={id}>Así queda el día</h3>
      {completo ? (
        <>
          <ul>
            {resumirHorario(datos.days, datos).map((linea) => (
              <li key={linea}>{linea}</li>
            ))}
          </ul>
          {libres && <p className="muted">{libres}</p>}
        </>
      ) : (
        <p className="muted">Completa los días, las horas y los minutos para ver el resumen.</p>
      )}
    </section>
  )
}

/** Los días, los tiempos y el resumen: lo mismo para el horario general y el de un centro. */
export function CamposHorario({ formulario }: { formulario: FormularioHorarioEstado }) {
  const { borrador, cambiar, v, errorDeDias, errorDeConjunto } = formulario
  const idDias = useId()
  const primero = borrador.days.find((d) => d.trabaja)

  function cambiarDia(dayOfWeek: number, cambio: Partial<DiaBorrador>) {
    cambiar({
      days: borrador.days.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d
        const nuevo = { ...d, ...cambio }
        // Un día recién marcado empieza con las horas del primero, no vacío.
        if (cambio.trabaja && !nuevo.start && !nuevo.end && primero) {
          return { ...nuevo, start: primero.start, end: primero.end }
        }
        return nuevo
      }),
    })
  }

  function minutos(campo: CampoMinutos, etiqueta: string, ayuda: string) {
    return (
      <Field etiqueta={etiqueta} ayuda={ayuda} ancho="corto" error={v.error(campo)}>
        {(p) => (
          <InputFiltrado
            {...p}
            inputMode="numeric"
            autoComplete="off"
            value={borrador[campo]}
            filtrar={filtrarMinutos}
            onValor={(valor) => cambiar({ [campo]: valor })}
            onBlur={() => v.tocar(campo)}
          />
        )}
      </Field>
    )
  }

  return (
    <>
      <fieldset
        className="horario__grupo"
        aria-describedby={errorDeDias ? `${idDias}-error` : undefined}
      >
        <legend>Días de trabajo</legend>
        <ul className="horario__dias">
          {borrador.days.map((d) => (
            <FilaDia
              key={d.dayOfWeek}
              dia={d}
              formulario={formulario}
              onCambiar={(cambio) => cambiarDia(d.dayOfWeek, cambio)}
            />
          ))}
        </ul>
        {errorDeDias && (
          <p id={`${idDias}-error`} role="alert" className="a-field__error">
            {errorDeDias}
          </p>
        )}
        {primero && (
          <Boton
            icono="copiar"
            onClick={() =>
              cambiar({
                days: borrador.days.map((d) =>
                  d.trabaja ? { ...d, start: primero.start, end: primero.end } : d,
                ),
              })
            }
          >
            Copiar las horas del {nombreDia(primero.dayOfWeek)} a los demás días marcados
          </Boton>
        )}
      </fieldset>

      <fieldset className="horario__grupo">
        <legend>Tiempos de reparto, en minutos</legend>
        <div className="horario__minutos">
          {minutos(
            'loadMinutes',
            'Tiempo de carga antes de salir',
            'Desde que entra el equipo hasta que sale a ruta.',
          )}
          {minutos(
            'closingMarginMinutes',
            'Regresar antes del cierre',
            'Margen entre el regreso y la hora de salida.',
          )}
          <div className="horario__pausa">
            <label className="a-casilla">
              <input
                type="checkbox"
                role="switch"
                className="horario__interruptor"
                checked={borrador.conPausa}
                onChange={(e) => cambiar({ conPausa: e.target.checked })}
              />
              Pausa de almuerzo
            </label>
            {borrador.conPausa ? (
              minutos('breakMinutes', 'Duración de la pausa', 'Se descuenta del reparto.')
            ) : (
              <p className="a-field__ayuda">Sin pausa.</p>
            )}
            {!borrador.conPausa && v.error('breakMinutes') && (
              <p role="alert" className="a-field__error">
                {v.error('breakMinutes')}
              </p>
            )}
          </div>
          {minutos(
            'serviceMinutes',
            'Atención por parada',
            'Lo que se tarda en entregar en cada punto.',
          )}
          {minutos(
            'noticeMinutes',
            'Avisar si falta planificar',
            'Cuánto antes de la salida del día laborable anterior se avisa que falta una ruta.',
          )}
        </div>
        {errorDeConjunto && (
          <p role="alert" className="a-field__error">
            {errorDeConjunto}
          </p>
        )}
      </fieldset>

      <Resumen formulario={formulario} />
    </>
  )
}
