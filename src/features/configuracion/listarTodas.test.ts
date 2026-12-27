import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
import { listarTodas, MAXIMO_LISTA } from './listarTodas'

/** `total` elementos numerados, de 200 en 200 como los entrega el backend. */
function servidor(total: number, quitar = 0) {
  fetchMock.mockImplementation((url) => {
    const page = Number(new URL(String(url), 'http://x').searchParams.get('page'))
    const largo = Math.max(0, Math.min(200, total - quitar - page * 200))
    const items = Array.from({ length: largo }, (_, i) => page * 200 + i)
    return Promise.resolve(respuestaJson({ items, page, size: 200, total }))
  })
}

describe('listarTodas', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('junta todas las páginas en orden', async () => {
    servidor(1234)
    const todas = await listarTodas<number>('/locations?active=true')
    expect(todas).toHaveLength(1234)
    expect(todas.at(-1)).toBe(1233)
    expect(fetchMock).toHaveBeenCalledTimes(7)
    expect(String(fetchMock.mock.calls[6]![0])).toContain('/locations?active=true&page=6&size=200')
  })

  it('falla en vez de devolver una lista recortada', async () => {
    servidor(500, 100)
    await expect(listarTodas('/roles')).rejects.toThrow('incompleta')
  })

  it('por encima del tope falla sin pedir el resto', async () => {
    servidor(MAXIMO_LISTA + 1)
    await expect(listarTodas('/vehicles')).rejects.toThrow('solo se pueden cargar')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('al cancelar, cancela las peticiones en curso', async () => {
    servidor(10)
    const control = new AbortController()
    control.abort()
    await listarTodas('/roles', { signal: control.signal })
    expect(fetchMock.mock.calls[0]![1]!.signal!.aborted).toBe(true)
  })
})
