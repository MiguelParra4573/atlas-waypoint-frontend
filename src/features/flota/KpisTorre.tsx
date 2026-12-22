interface Props {
  conSenal: number
  total: number
  activos: number
  disponibles: number
  alertasSinReconocer: number | null
  alertasAbiertas: number | null
}

function Kpi({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="kpi">
      <span className="a-cap">{titulo}</span>
      <p>
        <span className="kpi__valor num">{valor}</span> <span className="muted">{nota}</span>
      </p>
    </div>
  )
}

/** Cifras de la franja superior: solo lo que se calcula con los datos que ya tiene el cliente. */
export function KpisTorre({
  conSenal,
  total,
  activos,
  disponibles,
  alertasSinReconocer,
  alertasAbiertas,
}: Props) {
  return (
    <section className="kpis" aria-label="Indicadores">
      <Kpi titulo="Vehículos con señal" valor={String(conSenal)} nota={`de ${total}`} />
      <Kpi titulo="Activos" valor={String(activos)} nota="con entrega en curso" />
      <Kpi titulo="Disponibles" valor={String(disponibles)} nota="sin entrega en curso" />
      <Kpi
        titulo="Alertas sin reconocer"
        valor={alertasSinReconocer === null ? '—' : String(alertasSinReconocer)}
        nota={alertasAbiertas === null ? '' : `de ${alertasAbiertas} abiertas`}
      />
    </section>
  )
}
