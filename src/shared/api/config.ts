const POR_DEFECTO = 'http://localhost:8080'

/** URL base del backend, sin barra final. Se configura con `VITE_API_URL`. */
export const API_URL = (import.meta.env.VITE_API_URL ?? POR_DEFECTO).replace(/\/+$/, '')
