import { Boton } from '../../../shared/ui/Boton'
import { EnlaceInterno } from '../../../shared/ui/EnlaceInterno'

interface Props {
  volver: { a: string; texto: string }
  /** Falso mientras faltan datos o mapas. */
  lista: boolean
  rotulo?: string
}

/** Lo que se ve encima de la hoja y no se imprime. */
export function BarraDeHoja({ volver, lista, rotulo = 'Imprimir' }: Props) {
  return (
    <div className="hojas__barra">
      <EnlaceInterno a={volver.a} icono="volver" tamano="alto">
        {volver.texto}
      </EnlaceInterno>
      <span role="status">{!lista && 'Preparando la hoja…'}</span>
      <Boton
        icono="imprimir"
        variante="primaria"
        tamano="alto"
        disabled={!lista}
        onClick={() => window.print()}
      >
        {rotulo}
      </Boton>
    </div>
  )
}
