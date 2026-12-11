import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  ShieldCheck,
  Activity,
  Camera,
  FileText,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/landing.css';

function HomePage() {
  const { isLoggedIn, rol } = useAuth();

  const rutaPrincipal = !isLoggedIn
    ? '/reservar'
    : rol === 'fisioterapeuta'
      ? '/fisio/dashboard'
      : rol === 'admin'
        ? '/admin/dashboard'
        : '/rutinas';

  const textoBotonPrincipal = !isLoggedIn
    ? 'Reservar cita presencial'
    : rol === 'fisioterapeuta'
      ? 'Abrir Panel Clínico'
      : rol === 'admin'
        ? 'Abrir Gobierno Clínico'
        : 'Ir a Mis Rutinas 3D';

  return (
    <div className="landing-wrapper">
      {/* HERO ASIMÉTRICO CON ARTEFACTO BIOMECÁNICO REAL */}
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <h1>
            Fisioterapia presencial y{' '}
            <span className="landing-hero-highlight">rehabilitación guiada por visión 3D</span>, en
            una misma historia clínica.
          </h1>

          <p className="landing-lead">
            Reserva consulta con fisioterapeutas colegiados y realiza tus ejercicios en casa con
            corrección articular en tiempo real desde la cámara de tu portátil o móvil, sin sensores
            adicionales.
          </p>

          <div className="landing-cta-row">
            <Link to={rutaPrincipal} className="boton-primario">
              {textoBotonPrincipal} <ArrowRight size={17} />
            </Link>

            {!isLoggedIn ? (
              <Link to="/login" className="boton-secundario">
                Acceder a mi cuenta
              </Link>
            ) : (
              rol === 'paciente' && (
                <Link to="/reservar" className="boton-secundario">
                  Nueva cita en clínica
                </Link>
              )
            )}
          </div>

          <ul className="landing-guarantees">
            <li>
              <ShieldCheck size={17} />
              Inferencia local en tu navegador (ningún vídeo sale de tu dispositivo)
            </li>
            <li>
              <Activity size={17} />
              Geometría vectorial 3D invariante al ángulo de cámara
            </li>
          </ul>
        </div>

        {/* Vista previa del motor biomecánico 3D de FisioFit */}
        <div className="biomech-showcase" aria-label="Demostración del visor biomecánico 3D">
          <div className="biomech-topbar">
            <span className="biomech-topbar-title">
              <span className="biomech-live-dot" />
              Sentadilla Terapéutica &middot; Pauta LCA
            </span>
            <span className="biomech-wasm-tag tabular-nums">WASM 3D &middot; 30 FPS</span>
          </div>

          <div className="biomech-stage">
            <svg
              className="biomech-svg"
              viewBox="0 0 420 220"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="Esqueleto biomecánico midiendo flexión de rodilla a 92 grados y tronco vertical"
            >
              {/* Retícula clínica de referencia */}
              <line x1="30" y1="196" x2="390" y2="196" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
              <line
                x1="195"
                y1="20"
                x2="195"
                y2="196"
                stroke="rgba(136,212,152,0.28)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Halo concéntrico de rango objetivo en rodilla */}
              <circle
                cx="255"
                cy="128"
                r="28"
                fill="rgba(136, 212, 152, 0.14)"
                stroke="#88D498"
                strokeWidth="2"
              />

              {/* Segmentos anatómicos: hombro -> cadera -> rodilla -> tobillo */}
              <path
                d="M180 46 L195 112"
                stroke="#88D498"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M195 112 L255 128 L238 188"
                stroke="#00B3B3"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Brazo equilibrando */}
              <path
                d="M180 46 L232 68 L266 64"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Articulaciones clave */}
              <circle cx="176" cy="26" r="9" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" />
              <circle cx="180" cy="46" r="5" fill="#FFFFFF" />
              <circle cx="195" cy="112" r="5.5" fill="#88D498" />
              <circle cx="255" cy="128" r="6.5" fill="#88D498" />
              <circle cx="238" cy="188" r="5" fill="#FFFFFF" />

              {/* Etiquetas de medición en vivo */}
              <rect x="278" y="106" width="112" height="38" rx="7" fill="#132A2D" stroke="#285458" />
              <text x="288" y="122" fill="#8CA8AA" fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="600">
                FLEXIÓN RODILLA
              </text>
              <text x="288" y="137" fill="#88D498" fontSize="13" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="700">
                92° · En objetivo
              </text>

              <rect x="44" y="66" width="118" height="38" rx="7" fill="#132A2D" stroke="#285458" />
              <text x="54" y="82" fill="#8CA8AA" fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="600">
                TRONCO VERTICAL
              </text>
              <text x="54" y="97" fill="#FFFFFF" fontSize="12.5" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="700">
                14° · Sin compensar
              </text>
            </svg>
          </div>

          <div className="biomech-metrics-bar tabular-nums">
            <div className="biomech-metric">
              <span>Progreso Serie</span>
              <strong>2 / 3 &middot; 08 / 10 reps</strong>
            </div>
            <div className="biomech-metric">
              <span>Rango Articular</span>
              <strong className="ok">88° – 174° ROM</strong>
            </div>
            <div className="biomech-metric">
              <span>Control Dolor</span>
              <strong>EVA 2 / 10</strong>
            </div>
          </div>
        </div>
      </section>

      {/* CONTINUIDAD ASISTENCIAL EN 2 PLANOS (CONSULTA <-> DOMICILIO) */}
      <section className="continuity-section">
        <div className="continuity-header">
          <h2>Un circuito clínico continuo entre la camilla y tu casa</h2>
          <p>
            Lo que ocurre entre una sesión presencial y la siguiente determina la recuperación.
            FisioFit conecta al profesional colegiado con cada repetición domiciliaria.
          </p>
        </div>

        <div className="continuity-ledger">
          <div className="continuity-column">
            <div className="continuity-col-head">
              <h3>En Consulta Presencial</h3>
              <span className="teal-pill">Clínica</span>
            </div>
            <ul className="continuity-list">
              <li>
                <CalendarCheck size={18} />
                <div>
                  <strong>Agenda por profesional colegiado sin solapes</strong>
                  <span>
                    Elección de fisioterapeuta, horarios reales según disponibilidad y bloqueos de
                    clínica en tiempo real.
                  </span>
                </div>
              </li>
              <li>
                <FileText size={18} />
                <div>
                  <strong>Historia evolutiva estructurada (Notas SOAP)</strong>
                  <span>
                    Registro clínico Subjetivo, Objetivo, Análisis y Plan vinculado a cada consulta
                    presencial.
                  </span>
                </div>
              </li>
              <li>
                <Activity size={18} />
                <div>
                  <strong>Prescripción con vídeos HD y reglas articulares a medida</strong>
                  <span>
                    Catálogo demostrativo en español donde el fisioterapeuta ajusta rangos en grados
                    y tiempos isométricos para tu lesión.
                  </span>
                </div>
              </li>
            </ul>
          </div>

          <div className="continuity-column continuity-column-tint">
            <div className="continuity-col-head">
              <h3>En Casa con Visión 3D</h3>
              <span className="mint-pill">Telerehabilitación</span>
            </div>
            <ul className="continuity-list">
              <li>
                <Camera size={18} />
                <div>
                  <strong>Conteo automático y detección de compensaciones</strong>
                  <span>
                    Distingue repeticiones limpias de aquellas en las que inclinas el tronco o
                    acortas el recorrido, tanto en directo como subiendo vídeo.
                  </span>
                </div>
              </li>
              <li>
                <AlertTriangle size={18} />
                <div>
                  <strong>Escala clínica EVA (0–10) con alerta temprana</strong>
                  <span>
                    Si registras dolor intenso (EVA &ge; 7), tu fisioterapeuta recibe un aviso
                    prioritario en su bandeja clínica para ajustar tu pauta.
                  </span>
                </div>
              </li>
              <li>
                <ShieldCheck size={18} />
                <div>
                  <strong>Privacidad sanitaria por diseño (RGPD Art. 9)</strong>
                  <span>
                    La red neuronal se ejecuta localmente mediante WebAssembly: solo se guardan tus
                    métricas angulares en grados, nunca tu imagen.
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {!isLoggedIn && (
          <div className="privacy-cta-band">
            <div className="privacy-cta-copy">
              <h2>Empieza tu tratamiento con seguimiento objetivo</h2>
              <p>
                Crea tu cuenta de paciente en menos de un minuto para reservar cita con tu
                fisioterapeuta y recibir tus pautas interactivas.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link to="/registro" className="boton-primario">
                Crear cuenta de paciente
              </Link>
              <Link to="/reservar" className="boton-secundario">
                Ver disponibilidad
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default HomePage;
