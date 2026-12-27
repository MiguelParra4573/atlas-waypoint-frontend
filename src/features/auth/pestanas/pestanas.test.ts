import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MENSAJE_SIN_CONEXION } from '../../../shared/api/mensajeSeguro'
import { abrirPestana, crearCanales, crearServidor, crearTurnos, type Pestana } from './testing'

let servidor: ReturnType<typeof crearServidor>
let canales: ReturnType<typeof crearCanales>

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
/** Deja llegar los avisos entre pestañas y las respuestas pendientes. */
const reposar = () => new Promise((listo) => setTimeout(listo, 30))

beforeEach(() => {
  servidor = crearServidor()
  canales = crearCanales()
  vi.stubGlobal('fetch', servidor.fetch)
  vi.stubGlobal('BroadcastChannel', canales.Canal)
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

  it('sin BroadcastChannel tampoco falla', async () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const [p] = await abrirConSesion(1)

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

    await expect(p!.apiFetch('/datos')).rejects.toThrow(MENSAJE_SIN_CONEXION)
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

describe('cerrar sesión con varias pestañas', () => {
  it('lleva a las demás al login sin mandar datos en el aviso', async () => {
    const [a, b, c] = await abrirConSesion(3)

    await a!.logout()
    await reposar()

    expect(estados([a!, b!, c!])).toEqual(Array(3).fill('anonymous'))
    expect(new Set(canales.mensajes)).toEqual(new Set(['cerrada']))
  })

  it('una renovación en curso en otra pestaña no revive la sesión', async () => {
    const [a, b] = await abrirConSesion(2)
    const soltar = servidor.retener('/auth/refresh')
    const enCurso = b!.refreshAccessToken()
    const fin = enCurso.then(
      (r) => b!.sesion().setAccessToken(r.accessToken),
      () => undefined,
    )
    await enVuelo('/auth/refresh', 3)

    const salida = a!.logout()
    await reposar()
    soltar()
    await Promise.all([salida, fin])
    await reposar()

    expect(estados([a!, b!])).toEqual(['anonymous', 'anonymous'])
    expect(servidor.hayCookie()).toBe(false)
    expect(servidor.sesionViva()).toBe(false)
  })

  it('una renovación en espera de turno se abandona sin salir ni esperar', async () => {
    const [a, b, c] = await abrirConSesion(3)
    // La de C no contesta nunca y ocupa el turno; la de B queda en cola detrás.
    servidor.retener('/auth/refresh')
    void c!.refreshAccessToken().catch(() => undefined)
    await enVuelo('/auth/refresh', 4)
    const abandonada = expect(b!.refreshAccessToken()).rejects.toMatchObject({
      name: 'SesionCerrada',
    })
    const antes = servidor.peticiones.length

    void a!.logout()
    await abandonada
    await reposar()

    expect(servidor.peticiones).toHaveLength(antes)
    expect(estados([b!, c!])).toEqual(['anonymous', 'anonymous'])
  })

  it('si el cierre no llega al servidor, la cookie viva no devuelve la sesión a nadie', async () => {
    const [a, b] = await abrirConSesion(2)
    servidor.caducar(b!.sesion().accessToken)
    const soltar = servidor.retener('/datos')
    const enCurso = b!.apiFetch('/datos').catch(() => undefined)
    await enVuelo('/datos')
    servidor.caida.add('/auth/logout')

    await a!.logout()
    await reposar()
    soltar()
    await enCurso
    await reposar()

    expect(estados([a!, b!])).toEqual(['anonymous', 'anonymous'])
  })

  it('cambiar la contraseña también las lleva al login', async () => {
    const [a, b] = await abrirConSesion(2)

    await a!.cambiarContrasena('vieja', 'Nueva-clave-123')
    await reposar()

    expect(estados([a!, b!])).toEqual(['anonymous', 'anonymous'])
  })

  it('si el cambio de contraseña falla nadie sale', async () => {
    const [a, b] = await abrirConSesion(2)
    servidor.caida.add('/auth/password')

    await expect(a!.cambiarContrasena('vieja', 'Nueva-clave-123')).rejects.toThrow()
    await reposar()

    expect(estados([a!, b!])).toEqual(['authenticated', 'authenticated'])
  })
})

describe('entrar con otra cuenta en otra pestaña', () => {
  it('las pestañas abiertas pasan a la cuenta nueva', async () => {
    const [a] = await abrirConSesion(1)
    const otra = await abrirPestana()

    await otra.login('8', 'clave')
    await reposar()

    expect(a!.sesion().user?.id).toBe('8')
    expect(servidor.revocaciones()).toBe(0)
  })

  it('una pestaña sin sesión no renueva por el aviso', async () => {
    const a = await abrirPestana()
    a.sesion().clear()
    const otra = await abrirPestana()

    await otra.login('8', 'clave')
    await reposar()

    expect(a.sesion().status).toBe('anonymous')
    expect(servidor.peticiones).toEqual(['/auth/login'])
  })
})
