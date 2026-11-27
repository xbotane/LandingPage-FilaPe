# FilaPe · Landing Page

Prototipo académico (UPC) de FilaPe: turnos virtuales para trámites en entidades públicas.
Es una página estática (HTML, CSS y JavaScript sin frameworks) lista para publicarse en GitHub Pages.

> Las entidades, sedes, colas y tiempos son simulados. FilaPe no es un servicio oficial.

## Cómo abrirla

- **GitHub Pages:** sube el contenido de esta carpeta a la raíz del repositorio (o a `/docs`) y activa Pages en *Settings → Pages*.
  URL publicada: [PENDIENTE: indicar URL de GitHub Pages]
- **En local:** `python3 -m http.server 8000` dentro de esta carpeta y abre `http://localhost:8000`.

## Estructura

```
index.html            Página única con todas las secciones (navegación por #ancla)
css/styles.css        Guía de estilo: colores, tipografía, componentes y breakpoints
js/data.js            Datos de demostración (entidades, sedes, cola, credenciales)
js/app.js             Lógica: asistente, Mi turno, familiares, panel de la sede
js/vendor/qrcode.js   Generador de QR (MIT, Kazuhiko Arase)
assets/img/           Ilustraciones SVG propias, logo y favicon
assets/fonts/         Roboto (OFL) en woff2
tools/build-sprite.py Regenera el sprite de íconos de index.html
```

## Secciones

| Sección | Qué permite |
|---|---|
| Inicio | Hero, ventajas, entidades disponibles, «¿Cómo funciona?» y QR para abrir en el celular |
| Generar turno | Asistente de 4 pasos: DNI → entidad, trámite y sede → atención preferente → confirmación |
| Mi turno | Posición, personas antes, tiempo estimado, hora sugerida de salida, «Ya llegué», «Necesito más tiempo», cancelar, comprobante con QR (PNG), estado de la sede y avisos |
| Atención preferente | Condiciones, documentos, base legal y trámites que no la admiten |
| Familiares | Autorizar con código, quitar acceso, sacar turnos a nombre del titular |
| Panel de la sede | Acceso con bloqueo tras 3 intentos, cola por trámite, llamar siguiente (prioridad preferente), validar comprobante, no presentado, reasignar módulo y contingencia sin conexión |
| Ayuda | Preguntas frecuentes |

## Datos para la demostración

- Persona titular: **Teresa Rojas Quispe** · DNI 08451236 · celular 987654321
- Familiar: **Andrés Espinoza** · DNI 45879632 · celular 987654210 · código de vinculación 482915
- Panel: usuario `modulo3.central` · contraseña `FilaPe2026`
- Comprobantes de prueba: `FP-A063-2HX8` (válido) y `FP-Z999-0000` (no válido)

El botón **Demostración** (abajo a la derecha) simula: entrar como Teresa o Andrés, pausar o avanzar la cola,
cerrar el módulo 1, un retraso de 5 minutos, vaciar la cola, sin conexión, falla del servicio y reiniciar todo.

Reglas del cálculo: tiempo = personas antes × minutos por atención ÷ módulos que atienden el trámite;
sobre 30 minutos se redondea a múltiplos de 5. Se avisa cuando el tiempo cambia más de 15 minutos.
La cola avanza cada 9 s y los datos se refrescan cada 5 s. La tolerancia de 10 minutos dura 60 s en la demostración.

## Accesibilidad

Objetivo WCAG 2.2 AA: texto A / A+ / A++ (16, 20 y 24 px) que se recuerda, foco visible amarillo con borde oscuro,
controles de 48 px, estados con texto e ícono, anuncios para lectores de pantalla, diálogos con foco controlado,
sin desplazamiento horizontal en 390 px y sin animaciones si el sistema pide reducir movimiento.

## Créditos y licencias

- Íconos: Material Symbols (Google), licencia Apache 2.0.
- Tipografía: Roboto (Google), SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
- QR: qrcode-generator de Kazuhiko Arase, licencia MIT (cabecera en `js/vendor/qrcode.js`).
- Ilustraciones: hechas para este proyecto.
