/** Iconos disponibles para los botones (Lucide, dibujados como clases `.i-*` en atlas.css). */
export const CLASE_ICONO = {
  ajustes: 'i-settings',
  asignar: 'i-link',
  calendario: 'i-calendar-days',
  cancelar: 'i-x',
  celular: 'i-smartphone',
  confirmar: 'i-check',
  conectar: 'i-signal',
  contrasena: 'i-key',
  copiar: 'i-copy',
  crear: 'i-plus',
  darDeBaja: 'i-ban',
  descargar: 'i-download',
  deshacer: 'i-undo-2',
  editar: 'i-pencil',
  eliminar: 'i-trash',
  gps: 'i-pin',
  guardar: 'i-save',
  ingresar: 'i-log-in',
  liberar: 'i-link-off',
  menu: 'i-menu',
  poligono: 'i-pentagon',
  primera: 'i-chevrons-left',
  reintentar: 'i-rotate-ccw',
  revisar: 'i-eye',
  siguiente: 'i-right',
  subir: 'i-upload',
  ultima: 'i-chevrons-right',
  volver: 'i-left',
} as const

/** Nombre por acción: la misma acción lleva el mismo icono en toda la aplicación. */
export type NombreIcono = keyof typeof CLASE_ICONO
