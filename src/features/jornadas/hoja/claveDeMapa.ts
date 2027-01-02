import type { Jornada } from '../types'

/** Otra versión de la ruta es otro mapa, que hay que volver a esperar. */
export const claveDeMapa = (j: Jornada) => `${j.id}:${j.version}`
