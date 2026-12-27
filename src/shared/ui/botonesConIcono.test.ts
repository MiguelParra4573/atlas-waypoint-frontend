import { describe, expect, it } from 'vitest'

const FUENTES = import.meta.glob<string>(['/src/**/*.tsx', '!/src/**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const EXCEPCIONES = ['/src/shared/ui/Boton.tsx']

describe('botones de acción', () => {
  it('todo `a-btn` pasa por Boton, que exige su icono', () => {
    const sueltos = Object.entries(FUENTES)
      .filter(([ruta, texto]) => !EXCEPCIONES.includes(ruta) && /\ba-btn\b/.test(texto))
      .map(([ruta]) => ruta)

    expect(Object.keys(FUENTES)).toContain('/src/shared/ui/Boton.tsx')
    expect(sueltos).toEqual([])
  })
})
