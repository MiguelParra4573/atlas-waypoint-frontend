import { describe, expect, it } from 'vitest'

const HOJAS = import.meta.glob<string>('/src/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Duraciones escritas a mano: todo lo que no sea definir una variable `--dur-*` en movimiento.css. */
function sueltas(ruta: string, css: string): string[] {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const revisado = ruta.endsWith('/movimiento.css')
    ? sinComentarios.replace(/--dur-[\w-]+:[^;]+;/g, '')
    : sinComentarios
  return [...revisado.matchAll(/(?:transition|animation)[\w-]*\s*:[^;}]+/g)]
    .map(([declaracion]) => declaracion)
    .filter((d) => /(?<![\w-])(?!0s\b)(\d*\.)?\d+m?s\b/.test(d))
    .map((d) => `${ruta}: ${d}`)
}

describe('duraciones', () => {
  it('se leen las hojas de verdad', () => {
    expect(HOJAS['/src/features/flota/torre.css']).toContain('kpi-pulso')
    expect(HOJAS['/src/shared/ui/movimiento.css']).toContain('--dur-media')
  })

  it('el detector reconoce una duración escrita a mano', () => {
    expect(sueltas('/x.css', '.a { transition: opacity 0.2s ease; }')).toHaveLength(1)
    expect(sueltas('/x.css', '.a { animation-duration: 150ms }')).toHaveLength(1)
  })

  it('ninguna hoja usa duraciones fuera de las variables', () => {
    expect(Object.entries(HOJAS).flatMap(([ruta, css]) => sueltas(ruta, css))).toEqual([])
  })
})
