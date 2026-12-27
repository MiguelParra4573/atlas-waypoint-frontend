import { act, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { Modal } from './Modal'
import { dejarDeAnimar, fingirAnimaciones, pedirMenosMovimiento } from './testingMovimiento'
import { ToastProvider } from './Toast'
import { useToast } from './useToast'

afterEach(dejarDeAnimar)

function ConVentana() {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAbierta(true)}>
        Abrir
      </button>
      {abierta && (
        <Modal abierto titulo="Vehículo" onCerrar={() => setAbierta(false)}>
          <input aria-label="Placa" defaultValue="" />
        </Modal>
      )}
    </>
  )
}

/** La copia se pone en una microtarea, después de que React quita el original. */
const asentar = () => act(async () => {})

async function abrirYCerrar() {
  render(
    <StrictMode>
      <ConVentana />
    </StrictMode>,
  )
  const abrir = screen.getByRole('button', { name: 'Abrir' })
  act(() => abrir.focus())
  fireEvent.click(abrir)
  await asentar()
  // StrictMode repite las referencias: abrir no debe dejar ninguna copia.
  expect(document.querySelector('.saliendo')).toBeNull()
  fireEvent.change(screen.getByLabelText('Placa'), { target: { value: 'PBA' } })
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
  return abrir
}

describe('salida de ventanas y avisos', () => {
  it('la ventana se va al instante para el foco y deja una copia inerte que se desvanece', async () => {
    const animaciones = fingirAnimaciones()
    const abrir = await abrirYCerrar()

    expect(abrir).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await asentar()
    const copia = document.querySelector<HTMLElement>('.saliendo')!
    expect(copia).toHaveAttribute('aria-hidden', 'true')
    expect(copia).toHaveAttribute('inert')
    expect(copia.querySelector('[id], [role]')).toBeNull()
    expect(copia.querySelector('input')).toHaveValue('PBA')

    await act(async () => animaciones.terminar())
    expect(document.querySelector('.saliendo')).toBeNull()
  })

  it('con movimiento reducido no queda nada esperando', async () => {
    fingirAnimaciones()
    pedirMenosMovimiento()
    await abrirYCerrar()
    await asentar()
    expect(document.querySelector('.saliendo')).toBeNull()
  })

  it('sin animaciones en el navegador se cierra sin más', async () => {
    await abrirYCerrar()
    await asentar()
    expect(document.querySelector('.saliendo')).toBeNull()
  })

  it('la confirmación también se desvanece', async () => {
    fingirAnimaciones()
    const vista = (abierto: boolean) => (
      <ConfirmDialog
        abierto={abierto}
        titulo="Dar de baja"
        mensaje="¿Seguro?"
        onConfirmar={() => {}}
        onCancelar={() => {}}
      />
    )
    const { rerender } = render(vista(true))
    rerender(vista(false))
    await asentar()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(document.querySelector('.dialogo__velo.saliendo')).toBeInTheDocument()
  })

  it('el aviso que se cierra se desvanece sin seguir anunciándose', async () => {
    const animaciones = fingirAnimaciones()
    function Disparador() {
      const { avisar } = useToast()
      return (
        <button type="button" onClick={() => avisar('Vehículo creado')}>
          avisar
        </button>
      )
    }
    render(
      <ToastProvider>
        <Disparador />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'avisar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }))
    await asentar()

    expect(screen.queryByRole('button', { name: 'Cerrar aviso' })).not.toBeInTheDocument()
    expect(document.querySelector('.aviso.saliendo')).toHaveAttribute('aria-hidden', 'true')
    await act(async () => animaciones.terminar())
    expect(document.querySelector('.aviso')).toBeNull()
  })
})
