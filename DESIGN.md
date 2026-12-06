# FisioFit 2.0 — Sistema de Diseño Clínico (`DESIGN.md`)

## 1. Identidad Visual y Propósito
**FisioFit** combina dos mundos de uso diferenciados:
- **Operate (Gestión Clínica — Paneles de Fisio, Admin y Reserva):** Escaneabilidad inmediata, densidad limpia, contraste WCAG AA y jerarquía tabular clara para agendas, notas SOAP, alertas de dolor EVA y registros de auditoría RGPD.
- **Operate + Tiempo Real (Telerehabilitación IA):** Alto contraste a 2 metros de distancia de la cámara, tipografía numérica tabular (`font-variant-numeric: tabular-nums`) para ángulos y repeticiones, modo pantalla completa inmersivo y feedback cromático inequívoco.

## 2. Paleta y Tokens Semánticos
Se preserva y refina la identidad verde agua clínica original (`#008080` y `#88D498`), eliminando grises neutros puros sobre fondos tintados y sustituyéndolos por grises pizarra ligeramente atemperados al tono clínico:

| Token CSS | Valor | Uso Principal |
| :--- | :--- | :--- |
| `--color-principal` | `#008080` | Marca principal, cabeceras activas, foco, navegación clínica |
| `--color-principal-hover` | `#006666` | Hover sobre acciones primarias oscuras |
| `--color-principal-suave` | `#E6F4F4` | Superficies tintadas sutiles, badges informativos, estados seleccionados |
| `--color-acento` | `#88D498` | Acción cálida positiva, indicadores de completitud |
| `--color-acento-hover` | `#6EC280` | Estado hover de botones de acento |
| `--color-acento-texto` | `#0B3B24` | Texto de alto contraste (>=7:1) sobre `--color-acento` |
| `--color-fondo` | `#F6F9F9` | Lienzo base reposado para lectura clínica prolongada |
| `--color-superficie` | `#FFFFFF` | Tarjetas operativas, tablas y paneles |
| `--color-texto` | `#16292A` | Texto primario de lectura (contraste >13:1) |
| `--color-texto-secundario` | `#4A6365` | Subtítulos, metadatos, etiquetas secundarias (>=5.5:1) |
| `--color-borde` | `#DAE5E5` | Divisor estructural sutil |
| `--color-exito` | `#15803D` | Postura IA válida, cita completada, EVA leve (0–3) |
| `--color-aviso` | `#B45309` | Compensación postural, cita pendiente, EVA moderado (4–6) |
| `--color-peligro` | `#B91C1C` | Alerta clínica urgente EVA >= 7, error formulario, baja/cancelación |

## 3. Tipografía y Datos Numéricos
- **Familia base:** `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`.
- **Números tabulares obligatorios (`tabular-nums`):** Aplicados en KPIs, horarios (`09:30`), grados articulares (`94°`), contadores de series/repeticiones (`2/3 · 08/10`) y escala EVA (`8/10`) para evitar saltos horizontales de layout en tiempo real.
- **Medida de línea:** `65ch–72ch` en notas SOAP, motivos de consulta y consentimientos RGPD.

## 4. Movimiento e Interacción (Principios de Ingeniería de Diseño)
- **Curvas personalizadas:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` para entradas y respuestas inmediatas (`150ms–220ms`); nunca `transition: all` ni `ease-in`.
- **Feedback táctil en botones:** `:active { transform: scale(0.98); }` con transición explícita sobre `transform`, `background-color` y `border-color`.
- **Accesibilidad motriz:** Respeto completo a `@media (prefers-reduced-motion: reduce)` y `@media (hover: hover) and (pointer: fine)`.
- **Superficies del navegador:** Selección de texto (`::selection`), anillos `:focus-visible`, barras de desplazamiento y acentos de controles nativos tematizados con `--color-principal`.
