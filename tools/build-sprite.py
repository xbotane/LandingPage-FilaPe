#!/usr/bin/env python3
"""Genera el sprite de íconos de FilaPe y lo inserta en index.html.

Los íconos son Material Symbols Outlined (Apache 2.0). El script busca los
nombres usados en index.html (href="#i-nombre") y en js/app.js (ico('nombre'))
y arma un <symbol> por cada uno entre los marcadores
<!-- SPRITE:START --> y <!-- SPRITE:END -->.

Uso:
  npm install @material-symbols/svg-400
  python3 tools/build-sprite.py node_modules/@material-symbols/svg-400/outlined
"""
import re
import sys
import pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def nombres_usados():
    html = (RAIZ / 'index.html').read_text(encoding='utf-8')
    js = (RAIZ / 'js' / 'app.js').read_text(encoding='utf-8')
    sin_sprite = re.sub(r'<!-- SPRITE:START -->.*?<!-- SPRITE:END -->', '', html, flags=re.S)
    usados = set(re.findall(r'#i-([a-z0-9_]+(?:-fill)?)', sin_sprite))
    usados |= set(re.findall(r"ico\('([a-z0-9_]+(?:-fill)?)'", js))
    usados |= set(re.findall(r"ico: '([a-z0-9_]+)'", js))
    usados |= set(re.findall(r"#i-([a-z0-9_]+)", js))
    usados |= set(re.findall(r"icono: '([a-z0-9_]+)'", (RAIZ / 'js' / 'data.js').read_text(encoding='utf-8')))
    return sorted(usados)


def path_de(archivo):
    svg = archivo.read_text(encoding='utf-8')
    return ''.join(re.findall(r'<path d="[^"]+"/>', svg))


def main():
    base = pathlib.Path(sys.argv[1])
    simbolos, faltan = [], []
    for nombre in nombres_usados():
        archivo = base / (nombre + '.svg')
        if not archivo.exists():
            faltan.append(nombre)
            continue
        simbolos.append(f'<symbol id="i-{nombre}" viewBox="0 -960 960 960">{path_de(archivo)}</symbol>')
    if faltan:
        sys.exit('No existen estos íconos: ' + ', '.join(faltan))
    sprite = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + ''.join(simbolos) + '</svg>'
    index = RAIZ / 'index.html'
    html = index.read_text(encoding='utf-8')
    nuevo = re.sub(r'<!-- SPRITE:START -->.*?<!-- SPRITE:END -->',
                   lambda m: '<!-- SPRITE:START -->' + sprite + '<!-- SPRITE:END -->', html, flags=re.S)
    index.write_text(nuevo, encoding='utf-8')
    print(f'{len(simbolos)} íconos en el sprite')


if __name__ == '__main__':
    main()
