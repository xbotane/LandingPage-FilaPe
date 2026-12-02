# Pruebas de aceptación automatizadas — FilaPe

Esta carpeta contiene el script reproducible de las 60 pruebas de aceptación (PA-01 a PA-60, derivadas de los 60 escenarios Gherkin de las 30 Historias de Usuario core) y los resultados de su ejecución en Desktop (`1440 x 900`) y Mobile (`390 x 844`).

## Archivos incluidos
- `pruebas_aceptacion.py`: suite automatizada con Playwright + Chromium.
- `resultados-desktop.json`: resultado de los 60 casos en Desktop (60/60 `Cumple`).
- `resultados-mobile.json`: resultado de los 60 casos en Mobile (60/60 `Cumple`).

## Cómo volver a ejecutar sobre GitHub Pages
```bash
pip install playwright
python -m playwright install chromium
python tests/pruebas_aceptacion.py --url https://xbotane.github.io/LandingPage-FilaPe/
```
