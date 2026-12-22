import { PanelAlertas } from './PanelAlertas'

export function AlertasPage() {
  return (
    <section className="pagina">
      <h1 className="a-h1" style={{ marginBottom: 16 }}>
        Alertas
      </h1>
      <PanelAlertas paginado />
    </section>
  )
}
