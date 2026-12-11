# FisioFit 2.0 — Sistema de Diseño Clínico (`DESIGN.md`)

## 1. Arquitectura de Navegación Híbrida (*AppShell*)
- **Topbar Horizontal Refinada (Web Pública y Rol Paciente):** Experiencia cercana, ligera y directa para reserva de citas y acceso a pautas domiciliarias, con indicador activo inferior, cápsula de perfil y pie informativo limpio (oculto automáticamente durante la sesión inmersiva de cámara 3D `/entrenar/:id`).
- **Sidebar Clínica Lateral (Roles Fisioterapeuta y Administrador):** Consola médica profesional de 248 px fija a la izquierda (colapsable en móvil) con insignia en vivo de alertas `EVA >= 7`, navegación directa a pestañas de gobierno clínico, tarjeta de credencial sanitaria (`Nº Colegiado`) y área de trabajo sin *footer* comercial.

## 2. Jerarquía Cromática (ADN FisioFit Preservado)
Se conservan los dos colores fundacionales de FisioFit invirtiendo su peso jerárquico para transmitir autoridad sanitaria:

| Token CSS | Valor | Función en el Sistema |
| :--- | :--- | :--- |
| `--color-principal` | `#008080` | **Autoridad Primaria:** Botones de acción principal (texto blanco), pestañas activas, foco y cabeceras clínicas |
| `--color-principal-hover` | `#006666` | Hover de acciones primarias Teal |
| `--color-principal-suave` | `#E8F4F4` | Superficie tintada sutil de selección y estados activos |
| `--color-acento` | `#88D498` | **Acento Luminoso de Marca:** Indicadores IA 3D, progreso positivo, cápsulas destacadas y acentos en portada |
| `--color-acento-hover` | `#6EC280` | Hover sobre elementos de acento Menta |
| `--color-acento-texto` | `#0B3B24` | Texto oscuro de alto contraste (`>7:1`) sobre fondos Menta |
| `--color-fondo` | `#F5F8F8` | Lienzo base reposado para lectura clínica prolongada |
| `--bg-sidebar` | `#EEF4F4` | Segundo plano neutro atemperado para la Sidebar clínica |
| `--color-superficie` | `#FFFFFF` | Paneles operativos, tablas y formularios |
| `--color-texto` | `#122324` | Tinta primaria (`>14:1` sobre blanco) |
| `--color-texto-secundario` | `#466062` | Metadatos, etiquetas y subtítulos (`>=5.8:1`) |
| `--color-borde` | `#DCE6E6` | Divisor estructural fino (`1px`) en lugar de sombras apiladas |
| `--color-exito` / `--color-aviso` / `--color-peligro` | `#15803D` / `#B45309` / `#B91C1C` | Semáforo clínico (postura IA, estados de cita y escala EVA `0–3` / `4–6` / `7–10`) |

## 3. Tipografía, Superficies y Organización CSS
- **Pareja tipográfica cargada (`Google Fonts`):** `'Plus Jakarta Sans'` (`600–800`, `letter-spacing: -0.02em`) para titulares y cifras clave + `'Inter'` (`400–700`) para lectura clínica, controles y tablas, con `font-variant-numeric: tabular-nums` obligatorio en horarios, ángulos, series y EVA.
- **Arquitectura CSS en 2 Capas (`src/styles/`):**
  1. **Base Global Compartida:** `tokens.css` (variables y superficies del navegador), `primitives.css` (botones, formularios, tablas, badges, modales y cabeceras de vista unificadas) y `layout.css` (*AppShell* híbrido Topbar + Sidebar).
  2. **Hojas Específicas por Geometría:** `landing.css` (portada pública), `calendarios.css` (agenda/reserva) y `entrenamiento-hud.css` (escenario oscuro de visión 3D).
