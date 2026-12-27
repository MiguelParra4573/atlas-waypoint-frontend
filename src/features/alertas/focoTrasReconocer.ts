/**
 * Reconocer hace desaparecer el botón. Se llama al pulsarlo, cuando todavía está en su sitio, y
 * devuelve cómo llevar el foco a la siguiente alerta del bloque o, si no hay, a su título. Se marcan
 * con `data-foco`: `bloque`, `alerta` y `titulo`.
 */
export function focoTrasReconocer(boton: HTMLElement): () => void {
  const bloque = boton.closest('[data-foco="bloque"]')
  const alertas = [...(bloque?.querySelectorAll<HTMLElement>('[data-foco="alerta"]') ?? [])]
  const actual = boton.closest<HTMLElement>('[data-foco="alerta"]')
  const siguiente = alertas[actual ? alertas.indexOf(actual) + 1 : 0]
  const titulo = bloque?.querySelector<HTMLElement>('[data-foco="titulo"]')
  return () => {
    // Si ya se fue a otra parte, no se le quita el foco.
    const foco = document.activeElement
    if (foco && foco !== document.body && foco !== boton) return
    const destino = siguiente?.isConnected ? siguiente : titulo
    destino?.focus()
  }
}
