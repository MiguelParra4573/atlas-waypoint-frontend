import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DUR_MEDIA_MS } from '../../shared/ui/movimiento'
import {
  dejarDeAnimar,
  fingirAnimaciones,
  pedirMenosMovimiento,
} from '../../shared/ui/testingMovimiento'
import type { Alert } from './alertasApi'
import { AlertasOperativas } from './AlertasOperativas'
import type { AlertaOperativa } from './operativas'
import { RESALTE_MS } from './useAlertasEnPanel'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  dejarDeAnimar()
})

const pendiente = (placa: string): AlertaOperativa => ({
  placa,
  alerta: {
    id: placa,
    vehicleId: placa,
    deliveryId: null,
    type: 'SPEEDING',
    severity: 'HIGH',
    status: 'ACTIVE',
    triggeredAt: '2026-12-21T10:00:00Z',
    lastSeenAt: null,
    acknowledgedBy: null,
    acknowledgedAt: null,
    resolvedAt: null,
  } as Alert,
})

const lasDe = (...placas: string[]) => placas.map(pendiente)

function panel(pendientes: AlertaOperativa[], enVivo = true) {
  return (
    <>
      <button type="button">Fuera</button>
      <AlertasOperativas
        resumen={{ pendientes, abiertas: pendientes.length, sinPosicion: 0 }}
        error={null}
        soloRecientes={null}
        ahora={Date.parse('2026-12-21T10:05:00Z')}
        enVivo={enVivo}
        contraido={false}
        onAlternar={() => {}}
      />
    </>
  )
}

/** La primera pintada en vivo es la línea de base. */
function montar(...placas: string[]) {
  const vista = render(panel(lasDe(...placas)))
  return (...nuevas: string[]) => vista.rerender(panel(lasDe(...nuevas)))
}

const placas = () => [...document.querySelectorAll('.a-placa')].map((p) => p.textContent)
const fila = (placa: string) => screen.getByText(placa).closest('li')!
const boton = (placa: string) => screen.getByRole('button', { name: new RegExp(`^${placa}`) })
const lista = () => screen.getByRole('list')
const marcadas = () => document.querySelectorAll('.op__fila--resaltada')

describe('alertas que llegan y se van', () => {
  it('la carga inicial no anima', () => {
    const { rerender } = render(panel([], false))
    rerender(panel(lasDe('AAA', 'BBB'), false))
    rerender(panel(lasDe('AAA', 'BBB')))
    expect(marcadas()).toHaveLength(0)
  })

  it('la nueva entra resaltada y se desmarca a los 2 s', () => {
    const llegan = montar('AAA')
    llegan('BBB', 'AAA')
    expect(fila('BBB')).toHaveClass('op__fila--entra', 'op__fila--resaltada')
    expect(fila('AAA')).not.toHaveClass('op__fila--resaltada')

    act(() => vi.advanceTimersByTime(RESALTE_MS - 1))
    expect(marcadas()).toHaveLength(1)
    act(() => vi.advanceTimersByTime(1))
    expect(marcadas()).toHaveLength(0)
  })

  it('más de 5 juntas entran en bloque, sin deslizarse una por una', () => {
    const llegan = montar('AAA')
    llegan('B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'AAA')
    expect(marcadas()).toHaveLength(6)
    expect(document.querySelector('.op__fila--entra')).toBeNull()
  })

  it('la que se va se desvanece en su sitio, sin recibir clics, y luego desaparece', () => {
    fingirAnimaciones()
    const llegan = montar('AAA', 'BBB', 'CCC')
    llegan('AAA', 'CCC')
    expect(placas()).toEqual(['AAA', 'BBB', 'CCC'])
    expect(fila('BBB')).toHaveClass('op__fila--sale')
    expect(fila('BBB')).toHaveAttribute('inert')

    act(() => vi.advanceTimersByTime(DUR_MEDIA_MS))
    expect(placas()).toEqual(['AAA', 'CCC'])
  })

  it('con movimiento reducido desaparece al instante', () => {
    fingirAnimaciones()
    pedirMenosMovimiento()
    const llegan = montar('AAA', 'BBB')
    llegan('AAA')
    expect(placas()).toEqual(['AAA'])
  })
})

describe('lista quieta mientras se usa', () => {
  it('con el puntero encima no se mueve: cuenta las nuevas y marca las atendidas', () => {
    const llegan = montar('AAA', 'BBB')
    fireEvent.pointerEnter(lista(), { pointerType: 'mouse' })
    llegan('CCC', 'BBB')

    expect(placas()).toEqual(['AAA', 'BBB'])
    expect(fila('AAA')).toHaveClass('op__fila--atendida')
    expect(fila('AAA')).toHaveTextContent('Ya atendida')
    expect(screen.getByRole('button', { name: '1 nueva' })).toBeInTheDocument()

    fireEvent.pointerLeave(lista(), { pointerType: 'mouse' })
    expect(placas()).toEqual(['CCC', 'BBB'])
    expect(fila('CCC')).toHaveClass('op__fila--entra')
    expect(screen.queryByRole('button', { name: /nueva/ })).not.toBeInTheDocument()
  })

  it('con el foco dentro tampoco, y «N nuevas» las aplica y lleva el foco a la primera', () => {
    const llegan = montar('AAA')
    act(() => boton('AAA').focus())
    llegan('CCC', 'BBB', 'AAA')
    expect(placas()).toEqual(['AAA'])

    // Llegar al aviso con el teclado no lo hace desaparecer.
    const aviso = screen.getByRole('button', { name: '2 nuevas' })
    act(() => aviso.focus())
    expect(aviso).toBeInTheDocument()
    fireEvent.click(aviso)

    expect(placas()).toEqual(['CCC', 'BBB', 'AAA'])
    expect(boton('CCC')).toHaveFocus()
  })

  it('al sacar el foco se pone al día', () => {
    const llegan = montar('AAA')
    act(() => boton('AAA').focus())
    llegan('BBB', 'AAA')
    act(() => screen.getByRole('button', { name: 'Fuera' }).focus())
    expect(placas()).toEqual(['BBB', 'AAA'])
  })

  it('al tocarla queda quieta hasta tocar fuera', () => {
    const llegan = montar('AAA')
    fireEvent.pointerDown(lista(), { pointerType: 'touch' })
    llegan('BBB', 'AAA')
    fireEvent.pointerLeave(lista(), { pointerType: 'touch' })
    expect(placas()).toEqual(['AAA'])

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fuera' }), { pointerType: 'touch' })
    expect(placas()).toEqual(['BBB', 'AAA'])
  })
})
