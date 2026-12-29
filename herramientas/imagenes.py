#!/usr/bin/env python3
# Hornea en PNG los íconos del menú y las piezas de ajedrez con el trazo a mano (filtro #sketch),
# para que el teléfono no tenga que calcularlo. Ejecutar de nuevo si cambia algún dibujo:
#   python3 herramientas/imagenes.py
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

assets = pathlib.Path(__file__).resolve().parent.parent / 'app/src/main/assets'
with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 400, 'height': 800})
    page.goto((assets / 'index.html').as_uri())
    items = page.evaluate('''() => {
        const found = {};
        for (const [list, attr] of [['#tiles', 'g'], ['.minis', 'm']])
            for (const b of document.querySelectorAll(list + ' button'))
                found[b.dataset[attr]] = b.querySelector('.vec').innerHTML;
        for (const p of 'pnbrqkPNBRQK')
            found[(p === p.toLowerCase() ? 'b' : 'w') + p.toLowerCase()] = new DOMParser()
                .parseFromString(piece(p), 'text/html').querySelector('.vec').innerHTML;
        return found;
    }''')
    page.add_style_tag(content='html,body{background:transparent!important}body>*:not(#bake):not(svg[width="0"]){display:none!important}')
    page.evaluate('document.body.insertAdjacentHTML("beforeend", \'<div id="bake" style="position:fixed;left:0;top:0;width:228px;height:228px"></div>\')')
    for name, art in items.items():
        page.evaluate('''art => document.getElementById('bake').innerHTML = `<svg width="228" height="228" viewBox="-4 -4 108 108"
            stroke-linejoin="round" stroke-linecap="round"><g style="filter:url(#sketch)">${art}</g></svg>`''', art)
        page.wait_for_timeout(100)
        target = assets / 'img' / f'{name}.png'
        page.locator('#bake').screenshot(path=str(target), omit_background=True)
        Image.open(target).quantize(128, method=Image.Quantize.FASTOCTREE).save(target, optimize=True)
    print(len(items), 'imágenes')
