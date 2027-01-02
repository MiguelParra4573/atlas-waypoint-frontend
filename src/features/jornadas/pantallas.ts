/**
 * Pantallas vecinas de la lista. Mientras no existan su ruta en `app/routes.tsx`, quedan en `false`
 * y la lista no ofrece cómo llegar: nada de enlaces a páginas inexistentes.
 */
export const PANTALLAS_DE_JORNADA: { detalle: boolean; planificar: boolean } = {
  /** `/jornadas/:id`. */
  detalle: false,
  /** `/jornadas/planificar`. */
  planificar: false,
}
