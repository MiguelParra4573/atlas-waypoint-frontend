import { Boton } from '../../../shared/ui/Boton'
import type { Columna } from '../../../shared/ui/DataTable'
import { entradaDe } from '../../../shared/ui/catalogo'
import { MenuAcciones, type Accion } from '../../../shared/ui/MenuAcciones'
import type { Fila } from './filas'

interface Manejadores {
  onEditar: (fila: Fila) => void
  onAlternar: (fila: Fila) => void
  onEliminar: (fila: Fila) => void
}

function accionesDe(fila: Fila, { onAlternar, onEliminar }: Manejadores): Accion[] {
  const alternar: Accion = {
    texto: fila.activa ? 'Desactivar' : 'Activar',
    icono: fila.activa ? 'darDeBaja' : 'reintentar',
    peligro: fila.activa,
    onElegir: () => onAlternar(fila),
  }
  // Las de fábrica no se eliminan.
  if (fila.deFabrica) return [alternar]
  return [
    alternar,
    { texto: 'Eliminar', icono: 'eliminar', peligro: true, onElegir: () => onEliminar(fila) },
  ]
}

export function columnasReglas(manejadores: Manejadores): Columna<Fila>[] {
  return [
    {
      id: 'nombre',
      encabezado: 'Regla',
      celda: (f) => (
        <>
          <strong className="reglas-nombre">{f.nombre}</strong>
          <span className="muted reglas-detalle">{f.detalle}</span>
        </>
      ),
    },
    {
      id: 'condicion',
      encabezado: 'Condición',
      celda: (f) => (
        <>
          {f.condicion}
          {f.avisos.map((aviso) => (
            <span key={aviso} className="reglas-aviso is-wa">
              {aviso}
            </span>
          ))}
        </>
      ),
    },
    { id: 'aplica', encabezado: 'Aplica a', celda: (f) => f.aplica },
    {
      id: 'gravedad',
      encabezado: 'Gravedad',
      celda: (f) => {
        const { tono, etiqueta } = entradaDe('gravedad', f.severidad)
        return (
          <span className={`a-badge is-${tono}`}>
            <span className="reglas-rotulo">Gravedad </span>
            {etiqueta}
          </span>
        )
      },
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (f) => (
        <span className={`a-badge ${f.activa ? 'is-ok' : 'is-ne'}`}>
          {f.activa ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (f) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${f.nombre}`}
            onClick={() => manejadores.onEditar(f)}
          >
            Editar
          </Boton>
          <MenuAcciones
            etiqueta={`Más acciones de ${f.nombre}`}
            acciones={accionesDe(f, manejadores)}
          />
        </span>
      ),
    },
  ]
}
