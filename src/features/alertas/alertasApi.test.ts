import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
import { listarBandeja, reconocerAlertas } from './alertasApi'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `a${i}`)
const enviados = () =>
  fetchMock.mock.calls.map(
    ([, init]) => (JSON.parse(String(init?.body)) as { ids: string[] }).ids.length,
  )

describe('API de la bandeja', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('pide la bandeja solo con los filtros puestos', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ items: [] })))
    const base = { type: null, severity: null, status: null, q: '', page: 0, size: 10 }

    await listarBandeja(base)
    await listarBandeja({ ...base, type: 'SPEEDING', severity: 'HIGH', status: 'ACTIVE', q: 'PB' })

    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/alerts\/inbox\?page=0&size=10$/)
    expect(String(fetchMock.mock.calls[1]?.[0])).toMatch(
      /\/alerts\/inbox\?type=SPEEDING&severity=HIGH&status=ACTIVE&q=PB&page=0&size=10$/,
    )
  })

  it('parte en lotes de 200 y suma los resultados', async () => {
    fetchMock.mockImplementation((_url, init) => {
      const lote = (JSON.parse(String(init?.body)) as { ids: string[] }).ids
      return Promise.resolve(
        respuestaJson({ acknowledged: lote.slice(1), skipped: lote.slice(0, 1) }),
      )
    })

    const resultado = await reconocerAlertas(ids(450))

    expect(enviados()).toEqual([200, 200, 50])
    expect(resultado).toMatchObject({ reconocidas: 447, omitidas: 3, pendientes: 0, error: null })
    expect(resultado.confirmadas).toHaveLength(447)
  })

  it('si un lote falla se detiene y dice cuántas quedaron', async () => {
    fetchMock
      .mockResolvedValueOnce(respuestaJson({ acknowledged: ids(200), skipped: [] }))
      .mockResolvedValueOnce(respuestaJson({ detail: 'Servicio no disponible' }, 503))

    const resultado = await reconocerAlertas(ids(450))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(resultado).toMatchObject({ reconocidas: 200, omitidas: 0, pendientes: 250 })
    expect(resultado.error).toBeInstanceOf(Error)
  })
})
