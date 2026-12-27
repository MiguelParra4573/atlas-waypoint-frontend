import type { ResultadoReconocimiento } from './alertasApi'

const alertas = (n: number) => (n === 1 ? '1 alerta' : `${n} alertas`)
const yaNo = (n: number) => (n === 1 ? '1 ya no estaba pendiente' : `${n} ya no estaban pendientes`)

/** Qué pasó al reconocer, en una frase. */
export function mensajeReconocimiento({
  reconocidas,
  omitidas,
  pendientes,
  error,
}: ResultadoReconocimiento): string {
  const partes: string[] = []
  if (reconocidas > 0) {
    partes.push(`${alertas(reconocidas)} ${reconocidas === 1 ? 'reconocida' : 'reconocidas'}`)
  } else if (omitidas > 0) {
    partes.push('No se reconoció ninguna')
  }
  if (omitidas > 0) partes.push(yaNo(omitidas))
  if (error) partes.push(`${alertas(pendientes)} sin reconocer: ${error.message}`)
  return partes.join('; ')
}
