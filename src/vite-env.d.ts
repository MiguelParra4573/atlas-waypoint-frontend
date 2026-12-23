/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_MAPA_TESELAS_URL?: string
  readonly VITE_MAPA_CLAVE?: string
  readonly VITE_MAPA_ATRIBUCION?: string
  readonly VITE_MAPA_TAMANO_TESELA?: string
  readonly VITE_MAPA_ZOOM_MAXIMO?: string
  readonly VITE_MAPA_TRAFICO_URL?: string
  readonly VITE_MAPA_TRAFICO_ATRIBUCION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
