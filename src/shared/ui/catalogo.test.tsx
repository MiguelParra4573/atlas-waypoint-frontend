import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { codigosDe, entradaDe, opcionesDe } from './catalogo'
import { EtiquetaDeEstado } from './EtiquetaDeEstado'

describe('catálogo de estados y tipos', () => {
  it('da los códigos en el orden en que se muestran', () => {
    expect(codigosDe('vehiculo')).toEqual(['ACTIVE', 'IDLE', 'MAINTENANCE', 'DECOMMISSIONED'])
    expect(codigosDe('gravedad')).toEqual(['HIGH', 'MEDIUM', 'LOW'])
  })

  it('junta etiqueta, color e icono', () => {
    expect(entradaDe('entrega', 'DELAYED')).toEqual({
      codigo: 'DELAYED',
      etiqueta: 'Retrasada',
      tono: 'wa',
      icono: 'i-late',
    })
    expect(entradaDe('entrega', 'NOT_DELIVERED')).toMatchObject({
      etiqueta: 'No entregada',
      tono: 'er',
    })
    expect(entradaDe('usuario', 'INACTIVE').etiqueta).toBe('Inactivo')
  })

  it('un código que no conoce se lee igual y no rompe', () => {
    expect(entradaDe('vehiculo', 'IN_REPAIR')).toEqual({
      codigo: 'IN_REPAIR',
      etiqueta: 'In repair',
      tono: 'ne',
      icono: 'i-minus',
    })
    render(<EtiquetaDeEstado catalogo="entrega" codigo="CANCELLED" />)
    expect(screen.getByText('Cancelled')).toHaveClass('is-ne')
  })

  it('las opciones de un filtro se pueden recortar sin perder el orden', () => {
    expect(opcionesDe('estadoAlerta', ['ACKNOWLEDGED', 'ACTIVE'])).toEqual([
      { valor: 'ACTIVE', etiqueta: 'Sin reconocer' },
      { valor: 'ACKNOWLEDGED', etiqueta: 'Reconocida' },
    ])
  })
})
