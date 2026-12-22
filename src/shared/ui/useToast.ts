import { createContext, useContext } from 'react'

export type TipoAviso = 'ok' | 'error'

export interface AvisosApi {
  /** Muestra un aviso breve que se retira solo. */
  avisar: (mensaje: string, tipo?: TipoAviso) => void
}

export const AvisosContext = createContext<AvisosApi | null>(null)

export function useToast(): AvisosApi {
  const api = useContext(AvisosContext)
  if (!api) throw new Error('useToast debe usarse dentro de un ToastProvider')
  return api
}
