import { describe, expect, it } from 'vitest'
import { dispositivoLegible } from './dispositivo'

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)'

describe('dispositivoLegible', () => {
  it.each([
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/141.0 Safari/537.36`,
      'Chrome en Windows',
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0) ${WEBKIT} Chrome/141.0 Safari/537.36 Edg/141.0`,
      'Edge en Windows',
    ],
    [
      `Mozilla/5.0 (Linux; Android 15; K) ${WEBKIT} Chrome/141.0 Mobile Safari/537.36`,
      'Chrome en Android',
    ],
    [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${WEBKIT} Version/18.0 Mobile/15E148 Safari/604.1`,
      'Safari en iPhone',
    ],
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.0 Safari/605.1.15`,
      'Safari en macOS',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox en Linux'],
    ['Traccar/9 (Android 14)', 'Navegador desconocido en Android'],
    ['curl/8.9.1', 'Dispositivo desconocido'],
    ['Mozilla/5.0 Chrome/141.0 (truncad', 'Chrome'],
    ['', 'Dispositivo desconocido'],
    [null, 'Dispositivo desconocido'],
  ])('%s → %s', (userAgent, esperado) => {
    expect(dispositivoLegible(userAgent)).toBe(esperado)
  })
})
