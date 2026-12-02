#!/usr/bin/env python3
"""Pruebas de aceptación de la Landing Page de FilaPe (PA-01 a PA-60, Tabla 107).

Ejecuta los 60 escenarios Gherkin en Desktop (1440 x 900) y Mobile (390 x 844)
con un navegador real (Playwright + Chromium). Cada caso empieza con el
almacenamiento del navegador vacío, así los casos no dependen entre sí.

Uso:
  pip install playwright && python -m playwright install chromium
  python tests/pruebas_aceptacion.py --url https://xbotane.github.io/LandingPage-FilaPe/
  python tests/pruebas_aceptacion.py --url http://localhost:8000/ --solo desktop

Salida: una línea por caso y el archivo tests/resultados-<dispositivo>.json.
PA-53 espera 61 s porque la tolerancia de 10 minutos dura 60 s en la demostración.
"""
import argparse
import json
import os
import re
import sys
import time
from datetime import datetime

from playwright.sync_api import sync_playwright

DISPOSITIVOS = {
    'desktop': dict(viewport={'width': 1440, 'height': 900}),
    'mobile': dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2),
}

OBSERVADOR = """
window.__avisos = [];
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
  if (n.nodeType === 1 && n.classList.contains('aviso')) window.__avisos.push(n.innerText);
}))).observe(document.getElementById('avisos'), { childList: true });
"""


class Caso:
    def __init__(self, navegador, url, disp):
        self.url = url
        self.ctx = navegador.new_context(accept_downloads=True, **DISPOSITIVOS[disp])
        self.pg = self.ctx.new_page()
        self.errores = []
        self.pg.on('pageerror', lambda e: self.errores.append(str(e)))
        self.ir('inicio')
        self.pg.evaluate(OBSERVADOR)
        self.demo('pausa')  # la cola solo avanza cuando la prueba lo pide

    # ---- utilidades ----
    def ir(self, ruta):
        self.pg.goto(self.url + '#' + ruta)
        self.pg.wait_for_timeout(250)

    def limpiar_avisos(self):
        self.pg.evaluate("document.getElementById('avisos').innerHTML = ''")

    def clic(self, sel, forzar=False):
        self.limpiar_avisos()
        self.pg.eval_on_selector(sel, "e => e.scrollIntoView({block: 'center'})")
        self.pg.click(sel, force=forzar)
        self.pg.wait_for_timeout(150)

    def radio(self, sel):
        self.clic(sel, forzar=True)

    def txt(self, sel):
        el = self.pg.query_selector(sel)
        return re.sub(r'\s+', ' ', el.inner_text()) if el else ''

    def demo(self, accion):
        if self.pg.is_hidden('#demo-panel'):
            self.clic('#demo-btn')
        self.clic(f'[data-demo="{accion}"]')
        if accion == 'reiniciar':
            self.clic('#dlg-conf-si')
        if self.pg.is_visible('#demo-cerrar'):
            self.clic('#demo-cerrar')
        self.pg.wait_for_timeout(200)

    def avisos(self):
        return self.pg.evaluate('window.__avisos')

    def generar(self, ent='reniec', tram='dni-renovacion', sede='central', cond=None, consentir=True, para=None):
        self.ir('generar')
        if para:
            self.radio(f'#para-quien input[value="{para}"]')
        if not self.pg.input_value('#f-dni'):
            self.clic('#btn-ejemplo')
        self.clic('#btn-continuar')
        self.radio(f'#op-entidades input[value="{ent}"]')
        self.pg.select_option('#f-tramite', tram)
        self.radio(f'#op-sedes input[value="{sede}"]')
        self.clic('#btn-continuar')
        if cond:
            self.radio(f'#op-pref input[value="{cond}"]')
            if consentir and self.pg.query_selector('#f-consent'):
                self.pg.check('#f-consent')
        self.clic('#btn-continuar')
        self.pg.check('#f-reglas')
        self.clic('#btn-continuar')
        self.pg.wait_for_timeout(300)
        return self.txt('#mi-turno-cont')

    def avanzar(self, veces):
        for _ in range(veces):
            self.demo('avanzar')

    def panel(self):
        self.ir('entidades')
        self.pg.fill('#p-usuario', 'modulo3.central')
        self.pg.fill('#p-clave', 'FilaPe2026')
        self.clic('#p-entrar')
        return self.txt('#panel-cont')

    def cerrar(self):
        self.ctx.close()


# ---------------------------------------------------------------------------
# Casos: cada función recibe un Caso y devuelve (cumple, observado)
# ---------------------------------------------------------------------------
def pa01(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    t = c.txt('#paso-texto'); return t == 'Paso 2 de 4' and c.pg.is_visible('#op-entidades'), t

def pa02(c):
    c.ir('generar'); c.pg.fill('#f-dni', '1234'); c.pg.fill('#f-cel', '987654321'); c.clic('#btn-continuar')
    e = c.txt('#f-dni-err'); return e == 'El DNI debe tener 8 dígitos numéricos. Ejemplo: 12345678.' and c.txt('#paso-texto') == 'Paso 1 de 4', e

def pa03(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="migraciones"]')
    tr = c.pg.eval_on_selector_all('#f-tramite option', 'o => o.length') - 1
    c.pg.select_option('#f-tramite', index=1)
    se = c.pg.eval_on_selector_all('#op-sedes input', 'o => o.length')
    c.radio('#op-sedes input'); c.clic('#btn-continuar'); c.clic('#btn-continuar')
    boton = c.txt('#btn-continuar')
    return tr == 2 and se == 2 and boton == 'Generar turno', f'{tr} trámites, {se} sedes; botón «{boton}»'

def pa04(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="reniec"]'); c.pg.select_option('#f-tramite', 'dni-renovacion'); c.clic('#btn-continuar')
    e = c.txt('#f-sede-err'); return e == 'Elige la sede para continuar.' and c.txt('#paso-texto') == 'Paso 2 de 4', e

def pa05(c):
    t = c.generar()
    ok = 'A-072' in t and re.search(r'Posición 9', t) and '23 min' in t and 'Siguiente paso' in t
    return bool(ok), c.txt('#mt-msg')

def pa06(c):
    c.generar(); c.generar(); e = c.txt('#err-turno')
    return 'Ya tienes un turno activo' in e and 'A-072' in e and 'No se creó otro turno' in e, e

def pa07(c):
    c.generar(); c.clic('#mt-comp'); t = c.txt('#dlg-comp-cuerpo')
    datos = all(k in t for k in ['A-072', 'RENIEC', 'DNI – Renovación por caducidad', 'Sede Central – Lima', 'Fecha']) and re.search(r'FP-A072-[A-Z0-9]{4}', t)
    with c.pg.expect_download() as d:
        c.clic('[data-accion="descargar"]')
    nombre = d.value.suggested_filename
    return bool(datos) and nombre == 'comprobante-A-072.png', f'{re.search(r"FP-A072-[A-Z0-9]{4}", t).group(0)}; descarga {nombre}'

def pa08(c):
    t = c.generar(); cod = re.search(r'FP-A072-[A-Z0-9]{4}', t).group(0)
    c.panel(); c.pg.fill('#panel-codigo', cod); c.clic('#panel-validar'); r = c.txt('#panel-val-res')
    return 'Comprobante válido y vigente' in r and 'Teresa Rojas Quispe' in r and 'DNI – Renovación por caducidad' in r, f'{cod}: {r}'

def pa09(c):
    t = c.generar()
    return bool(re.search(r'Posición 9', t) and re.search(r'Personas antes de ti 8', t) and '23 min' in t), re.search(r'Posición.*?min', t).group(0)

def pa10(c):
    c.generar(); c.demo('falla'); t = c.txt('#mi-turno-cont')
    return 'El dato no está disponible en este momento.' in t and 'Última actualización a las' in t, t[t.find('El dato'):][:120]

def pa11(c):
    c.generar(); c.avanzar(1); t = c.txt('#mi-turno-cont')
    res = c.pg.query_selector('#mt-pos.resaltado') is not None
    return bool(re.search(r'Posición 8', t) and res and 'se actualiza solo' in t), 'Posición 9 → 8 resaltada; ' + re.search(r'Actualizado a las [\d:]+ · se actualiza solo', t).group(0)

def pa12(c):
    c.generar(); c.demo('offline'); t = c.txt('#mi-turno-cont')
    return 'Sin conexión: la información puede estar desactualizada.' in t and 'Último dato recibido a las' in t, t[t.find('Sin conexión'):][:110]

def pa13(c):
    t = c.generar()
    return '4 de 6 módulos atendiendo' in t and 'Para tu trámite atienden los módulos 1 y 3. La cola avanza a ritmo normal.' in t, '4 de 6 módulos; módulos 1 y 3'

def pa14(c):
    c.generar(); c.demo('modulo'); t = c.txt('#mi-turno-cont')
    return '3 de 6 módulos atendiendo' in t and '45 min' in t, '4 → 3 de 6 módulos; 23 → 45 min'

def pa15(c):
    c.generar(); c.avanzar(7)
    prox = [a for a in c.avisos() if 'Tu turno está próximo' in a]
    ok = len(prox) == 1 and 'RENIEC' in prox[0] and 'Sede Central – Lima' in prox[0] and 'A-072' in prox[0]
    return ok, f'{len(prox)} aviso: ' + (re.sub(r"\s+", " ", prox[0]) if prox else '')

def pa16(c):
    c.generar(); c.clic('#mt-avisos'); c.avanzar(6)
    prox = [a for a in c.avisos() if 'Tu turno está próximo' in a]
    t = c.txt('#mi-turno-cont')
    return not prox and 'Tu turno está próximo' in t, f'{len(prox)} avisos; tarjeta: «Tu turno está próximo»'

def pa17(c):
    c.generar(); c.clic('#mt-cancelar'); c.clic('#dlg-conf-si'); t = c.txt('#mi-turno-cont')
    return 'Turno cancelado' in t and 'Generar un nuevo turno' in t, 'Turno cancelado + Generar un nuevo turno'

def pa18(c):
    c.generar(); c.clic('#mt-cancelar'); c.clic('#dlg-conf-no'); m = c.txt('#mt-msg')
    return 'Tu turno A-072 sigue en espera en la posición 9.' in m, m

def pa19(c):
    c.generar(); c.avanzar(6); c.clic('#mt-mas'); m = c.txt('#mt-msg')
    return m.startswith('Listo: tienes 10 minutos más para llegar. Tu nuevo tiempo estimado es de') and 'conservas tu turno' in m, m

def pa20(c):
    c.generar(); c.avanzar(6); c.clic('#mt-mas'); c.clic('#mt-mas'); m = c.txt('#mt-msg')
    return m.startswith('Ya usaste tu solicitud de más tiempo en este turno.') and '10 minutos de tolerancia' in m, m

def pa21(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="reniec"]'); c.pg.select_option('#f-tramite', 'dni-renovacion'); c.radio('#op-sedes input[value="central"]')
    c.clic('#btn-continuar'); c.clic('#btn-continuar'); r = c.txt('#resumen-turno'); g = c.txt('.reglas')
    return 'RENIEC' in r and 'Entidad pública' in r and all(k in g for k in ['Vigencia', 'Tolerancia', 'Cancelación']), 'RENIEC «Entidad pública»; vigencia, tolerancia, cancelación'

def pa22(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="reniec"]'); c.pg.select_option('#f-tramite', 'dni-renovacion'); c.radio('#op-sedes input[value="central"]')
    c.clic('#btn-continuar'); c.clic('#btn-continuar'); c.clic('#btn-continuar'); e = c.txt('#f-reglas-err')
    return e == 'Confirma que leíste las reglas de uso para generar tu turno.' and c.txt('#paso-texto') == 'Paso 4 de 4', e

def pa23(c):
    c.generar(); c.avanzar(6); c.clic('#mt-llegue'); m = c.txt('#mt-msg')
    return m.startswith('Llegada registrada a las') and 'La entidad sabe que estás en la sede.' in m and 'Dirígete al Módulo' in m, m

def pa24(c):
    c.generar(); c.clic('#mt-llegue'); m = c.txt('#mt-msg')
    return m == 'Todavía no corresponde confirmar tu llegada. Faltan 8 personas, unos 23 minutos. Te avisaremos cuando estés cerca.', m

def pa25(c):
    c.generar(); c.demo('modulo'); t = c.txt('#mi-turno-cont')
    ok = 'Tu tiempo estimado cambió de 23 a 45 minutos.' in t and 'Motivo: el módulo 1 cerró temporalmente.' in t and 'Te sugerimos salir' in t
    return ok, t[t.find('Tu tiempo estimado cambió'):][:150]

def pa26(c):
    c.generar(); n = len(c.avisos()); c.demo('retraso'); t = c.txt('#mi-turno-cont')
    return '28 min' in t and c.pg.query_selector('#mt-cambio-ok') is None and len(c.avisos()) == n, 'Tiempo 23 → 28 min, sin aviso'

def pa27(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="reniec"]'); c.pg.select_option('#f-tramite', 'dni-renovacion'); c.radio('#op-sedes input[value="central"]')
    c.clic('#btn-continuar'); c.radio('#op-pref input[value="discapacidad"]'); doc = c.txt('#pref-detalle')
    c.pg.check('#f-consent'); c.clic('#btn-continuar'); c.pg.check('#f-reglas'); c.clic('#btn-continuar'); t = c.txt('#mi-turno-cont')
    return 'P-017' in t and 'Atención preferente' in t and 'Carné CONADIS o certificado de discapacidad' in doc, 'P-017 preferente; ' + doc[:90]

def pa28(c):
    t = c.generar()
    return 'A-072' in t and 'Atención preferente' not in t, 'A-072 regular, sin datos adicionales'

def pa29(c):
    t = c.generar(cond='discapacidad'); c.clic('#mt-comp'); comp = c.txt('#dlg-comp-cuerpo')
    ok = c.pg.query_selector('.turno__numero-zona .insignia--pref use') is not None and '3 min' in t and 'Ya considera la cola preferente' in t and 'Persona con discapacidad' in comp
    return ok, 'Etiqueta con texto e ícono; 3 min «Ya considera la cola preferente»; comprobante con la condición'

def pa30(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="mtc"]'); c.pg.select_option('#f-tramite', 'examen-manejo'); c.radio('#op-sedes input[value="lima-sur"]')
    c.clic('#btn-continuar'); c.radio('#op-pref input[value="adulto-mayor"]'); t = c.txt('#pref-detalle')
    return 'Este trámite no admite atención preferente en esta sede' in t and 'módulo de orientación' in t, t[:130]

def pa31(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar'); c.clic('[data-dialogo="dlg-pref-info"]')
    n = c.pg.eval_on_selector_all('#dlg-pref-lista li', 'l => l.length'); docs = c.txt('#dlg-pref-lista').count('Documento:')
    return n == 4 and docs == 4, f'{n} condiciones con {docs} documentos'

def pa32(c):
    c.generar(cond='gestante'); c.clic('#mt-pref'); t = c.txt('#mt-pref-det')
    return t.startswith('Al llegar, presenta: Carné de control prenatal.') and 'El personal confirmará tu prioridad' in t, t[:110]

def pa33(c):
    c.panel(); c.clic('#panel-llamar'); c.clic('#panel-conf-pref'); m = c.txt('#panel-msg')
    return m == 'Prioridad confirmada para el turno P-015. Se mantiene en la cola preferente.', m

def pa34(c):
    c.panel(); c.clic('#panel-llamar'); c.clic('#panel-no-acr'); m = c.txt('#panel-msg')
    return m == 'El turno P-015 pasó a la cola regular en la posición 5, según su hora de registro (09:53).', m

def pa35(c):
    pasos = []
    c.ir('generar'); pasos.append(c.txt('#paso-texto')); c.clic('#btn-ejemplo'); c.clic('#btn-continuar'); pasos.append(c.txt('#paso-texto'))
    c.radio('#op-entidades input[value="reniec"]'); c.pg.select_option('#f-tramite', 'dni-renovacion'); c.radio('#op-sedes input[value="central"]')
    c.clic('#btn-continuar'); pasos.append(c.txt('#paso-texto')); c.clic('#btn-continuar'); pasos.append(c.txt('#paso-texto'))
    c.pg.check('#f-reglas'); c.clic('#btn-continuar'); t = c.txt('#mi-turno-cont')
    return pasos == ['Paso 1 de 4', 'Paso 2 de 4', 'Paso 3 de 4', 'Paso 4 de 4'] and 'A-072' in t, ' → '.join(pasos) + ' → turno generado'

def pa36(c):
    c.ir('generar'); c.clic('#btn-ejemplo'); c.clic('#btn-continuar')
    c.radio('#op-entidades input[value="sunat"]'); c.pg.select_option('#f-tramite', 'clave-sol'); c.radio('#op-sedes input[value="miraflores"]')
    c.clic('#btn-continuar'); c.clic('#btn-atras')
    ok = c.txt('#paso-texto') == 'Paso 2 de 4' and c.pg.is_checked('#op-entidades input[value="sunat"]') and c.pg.input_value('#f-tramite') == 'clave-sol' and c.pg.is_checked('#op-sedes input[value="miraflores"]')
    return ok, 'Paso 2 con SUNAT, «Clave SOL» y la sede elegida'

def pa37(c):
    tam = []
    anchos = []
    for v in ['100', '125', '150']:
        c.clic(f'.tamano button[data-texto="{v}"]')
        tam.append(c.pg.evaluate("parseFloat(getComputedStyle(document.body).fontSize)"))
        for ruta in ['inicio', 'generar', 'mi-turno', 'preferente', 'familiares', 'ayuda', 'entidades']:
            c.ir(ruta)
            anchos.append(c.pg.evaluate('document.documentElement.scrollWidth - window.innerWidth'))
    return tam == [16, 20, 24] and max(anchos) <= 0, f'Texto {tam[0]:.0f} → {tam[1]:.0f} → {tam[2]:.0f} px; desplazamiento horizontal máximo {max(anchos)} px'

def pa38(c):
    c.clic('.tamano button[data-texto="150"]'); c.pg.reload(); c.pg.wait_for_timeout(300)
    v = c.pg.evaluate("document.documentElement.getAttribute('data-texto')")
    return v == '150', f'Al volver: data-texto={v}'

def pa39(c):
    c.demo('como-teresa'); c.ir('familiares'); c.clic('#fam-ejemplo'); c.clic('#fam-enviar')
    c.pg.fill('#fam-cod', '482915'); c.clic('#fam-confirmar'); m = c.txt('#fam-msg')
    return m == 'Andrés Espinoza quedó autorizado. Le enviamos un aviso al 9** *** 210. Tus turnos siguen a tu nombre.', m

def pa40(c):
    c.demo('como-teresa'); c.ir('familiares'); c.pg.fill('#fam-dni', '4587'); c.pg.fill('#fam-cel', '987654210'); c.clic('#fam-enviar')
    m, e = c.txt('#fam-msg'), c.txt('#fam-dni-err')
    return m == 'No se realizó la vinculación. Corrige el dato marcado.' and e == 'El DNI debe tener 8 dígitos numéricos.', f'{m} · {e}'

def pa41(c):
    c.demo('como-teresa'); c.ir('familiares'); c.clic('#fam-ejemplo'); c.clic('#fam-enviar'); c.pg.fill('#fam-cod', '482915'); c.clic('#fam-confirmar')
    c.demo('como-andres'); t = c.generar(para='08451236'); m = c.txt('#mt-msg')
    c.clic('#mt-comp'); comp = c.txt('#dlg-comp-cuerpo')
    return 'generado a nombre de Teresa Rojas Quispe' in m and 'Ambos pueden ver' in m and 'Andrés Espinoza (Hijo)' in comp, m[:90] + '; comprobante: gestionado por Andrés Espinoza (Hijo)'

def pa42(c):
    c.demo('como-andres'); c.ir('familiares'); c.pg.fill('#fam-cons-dni', '08451236'); c.clic('#fam-cons-btn'); m = c.txt('#fam-msg')
    return m.startswith('No tienes autorización para ver estos turnos') and 'Solo puedes ver los turnos de las personas que te autorizaron.' in m, m[:120]

def pa43(c):
    t = c.generar()
    return 'Faltan 8 personas, unos 23 minutos. Te recomendamos salir ahora hacia la sede.' in t, 'Faltan 8 personas, unos 23 minutos. Te recomendamos salir ahora hacia la sede.'

def pa44(c):
    c.generar(); c.avanzar(9); t = c.txt('#mi-turno-cont')
    f = re.search(r'Es tu turno: acércate al módulo indicado\. Ve al Módulo \d, [^.]+\.', t)
    return f is not None, f.group(0) if f else t[:120]

def pa45(c):
    t = c.panel()
    return 'Sede Central – Lima · Módulo 3 – DNI y renovaciones' in t, 'Sede Central – Lima · Módulo 3 – DNI y renovaciones'

def pa46(c):
    c.ir('entidades'); msgs = []
    for _ in range(3):
        c.pg.fill('#p-usuario', 'modulo3.central'); c.pg.fill('#p-clave', 'incorrecta'); c.clic('#p-entrar'); msgs.append(c.txt('#panel-msg'))
    ok = msgs[0] == 'Usuario o contraseña incorrectos Revisa tus datos e inténtalo otra vez.' and msgs[2].startswith('Acceso bloqueado temporalmente') and '15 minutos' in msgs[2]
    return ok, f'{msgs[0]} / {msgs[2]}'

def pa47(c):
    t = c.panel(); g = c.pg.eval_on_selector_all('.cola-grupo', 'g => g.length')
    ok = re.search(r'En espera 11', t) and re.search(r'En atención 2', t) and re.search(r'Atendidos hoy 112', t) and g == 3 and 'En línea · actualizado a las' in t
    return bool(ok), f'En espera 11, en atención 2, atendidos 112; {g} grupos; ' + re.search(r'En línea · actualizado a las [\d:]+', t).group(0)

def pa48(c):
    c.demo('vaciar'); t = c.panel()
    return 'Sin turnos en espera' in t and 'Atendidos hoy: 112' in t, 'Sin turnos en espera · Atendidos hoy: 112'

def pa49(c):
    c.panel(); c.clic('#panel-llamar'); m = c.txt('#panel-msg'); av = ' '.join(c.avisos())
    return m == 'Llamaste al turno P-015 (preferente). Se le notificó que se acerque al Módulo 3.' and 'Se notificó a Karina Espinoza (P-015)' in av, m

def pa50(c):
    c.demo('vaciar'); c.panel(); c.clic('#panel-llamar'); m = c.txt('#panel-msg')
    return m == 'La cola está vacía: no hay turnos en espera para tu módulo.', m

def pa51(c):
    c.panel(); c.pg.fill('#panel-codigo', 'FP-A063-2HX8'); c.clic('#panel-validar'); r = c.txt('#panel-val-res')
    return r.startswith('Comprobante válido y vigente') and 'Rosa Huamán' in r and '****7788' in r and 'DNI – Renovación por caducidad' in r, r[:130]

def pa52(c):
    c.panel(); c.pg.fill('#panel-codigo', 'FP-Z999-0000'); c.clic('#panel-validar'); r = c.txt('#panel-val-res')
    return r.startswith('El comprobante no es válido') and 'FP-Z999-0000 no corresponde a ningún turno vigente' in r, r[:130]

def pa53(c):
    c.panel(); c.clic('#panel-llamar'); time.sleep(61); c.clic('#panel-ausente'); m = c.txt('#panel-msg')
    return m.startswith('El turno P-015 quedó registrado como no presentado y se le avisó. Se llamó al turno A-063'), m

def pa54(c):
    c.panel(); c.clic('#panel-llamar'); c.clic('#panel-ausente'); m = c.txt('#panel-msg')
    return m.startswith('Aún no vence la tolerancia de 10 minutos. Podrás marcar la ausencia en'), m[:110]

def pa55(c):
    c.generar(); c.avanzar(9); t = c.txt('#mi-turno-cont')
    mod = re.search(r'Ve al Módulo (\d)', t)
    return mod is not None and int(mod.group(1)) in (1, 2, 3), f'Llamado al Módulo {mod.group(1) if mod else "?"} (módulos de DNI: 1 a 3)'

def pa56(c):
    c.panel(); c.clic('#panel-llamar'); c.pg.select_option('#panel-mod', '1'); c.clic('#panel-reasignar'); m = c.txt('#panel-msg')
    return m == 'El turno P-015 se reasignó al Módulo 1 y se notificó al ciudadano.', m

def pa57(c):
    t = c.panel(); fila = 'acredita: Carné CONADIS o certificado de discapacidad' in t
    c.clic('#panel-llamar'); m = c.txt('#panel-msg')
    return m.startswith('Llamaste al turno P-015 (preferente)') and fila, 'P-015 se llamó antes que A-063 a A-066; fila «acredita: Carné CONADIS…»'

def pa58(c):
    c.panel(); c.clic('#panel-llamar'); c.clic('#panel-fin'); c.clic('#panel-llamar'); m = c.txt('#panel-msg')
    return m.startswith('Llamaste al turno A-063.'), m

def pa59(c):
    c.panel(); c.demo('offline'); c.clic('#panel-cont-btn'); t = c.txt('#panel-cont')
    copia = re.search(r'Copia local de la cola: \d+ turnos · guardada a las [\d:]+\.', t)
    c.clic('#panel-llamar'); m = c.txt('#panel-msg')
    ok = copia and 'Copia local de la cola: 8 turnos' in copia.group(0) and 'Modo contingencia activo' in t and 'P-015' in m and 'por sincronizar' in m
    return bool(ok), (copia.group(0) if copia else '') + ' ' + m[:80]

def pa60(c):
    c.panel(); t = c.txt('#panel-cont')
    return c.pg.is_disabled('#panel-cont-btn') and 'Disponible solo si se pierde la conexión.' in t, 'Botón visible e inactivo: «Disponible solo si se pierde la conexión.»'


CASOS = [(f'PA-{i:02d}', globals()[f'pa{i:02d}']) for i in range(1, 61)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', required=True, help='URL de la Landing Page (por ejemplo, la de GitHub Pages)')
    ap.add_argument('--solo', choices=['desktop', 'mobile'])
    ap.add_argument('--casos', help='lista separada por comas, por ejemplo PA-27,PA-28')
    ap.add_argument('--chrome', default=os.environ.get('CHROME_PATH'), help='ruta de Chrome (opcional)')
    a = ap.parse_args()
    url = a.url.split('#')[0]
    elegidos = [x for x in CASOS if not a.casos or x[0] in a.casos.split(',')]
    disps = [a.solo] if a.solo else ['desktop', 'mobile']
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=a.chrome) if a.chrome else p.chromium.launch()
        for disp in disps:
            res = []
            for pid, fn in elegidos:
                c = Caso(nav, url, disp)
                try:
                    ok, obs = fn(c)
                    if c.errores:
                        ok, obs = False, 'Error de JavaScript: ' + c.errores[0]
                except Exception as e:  # el caso falla si algo no aparece
                    ok, obs = False, f'{type(e).__name__}: {str(e).splitlines()[0]}'
                finally:
                    c.cerrar()
                res.append({'caso': pid, 'resultado': 'Cumple' if ok else 'No cumple', 'observado': obs})
                print(f'{disp:7} {pid} {"Cumple" if ok else "NO CUMPLE"} · {obs}', flush=True)
            n = sum(r['resultado'] == 'Cumple' for r in res)
            print(f'== {disp}: {n} de {len(res)} casos cumplen ==', flush=True)
            salida = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'resultados-{disp}.json')
            with open(salida, 'w', encoding='utf-8') as f:
                json.dump({'url': url, 'dispositivo': disp, 'fecha': datetime.now().isoformat(timespec='seconds'), 'cumplen': n, 'total': len(res), 'casos': res}, f, ensure_ascii=False, indent=2)
        nav.close()


if __name__ == '__main__':
    main()
