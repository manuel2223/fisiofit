import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

const COLORS = ['#008080', '#88D498', '#2F4858', '#005A5A', '#4A7C59'];

function DashboardStats({ stats, cargando }) {
  if (cargando) {
    return <div className="stats-skeleton skeleton-block" />;
  }

  if (!stats) return null;

  const alertasPendientes = stats.alertasPendientes ?? 0;

  return (
    <div className="stats-container">
      {/* Lámina unificada de indicadores clínicos (sin tarjetas con bordes laterales) */}
      <section className="metrics-ledger tabular-nums" aria-label="Resumen operativo del fisioterapeuta">
        <div className="metric-cell">
          <span className="metric-label">Sesiones Hoy</span>
          <div className="metric-value">{stats.citasHoy}</div>
          <span className="metric-foot">Pacientes en agenda hoy</span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">Cartera Activa</span>
          <div className="metric-value">{stats.totalPacientes}</div>
          <span>
            <span className="mint-pill">Seguimiento activo</span>
          </span>
        </div>

        <div className={`metric-cell ${alertasPendientes > 0 ? 'alert-tint' : ''}`}>
          <span className="metric-label">Alertas EVA &ge; 7</span>
          <div className={`metric-value ${alertasPendientes > 0 ? 'texto-peligro' : ''}`}>
            {alertasPendientes}
          </div>
          <span className="metric-foot">
            {alertasPendientes > 0 ? 'Requieren revisión clínica' : 'Sin dolor agudo pendiente'}
          </span>
        </div>

        <div className="metric-cell">
          <span className="metric-label">Actividad Estimada</span>
          <div className="metric-value">{stats.citasHoy * 40}&euro;</div>
          <span className="metric-foot">Previsión de sesiones hoy</span>
        </div>
      </section>

      {/* GRÁFICOS */}
      <div className="charts-grid">
        <div className="chart-card tarjeta">
          <h3>Actividad de la Semana</h3>
          <div style={{ width: '100%', height: 265 }}>
            <ResponsiveContainer>
              <BarChart data={stats.graficoSemanal}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE6E6" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #DCE6E6',
                    boxShadow: '0 4px 12px rgba(18,35,36,0.08)'
                  }}
                  cursor={{ fill: '#E8F4F4' }}
                />
                <Bar dataKey="citas" name="Citas" fill="#008080" radius={[5, 5, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card tarjeta">
          <h3>Distribución por Tipo de Sesión</h3>
          <div style={{ width: '100%', height: 265 }}>
            {stats.graficoTipos && stats.graficoTipos.length > 0 ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={stats.graficoTipos}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={78}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {stats.graficoTipos.map((entry, index) => (
                      <Cell key={`cell-${entry.name || index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  fontSize: '0.88rem',
                  color: 'var(--color-texto-secundario)'
                }}
              >
                Sin sesiones registradas todavía
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardStats;
