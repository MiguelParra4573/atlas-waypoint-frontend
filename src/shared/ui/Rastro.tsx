import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType, type Location } from 'react-router'
import { OrigenContext, type Origen } from './origen'

/** Por entrada del historial, para que recargar la página no olvide de dónde se venía. */
const CLAVE = 'atlas.origenes'
const MAXIMO = 50

function leer(): Record<string, Origen> {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}') as Record<string, Origen>
  } catch {
    return {}
  }
}

function guardar(entrada: string, origen: Origen) {
  const resto = Object.entries(leer()).filter(([otra]) => otra !== entrada)
  const todas = [...resto, [entrada, origen]].slice(-MAXIMO)
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(todas)))
  } catch {
    // Sin almacenamiento solo se pierde el recuerdo al recargar.
  }
}

interface Vista {
  location: Location
  origen: Origen | null
}

function siguiente(previa: Vista, location: Location, tipo: string): Origen | null {
  if (tipo === 'POP') return leer()[location.key] ?? null
  if (tipo === 'REPLACE') return previa.origen
  // Filtrar o paginar apila entradas en la misma pantalla: el origen queda un paso más atrás.
  if (previa.location.pathname === location.pathname) {
    return previa.origen && { a: previa.origen.a, pasos: previa.origen.pasos + 1 }
  }
  return { a: previa.location.pathname + previa.location.search, pasos: 1 }
}

/** Envuelve todas las rutas y anota desde dónde se llega a cada una (ver `useVolver`). */
export function Rastro() {
  const location = useLocation()
  const tipo = useNavigationType()
  const [vista, setVista] = useState<Vista>(() => ({
    location,
    origen: leer()[location.key] ?? null,
  }))
  if (vista.location !== location) {
    setVista({ location, origen: siguiente(vista, location, tipo) })
  }

  useEffect(() => {
    // La primera entrada de una pestaña se llama siempre igual: no se guarda.
    if (vista.origen && vista.location.key !== 'default') guardar(vista.location.key, vista.origen)
  }, [vista])

  return (
    <OrigenContext value={vista.origen}>
      <Outlet />
    </OrigenContext>
  )
}
