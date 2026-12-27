import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrirPestana, crearServidor, crearTurnos, type Pestana } from './testing'

let servidor: ReturnType<typeof crearServidor>

const abrir = async (cuantas: number) => {
  const pestanas: Pestana[] = []
  for (let i = 0; i < cuantas; i++) {
    // Una tras otra: cada carga reinicia el registro de módulos.
    // oxlint-disable-next-line no-await-in-loop
    pestanas.push(await abrirPestana())
  }
  return pestanas
}

/** Abre pestañas que ya restauraron la sesión, de una en una. */
const abrirConSesion = async (cuantas: number) => {
  const pestanas = await abrir(cuantas)
  for (const p of pestanas) {
    // oxlint-disable-next-line no-await-in-loop
    await p.restoreSession()
  }
  return pestanas
}

const estados = (pestanas: Pestana[]) => pestanas.map((p) => p.sesion().status)
const enVuelo = (ruta: string, veces = 1) =>
  vi.waitFor(() =>
    expect(servidor.peticiones.filter((r) => r === ruta).length).toBeGreaterThanOrEqual(veces),
  )
/** Deja llegar las respuestas pendientes. */
const reposar = () => new Promise((listo) => setTimeout(listo, 30))

beforeEach(() => {
  servidor = crearServidor()
  vi.stubGlobal('fetch', servidor.fetch)
  vi.stubGlobal('navigator', { locks: crearTurnos() })
  servidor.abrirSesion()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('varias pestañas renovando', () => {
  it('restauradas a la vez, renuevan de una en una y ninguna pierde la sesión', async () => {
    const pestanas = await abrir(4)

    await Promise.all(pestanas.map((p) => p.restoreSession()))

    expect(estados(pestanas)).toEqual(Array(4).fill('authenticated'))
    expect(servidor.refrescosSimultaneos).toBe(1)
    expect(servidor.revocaciones()).toBe(0)
    expect(servidor.sesionViva()).toBe(true)
  })

  it('con el token caducado en todas, los 401 simultáneos se recuperan', async () => {
    const pestanas = await abrirConSesion(3)
    pestanas.forEach((p) => servidor.caducar(p.sesion().accessToken))

    const datos = await Promise.all(pestanas.map((p) => p.apiFetch('/datos')))

    expect(datos).toEqual(Array(3).fill({ ok: true }))
    expect(estados(pestanas)).toEqual(Array(3).fill('authenticated'))
    expect(servidor.revocaciones()).toBe(0)
  })

  it('StrictMode (restaurar dos veces por pestaña) pide una sola renovación por pestaña', async () => {
    const pestanas = await abrir(2)

    await Promise.all(pestanas.flatMap((p) => [p.restoreSession(), p.restoreSession()]))

    expect(servidor.peticiones).toEqual(['/auth/refresh', '/auth/refresh'])
    expect(estados(pestanas)).toEqual(['authenticated', 'authenticated'])
  })

  it('sin navigator.locks sigue funcionando como antes', async () => {
    vi.stubGlobal('navigator', {})
    const [p] = await abrirConSesion(1)
    servidor.caducar(p!.sesion().accessToken)

    await expect(p!.apiFetch('/datos')).resolves.toEqual({ ok: true })
    await p!.logout()

    expect(p!.sesion().status).toBe('anonymous')
  })

  it('una renovación colgada suelta el turno al agotar el tiempo, sin cerrar la sesión', async () => {
    const [a, b] = await abrirConSesion(2)
    servidor.caducar(a!.sesion().accessToken)
    vi.useFakeTimers()
    servidor.retener('/auth/refresh')

    const colgada = a!.apiFetch('/datos').catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(5)
    const enEspera = b!.refreshAccessToken()
    await vi.advanceTimersByTimeAsync(15_100)

    await expect(colgada).resolves.toMatchObject({ name: 'TimeoutError' })
    await expect(enEspera).resolves.toHaveProperty('accessToken')
    expect(a!.sesion().status).toBe('authenticated')
  })

  it('un fallo de red al renovar no cierra la sesión; un 401 sí', async () => {
    const [p] = await abrirConSesion(1)
    servidor.caducar(p!.sesion().accessToken)
    servidor.caida.add('/auth/refresh')

    await expect(p!.apiFetch('/datos')).rejects.toThrow('Failed to fetch')
    expect(p!.sesion().status).toBe('authenticated')

    servidor.caida.clear()
    servidor.revocarTodo()
    await expect(p!.apiFetch('/datos')).rejects.toMatchObject({ status: 401 })
    expect(p!.sesion().status).toBe('anonymous')
  })

  it('el login espera a la renovación en curso y su cookie es la que queda', async () => {
    const [a] = await abrirConSesion(1)
    const otra = await abrirPestana()
    const soltar = servidor.retener('/auth/refresh')
    const enCurso = a!.refreshAccessToken()
    await enVuelo('/auth/refresh', 2)

    const entrada = otra.login('8', 'clave')
    await reposar()
    soltar()
    await Promise.all([enCurso, entrada])
    await reposar()

    const r = await a!.refreshAccessToken()
    a!.sesion().setAccessToken(r.accessToken)
    expect(a!.sesion().user?.id).toBe('8')
    expect(servidor.revocaciones()).toBe(0)
  })

  it('cerrar sesión con el token caducado renueva dentro del mismo turno', async () => {
    const [p] = await abrirConSesion(1)
    servidor.caducar(p!.sesion().accessToken)

    await p!.logout()

    expect(servidor.peticiones.slice(1)).toEqual(['/auth/logout', '/auth/refresh', '/auth/logout'])
    expect(servidor.hayCookie()).toBe(false)
  })
})
