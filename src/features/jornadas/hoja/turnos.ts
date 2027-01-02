/** Deja correr a lo sumo `maximo` tareas a la vez; las demás esperan su turno. */
export function porTurnos(maximo: number) {
  let activas = 0
  const espera: (() => void)[] = []
  return async <T>(tarea: () => Promise<T>): Promise<T> => {
    if (activas < maximo) activas++
    else await new Promise<void>((seguir) => espera.push(seguir))
    try {
      return await tarea()
    } finally {
      // El turno pasa directo al siguiente, sin soltarse: nadie se cuela.
      const siguiente = espera.shift()
      if (siguiente) siguiente()
      else activas--
    }
  }
}
