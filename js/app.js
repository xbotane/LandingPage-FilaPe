/* FilaPe · lógica de la Landing Page (prototipo académico).
   JavaScript sin dependencias, salvo el generador de QR (MIT).
   Todo el estado se guarda en el navegador (localStorage). */
(function () {
  'use strict';

  var D = window.FILAPE_DATA;
  var CLAVE = 'filape-estado-v1';
  var ACELERACION = (D.toleranciaMin * 60) / D.toleranciaDemoSeg; // 10 min reales = 60 s en la demo

  /* ------------------------------------------------------------------ */
  /* Utilidades                                                          */
  /* ------------------------------------------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function ico(n, extra) { return '<svg class="i' + (extra ? ' ' + extra : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) { var d = new Date(ts); return dos(d.getHours()) + ':' + dos(d.getMinutes()); }
  function hhmmss(ts) { var d = new Date(ts); return hhmm(ts) + ':' + dos(d.getSeconds()); }
  function fecha(ts) { var d = new Date(ts); return dos(d.getDate()) + '/' + dos(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function ahora() { return Date.now(); }
  function mascaraDni(dni) { return '****' + String(dni).slice(-4); }
  function mascaraCel(cel) { return '9** *** ' + String(cel).slice(-3); }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function listaY(arr) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]; }
  function unico(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }); }
  function azar(n) { var c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }

  function entidad(id) { return D.entidades.find(function (e) { return e.id === id; }); }
  function sedeDe(e, id) { return e.sedes.find(function (s) { return s.id === id; }); }
  function tramiteDe(e, id) { return e.tramites.find(function (t) { return t.id === id; }); }
  function condicion(id) { return D.condiciones.find(function (c) { return c.id === id; }); }
  function persona(dni) { return D.personasDemo.find(function (p) { return p.dni === dni; }); }
  function nombreDe(dni) { var p = persona(dni); return p ? p.nombre : 'Titular del DNI ' + mascaraDni(dni); }
  function primerNombre(nombre) { return String(nombre).split(' ')[0]; }

  var guardarTimer = null;
  function guardar() {
    clearTimeout(guardarTimer);
    guardarTimer = setTimeout(function () { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* almacenamiento no disponible */ } }, 50);
  }
  function cargar() {
    try { var v = JSON.parse(localStorage.getItem(CLAVE)); if (v && v.v === 1) return v; } catch (e) { /* sin datos */ }
    return estadoInicial();
  }
  function estadoInicial() {
    return {
      v: 1,
      sesion: null,
      turnos: [],
      autorizaciones: [],
      sedes: {},
      panel: { sesion: false, intentos: 0, bloqueoHasta: 0, filtro: 'todos', actual: null, llamadoEn: 0, contingencia: false, copia: null, porSincronizar: 0 },
      demo: { pausa: false, offline: false, falla: false },
      ultimoDato: ahora()
    };
  }

  var S = cargar();
  var UI = { ruta: null, turnoSel: null, consultaCodigo: null, msgTurno: null, resaltar: {}, msgPanel: null, msgValidacion: null, msgFam: null, famPaso: 'form', famPendiente: null, famErrores: {}, primeraCarga: true };

  /* ------------------------------------------------------------------ */
  /* Anuncios para lectores de pantalla y avisos tipo notificación       */
  /* ------------------------------------------------------------------ */
  function anunciar(txt) {
    var r = $('#anuncio');
    r.textContent = '';
    setTimeout(function () { r.textContent = txt; }, 60);
  }

  function notificar(o) {
    var cont = $('#avisos');
    var el = document.createElement('div');
    el.className = 'aviso' + (o.tipo ? ' aviso--' + o.tipo : '');
    el.innerHTML = '<span class="aviso__app"><img src="assets/img/logo-filape-claro.svg" alt=""></span>' +
      '<div><span class="aviso__origen">' + esc(o.origen || 'FilaPe') + ' · ahora</span><strong class="aviso__t">' + esc(o.titulo) + '</strong><p>' + esc(o.texto) + '</p></div>' +
      '<button type="button" class="btn-icono">' + ico('close') + '<span class="sr">Cerrar aviso</span></button>';
    cont.appendChild(el);
    while (cont.children.length > 3) cont.removeChild(cont.firstChild);
    var quitar = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    el.querySelector('button').addEventListener('click', quitar);
    var t = setTimeout(quitar, 9000);
    el.addEventListener('mouseenter', function () { clearTimeout(t); });
    el.addEventListener('focusin', function () { clearTimeout(t); });
  }

  /* ------------------------------------------------------------------ */
  /* Estado de las sedes y de la cola (simulación)                       */
  /* ------------------------------------------------------------------ */
  function esCentral(eid, sid) { return eid === D.personalDemo.entidad && sid === D.personalDemo.sede; }

  function sedeRT(eid, sid) {
    var k = eid + '/' + sid;
    if (!S.sedes[k]) {
      var e = entidad(eid), s = sedeDe(e, sid);
      var rt = { cola: [], cerrados: [], retraso: 0, motivo: '', rr: 0, seq: 0, numA: 30, numP: 4, atendidos: 38, enModulo: {} };
      if (esCentral(eid, sid)) {
        rt.cola = D.colaSede.map(function (x, i) {
          return { numero: x.numero, titular: x.titular, dni: x.dni, tramite: x.tramite, registro: x.registro, codigo: x.codigo, pref: !!x.condicion, condicion: x.condicion || null, seq: i + 1, estado: 'espera' };
        });
        rt.seq = rt.cola.length;
        rt.numA = 71; rt.numP = 16;
        rt.atendidos = D.atendidosHoy;
        D.enAtencionOtros.forEach(function (o) { rt.enModulo[o.modulo] = o.numero; });
      } else {
        for (var i = 0; i < s.personasAntes; i++) {
          rt.numA++; rt.seq++;
          rt.cola.push({ numero: 'A-' + ('00' + rt.numA).slice(-3), titular: 'Persona en espera', dni: '', tramite: null, registro: hhmm(ahora() - (s.personasAntes - i) * 120000), codigo: 'FP-A' + ('00' + rt.numA).slice(-3) + '-' + azar(4), pref: false, seq: rt.seq, estado: 'espera', sintetico: true });
        }
      }
      S.sedes[k] = rt;
    }
    return S.sedes[k];
  }

  function modsActivos(eid, sid) {
    var s = sedeDe(entidad(eid), sid), rt = sedeRT(eid, sid);
    return s.modulosActivos.filter(function (m) { return rt.cerrados.indexOf(m) < 0; });
  }
  function modsTramite(eid, sid, tid) {
    var t = tramiteDe(entidad(eid), tid), act = modsActivos(eid, sid);
    return t.modulos.filter(function (m) { return act.indexOf(m) >= 0; });
  }
  function comparten(e, t1, t2) {
    if (!t1 || !t2) return true;
    var a = tramiteDe(e, t1).modulos, b = tramiteDe(e, t2).modulos;
    return a.some(function (m) { return b.indexOf(m) >= 0; });
  }
  function esPref(x) { return x.pref && !x.noAcredita; }
  function ordenCola(a, b) {
    var pa = esPref(a), pb = esPref(b);
    if (pa !== pb) return pa ? -1 : 1;
    return a.seq - b.seq;
  }
  function itemDeTurno(t) { return sedeRT(t.entidad, t.sede).cola.find(function (x) { return x.turnoId === t.id; }); }
  function turnoPorId(id) { return S.turnos.find(function (t) { return t.id === id; }); }
  function activo(t) { return ['espera', 'proximo', 'llamado', 'atencion'].indexOf(t.estado) >= 0; }

  function personasAntes(eid, sid, tid, yo) {
    var e = entidad(eid), rt = sedeRT(eid, sid);
    return rt.cola.filter(function (x) {
      if (x === yo || x.estado !== 'espera' || !comparten(e, x.tramite, tid)) return false;
      if (!yo) return true;
      return ordenCola(x, yo) < 0;
    }).length;
  }
  function ritmo(eid, sid, tid) { var t = tramiteDe(entidad(eid), tid); var n = modsTramite(eid, sid, tid).length; return n ? t.minPorModulo / n : null; }
  function redondear(m) { return m > 30 ? Math.round(m / 5) * 5 : Math.round(m); }
  function estimar(eid, sid, tid, p, extra) {
    var r = ritmo(eid, sid, tid);
    if (r === null) return null;
    var m = p * r;
    if (p > 0) m += sedeRT(eid, sid).retraso;
    m += extra || 0;
    return redondear(m);
  }
  function salida(min) {
    var margen = min - D.trasladoMin - 5;
    if (margen <= 5) return { ahora: true };
    return { ahora: false, hora: hhmm(ahora() + margen * 60000) };
  }

  function panelEnSede(eid, sid) { return S.panel.sesion && esCentral(eid, sid); }

  /* Un módulo simulado llama al siguiente turno de la cola. */
  function avanzarSede(eid, sid) {
    var e = entidad(eid), rt = sedeRT(eid, sid);
    var turnosSede = S.turnos.filter(function (t) { return activo(t) && t.entidad === eid && t.sede === sid; });
    var mods = unico([].concat.apply([], turnosSede.map(function (t) { return modsTramite(eid, sid, t.tramite); }))).sort();
    if (panelEnSede(eid, sid)) mods = mods.filter(function (m) { return m !== D.personalDemo.modulo; });
    turnosSede.forEach(function (t) { if (t.extraMin > 0) t.extraMin = Math.max(0, t.extraMin - (ritmo(eid, sid, t.tramite) || 3)); });
    if (!mods.length) return;
    var m = mods[rt.rr % mods.length];
    rt.rr++;
    var ocupante = rt.enModulo[m];
    var turnoOcupante = ocupante && S.turnos.find(function (t) { return t.numero === ocupante && t.entidad === eid && t.sede === sid && (t.estado === 'llamado' || t.estado === 'atencion'); });
    if (turnoOcupante) return; // el módulo espera a la persona usuaria
    var cand = rt.cola.filter(function (x) { return x.estado === 'espera' && (!x.tramite || tramiteDe(e, x.tramite).modulos.indexOf(m) >= 0); }).sort(ordenCola);
    var elegido = null;
    for (var i = 0; i < cand.length; i++) {
      var t = cand[i].turnoId && turnoPorId(cand[i].turnoId);
      if (t && t.extraMin > 0) continue;
      elegido = cand[i]; break;
    }
    if (!elegido) return;
    if (ocupante) { var prev = rt.cola.find(function (x) { return x.numero === ocupante; }); if (prev && prev.estado === 'atencion') prev.estado = 'atendido'; rt.atendidos++; }
    rt.enModulo[m] = elegido.numero;
    if (elegido.turnoId) {
      llamarTurnoUsuario(turnoPorId(elegido.turnoId), m, false);
    } else {
      elegido.estado = 'atencion'; elegido.modulo = m;
    }
  }

  function llamarTurnoUsuario(t, modulo, porPanel) {
    var it = itemDeTurno(t);
    if (it) { it.estado = 'llamado'; it.modulo = modulo; }
    t.estado = 'llamado'; t.modulo = modulo; t.llamadoEn = ahora(); t.llamadoPorPanel = !!porPanel; t.extraMin = 0;
    var s = sedeDe(entidad(t.entidad), t.sede);
    historial(t, 'Te llamaron al Módulo ' + modulo + '.');
    if (t.avisos) notificar({ origen: 'FilaPe · ' + entidad(t.entidad).nombre + ' ' + s.nombre, titulo: 'Es tu turno', texto: 'Turno ' + t.numero + ': acércate al Módulo ' + modulo + ', ' + s.ubicaciones[modulo] + '.', tipo: 'exito' });
  }

  function liberarModulo(t) {
    var rt = sedeRT(t.entidad, t.sede);
    if (t.modulo && rt.enModulo[t.modulo] === t.numero) delete rt.enModulo[t.modulo];
  }

  function procesarTiempos(t) {
    if (t.estado === 'llamado' && !t.llamadoPorPanel) {
      if (t.llegada && ahora() - Math.max(t.llegada, t.llamadoEn) > 5000) {
        t.estado = 'atencion'; t.atencionEn = ahora();
        var it = itemDeTurno(t); if (it) it.estado = 'atencion';
        historial(t, 'Empezó tu atención en el Módulo ' + t.modulo + '.');
      } else if (!t.llegada && ahora() - t.llamadoEn > D.toleranciaDemoSeg * 1000) {
        t.estado = 'ausente';
        var it2 = itemDeTurno(t); if (it2) it2.estado = 'ausente';
        liberarModulo(t);
        historial(t, 'Venció la tolerancia y el turno se marcó como no presentado.');
      }
    } else if (t.estado === 'atencion' && !t.llamadoPorPanel && ahora() - t.atencionEn > 15000) {
      t.estado = 'atendido'; t.atendidoEn = ahora();
      var it3 = itemDeTurno(t); if (it3) it3.estado = 'atendido';
      sedeRT(t.entidad, t.sede).atendidos++;
      liberarModulo(t);
      historial(t, 'Trámite atendido.');
    }
  }

  function historial(t, txt) { t.historial = t.historial || []; t.historial.unshift({ t: ahora(), txt: txt }); if (t.historial.length > 12) t.historial.pop(); }

  function enLinea() { return !S.demo.offline && navigator.onLine !== false; }
  function datosDisponibles() { return enLinea() && !S.demo.falla; }

  /* Recalcula lo que ve la persona usuaria (como si llegara del servidor). */
  function actualizarDato(t, silencioso) {
    var prev = t.dato;
    var p = null, m = null;
    if (t.estado === 'espera' || t.estado === 'proximo') {
      p = personasAntes(t.entidad, t.sede, t.tramite, itemDeTurno(t));
      m = estimar(t.entidad, t.sede, t.tramite, p, t.extraMin);
      t.estado = (p + 1 <= t.umbral) ? 'proximo' : 'espera';
    }
    t.dato = { p: p, m: m, pos: p === null ? null : p + 1, estado: t.estado, modulo: t.modulo, hora: ahora(), activos: modsActivos(t.entidad, t.sede), modsTramite: modsTramite(t.entidad, t.sede, t.tramite) };
    if (silencioso || !prev) return;
    var e = entidad(t.entidad), s = sedeDe(e, t.sede);
    if (prev.pos !== null && t.dato.pos !== null && prev.pos !== t.dato.pos) {
      UI.resaltar[t.id] = ahora();
      if (UI.ruta === 'mi-turno') anunciar('Turno ' + t.numero + ': ahora estás en la posición ' + t.dato.pos + (m !== null ? ', unos ' + m + ' minutos.' : '.'));
    }
    if (t.estado === 'proximo' && !t.avisoProximo && t.avisos) {
      t.avisoProximo = true;
      notificar({ origen: 'FilaPe · ' + e.nombre + ' ' + s.nombre, titulo: 'Tu turno está próximo', texto: 'Turno ' + t.numero + ' en ' + e.nombre + ', ' + s.nombre + ': ' + (p === 1 ? 'falta 1 persona' : 'faltan ' + p + ' personas') + ', unos ' + m + ' minutos. Acércate a la sede.', tipo: 'aviso' });
      historial(t, 'Te avisamos que tu turno está próximo.');
    }
    if (prev.m !== null && prev.m !== undefined && m !== null && Math.abs(m - prev.m) > 15) {
      var rt = sedeRT(t.entidad, t.sede);
      var sal = salida(m);
      t.cambio = { de: prev.m, a: m, motivo: rt.motivo || 'cambió el ritmo de atención de la sede', salir: sal.ahora ? 'ahora' : sal.hora, hora: ahora() };
      historial(t, 'Tu tiempo estimado cambió de ' + prev.m + ' a ' + m + ' minutos.');
      if (t.avisos) notificar({ origen: 'FilaPe · ' + e.nombre + ' ' + s.nombre, titulo: 'Tu tiempo estimado cambió de ' + prev.m + ' a ' + m + ' minutos', texto: 'Motivo: ' + t.cambio.motivo + '. ' + (sal.ahora ? 'Te sugerimos salir ahora.' : 'Te sugerimos salir a las ' + sal.hora + '.'), tipo: 'aviso' });
    }
  }

  function refrescar() {
    S.turnos.forEach(function (t) { if (activo(t)) procesarTiempos(t); });
    if (datosDisponibles()) {
      S.turnos.forEach(function (t) { if (activo(t) || (t.dato && t.dato.estado !== t.estado)) actualizarDato(t); });
      S.ultimoDato = ahora();
    }
    if (enLinea() && S.panel.contingencia) terminarContingencia();
    guardar();
    renderVivo();
  }

  function tick(forzado) {
    if (S.demo.pausa && !forzado) return;
    var claves = unico(S.turnos.filter(function (t) { return t.estado === 'espera' || t.estado === 'proximo' || ((t.estado === 'llamado' || t.estado === 'atencion') && !t.llamadoPorPanel); }).map(function (t) { return t.entidad + '/' + t.sede; }));
    claves.forEach(function (k) { var p = k.split('/'); avanzarSede(p[0], p[1]); });
    guardar();
  }

  /* ------------------------------------------------------------------ */
  /* Tamaño de texto                                                     */
  /* ------------------------------------------------------------------ */
  function aplicarTexto(v, anunciarlo) {
    if (v === '100') document.documentElement.removeAttribute('data-texto');
    else document.documentElement.setAttribute('data-texto', v);
    $$('.tamano button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-texto') === v ? 'true' : 'false'); });
    try { localStorage.setItem('filape-texto', v); } catch (e) { /* sin almacenamiento */ }
    if (anunciarlo) anunciar('Tamaño del texto: ' + v + ' %.');
  }

  /* ------------------------------------------------------------------ */
  /* Enrutamiento por hash (funciona en GitHub Pages)                    */
  /* ------------------------------------------------------------------ */
  var TITULOS = { inicio: 'Turnos virtuales para tus trámites', generar: 'Generar turno', 'mi-turno': 'Mi turno', preferente: 'Atención preferente', familiares: 'Familiares', ayuda: 'Ayuda', entidades: 'Panel de la sede' };

  function irA(ruta) {
    if (location.hash === '#' + ruta) mostrarRuta();
    else location.hash = ruta;
  }

  function mostrarRuta() {
    var ruta = (location.hash || '#inicio').slice(1);
    if (!TITULOS[ruta]) ruta = 'inicio';
    var cambio = UI.ruta !== ruta;
    UI.ruta = ruta;
    $$('.vista').forEach(function (v) { v.hidden = v.getAttribute('data-vista') !== ruta; });
    $$('[data-ruta]').forEach(function (a) { if (a.getAttribute('data-ruta') === ruta) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = (ruta === 'inicio' ? 'FilaPe · ' + TITULOS[ruta] : TITULOS[ruta] + ' · FilaPe');
    cerrarMenu();
    if (ruta === 'generar') renderAsistente();
    if (ruta === 'mi-turno') { UI.miTurnoClave = null; renderMiTurno(); }
    if (ruta === 'familiares') renderFamiliares();
    if (ruta === 'entidades') { UI.panelClave = null; renderPanel(); }
    if (cambio && !UI.primeraCarga) {
      window.scrollTo(0, 0);
      var h = $('.vista[data-vista="' + ruta + '"] h1');
      if (h) h.focus({ preventScroll: true });
    }
    UI.primeraCarga = false;
  }

  function cerrarMenu() {
    var m = $('#menu-movil'), b = $('#btn-menu');
    if (!m.hidden) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); b.querySelector('.sr').textContent = 'Abrir menú'; b.querySelector('use').setAttribute('href', '#i-menu'); }
  }

  /* ------------------------------------------------------------------ */
  /* Sesión                                                              */
  /* ------------------------------------------------------------------ */
  function renderSesion() {
    var s = S.sesion;
    var html, htmlMovil;
    if (s) {
      var nombre = s.nombre ? primerNombre(s.nombre) : 'DNI ' + mascaraDni(s.dni);
      html = '<span class="sesion-chip">' + ico('person') + 'Hola, ' + esc(nombre) + '</span><button type="button" class="btn btn--contorno btn--sm" data-accion="salir">' + ico('logout') + 'Salir</button>';
      htmlMovil = '<p class="sesion-chip">' + ico('person') + 'Hola, ' + esc(nombre) + '</p><button type="button" class="btn btn--contorno btn--bloque" data-accion="salir">' + ico('logout') + 'Cerrar sesión</button>';
    } else {
      html = '<button type="button" class="btn btn--contorno btn--sm" data-accion="sesion">' + ico('person') + 'Iniciar sesión</button>';
      htmlMovil = '<button type="button" class="btn btn--contorno btn--bloque" data-accion="sesion">' + ico('login') + 'Iniciar sesión</button>';
    }
    $('#zona-sesion').innerHTML = html;
    $('#zona-sesion-movil').innerHTML = htmlMovil;
  }

  function iniciarSesion(p) {
    S.sesion = { dni: p.dni, nombre: p.nombre || (persona(p.dni) ? persona(p.dni).nombre : null), celular: p.celular, correo: p.correo || (persona(p.dni) ? persona(p.dni).correo : '') };
    UI.consultaCodigo = null; UI.turnoSel = null;
    guardar(); renderSesion(); renderTodo();
  }

  function cerrarSesion() {
    S.sesion = null; UI.consultaCodigo = null; UI.turnoSel = null; UI.msgTurno = null;
    guardar(); renderSesion(); renderTodo();
    anunciar('Cerraste la sesión.');
  }

  function autorizado(titularDni, famDni) { return S.autorizaciones.some(function (a) { return a.titularDni === titularDni && a.famDni === famDni; }); }
  function autorizacionesDe(famDni) { return S.autorizaciones.filter(function (a) { return a.famDni === famDni; }); }

  function puedeVer(t) {
    if (UI.consultaCodigo === t.id) return true;
    var s = S.sesion;
    if (!s) return false;
    if (t.titular.dni === s.dni) return true;
    return autorizado(t.titular.dni, s.dni);
  }
  function turnosVisibles() {
    return S.turnos.filter(function (t) { return puedeVer(t) && (activo(t) || t.id === UI.turnoSel); }).sort(function (a, b) { return b.creado - a.creado; });
  }

  /* ------------------------------------------------------------------ */
  /* Validaciones                                                        */
  /* ------------------------------------------------------------------ */
  var MSG = {
    dni: 'El DNI debe tener 8 dígitos numéricos. Ejemplo: 12345678.',
    cel: 'El celular debe tener 9 dígitos y empezar con 9. Ejemplo: 987654321.',
    correo: 'Escribe un correo válido. Ejemplo: nombre@correo.pe.'
  };
  function dniValido(v) { return /^\d{8}$/.test(v); }
  function celValido(v) { return /^9\d{8}$/.test(v); }
  function correoValido(v) { return !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function marcarError(input, errEl, msg) {
    if (msg) { input.setAttribute('aria-invalid', 'true'); errEl.textContent = msg; errEl.hidden = false; }
    else { input.removeAttribute('aria-invalid'); errEl.textContent = ''; errEl.hidden = true; }
  }

  /* ------------------------------------------------------------------ */
  /* Inicio                                                              */
  /* ------------------------------------------------------------------ */
  function renderEntidades() {
    $('#lista-entidades').innerHTML = D.entidades.map(function (e) {
      return '<li><button type="button" class="entidad" data-accion="ver-entidad" data-id="' + e.id + '">' +
        '<span class="entidad__ico">' + ico(e.icono) + '</span>' +
        '<span class="entidad__nombre">' + esc(e.nombre) + '</span>' +
        '<span class="entidad__desc">' + esc(e.descripcion) + '</span>' +
        '<span class="entidad__ver">Ver trámites' + ico('chevron_right') + '</span></button></li>';
    }).join('');
  }

  function abrirEntidad(id) {
    var e = entidad(id);
    $('#dlg-entidad-t').textContent = e.nombre + ' · ' + e.descripcion;
    var tram = '<h3>Trámites</h3><ul class="lista-tramites">' + e.tramites.map(function (t) {
      return '<li><span><strong>' + esc(t.nombre) + '</strong><small>' + (t.preferente ? 'Admite atención preferente' : 'Sin atención preferente: se atiende en orden de inscripción') + '</small></span></li>';
    }).join('') + '</ul>';
    var sedes = '<h3>Sedes</h3><ul class="lista-tramites">' + e.sedes.map(function (s) {
      var p = personasAntes(e.id, s.id, e.tramites[0].id, null);
      return '<li><span><strong>' + esc(s.nombre) + '</strong><small>' + esc(s.distrito) + ' · ' + modsActivos(e.id, s.id).length + ' de ' + s.modulosTotal + ' módulos atendiendo · ' + plural(p, 'persona', 'personas') + ' en espera</small></span><span class="insignia insignia--espera">Afluencia ' + s.afluencia.toLowerCase() + '</span></li>';
    }).join('') + '</ul>';
    $('#dlg-entidad-cuerpo').innerHTML = '<p>' + esc(e.tipo) + '. Elige un trámite y una sede al generar tu turno.</p>' + tram + sedes +
      '<a class="btn btn--primario btn--bloque" href="#generar" data-accion="generar-en" data-id="' + e.id + '">' + ico('calendar_month') + 'Generar turno en ' + esc(e.nombre) + '</a>';
    abrirDialogo('dlg-entidad');
  }

  function renderHero() {
    var vis = turnosVisibles().filter(activo);
    var box = $('#hero-activo'), punto = $('#punto-turno');
    punto.hidden = !vis.length;
    if (!vis.length) { box.hidden = true; return; }
    var t = vis[0], d = t.dato || {};
    var txt = t.estado === 'llamado' ? 'Es tu turno: Módulo ' + t.modulo + '.' : t.estado === 'atencion' ? 'Te están atendiendo.' : (d.p === null || d.p === undefined ? '' : (d.p === 1 ? 'falta 1 persona.' : 'faltan ' + d.p + ' personas.'));
    box.innerHTML = ico('check_circle') + '<span>Tienes el turno <strong>' + esc(t.numero) + '</strong> en ' + esc(entidad(t.entidad).nombre) + ': ' + esc(txt) + '</span><a href="#mi-turno">Ver mi turno</a>';
    box.hidden = false;
  }

  /* ------------------------------------------------------------------ */
  /* Generar turno: asistente de 4 pasos                                 */
  /* ------------------------------------------------------------------ */
  var W = { paso: 1, dni: '', cel: '', correo: '', paraDni: null, entidad: null, tramite: null, sede: null, condicion: null, consentimiento: false, reglas: false, sugerirPref: false };

  function reiniciarAsistente(conservarIdentidad) {
    var keep = { dni: W.dni, cel: W.cel, correo: W.correo };
    W = { paso: 1, dni: '', cel: '', correo: '', paraDni: null, entidad: null, tramite: null, sede: null, condicion: null, consentimiento: false, reglas: false, sugerirPref: false };
    if (conservarIdentidad) { W.dni = keep.dni; W.cel = keep.cel; W.correo = keep.correo; }
  }

  function prellenarIdentidad() {
    if (!W.dni && S.sesion && !W.paraDni) { W.dni = S.sesion.dni; W.cel = S.sesion.celular || ''; W.correo = S.sesion.correo || ''; }
  }

  function renderAsistente() {
    prellenarIdentidad();
    $$('#form-turno .paso').forEach(function (f) { f.hidden = Number(f.getAttribute('data-paso')) !== W.paso; });
    $('#paso-texto').textContent = 'Paso ' + W.paso + ' de 4';
    $$('#progreso li').forEach(function (li) {
      var n = Number(li.getAttribute('data-paso'));
      li.classList.toggle('hecho', n < W.paso);
      if (n === W.paso) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      var sr = li.querySelector('.progreso__sr');
      if (!sr) { sr = document.createElement('span'); sr.className = 'sr progreso__sr'; li.appendChild(sr); }
      sr.textContent = n < W.paso ? ' (completado)' : (n === W.paso ? ' (paso actual)' : '');
    });
    $('#btn-atras').hidden = W.paso === 1;
    $('#btn-continuar').innerHTML = W.paso === 4 ? ico('event_available') + 'Generar turno' : 'Continuar' + ico('arrow_forward');
    if (W.paso === 1) renderPaso1();
    if (W.paso === 2) renderPaso2();
    if (W.paso === 3) renderPaso3();
    if (W.paso === 4) renderPaso4();
  }

  function renderPaso1() {
    var s = S.sesion, cont = $('#para-quien');
    var auts = s ? autorizacionesDe(s.dni) : [];
    if (auts.length) {
      cont.innerHTML = '<fieldset class="grupo para-quien"><legend class="grupo__t">¿Para quién es el turno?</legend><div class="opciones opciones--sede">' +
        '<label class="opcion"><input type="radio" name="para" value=""' + (!W.paraDni ? ' checked' : '') + '><span class="opcion__cuerpo"><span class="opcion__t">' + ico('person') + 'Para mí</span><span class="opcion__d">' + esc(s.nombre || 'DNI ' + mascaraDni(s.dni)) + '</span></span></label>' +
        auts.map(function (a) {
          return '<label class="opcion"><input type="radio" name="para" value="' + a.titularDni + '"' + (W.paraDni === a.titularDni ? ' checked' : '') + '><span class="opcion__cuerpo"><span class="opcion__t">' + ico('family_restroom') + 'Para ' + esc(a.titularNombre) + '</span><span class="opcion__d">Te autorizó como ' + esc(a.parentesco.toLowerCase()) + '. El turno queda a su nombre.</span></span></label>';
        }).join('') + '</div></fieldset>';
    } else cont.innerHTML = '';
    $('#f-dni').value = W.dni; $('#f-cel').value = W.cel; $('#f-correo').value = W.correo;
    $('#f-dni').readOnly = !!W.paraDni;
    $('#btn-ejemplo').hidden = !!W.paraDni;
  }

  function renderPaso2() {
    $('#op-entidades').innerHTML = D.entidades.map(function (e) {
      return '<label class="opcion"><input type="radio" name="entidad" value="' + e.id + '"' + (W.entidad === e.id ? ' checked' : '') + ' aria-describedby="f-entidad-err"><span class="opcion__cuerpo"><span class="opcion__t">' + ico(e.icono) + esc(e.nombre) + '</span><span class="opcion__d">' + esc(e.descripcion) + '</span></span></label>';
    }).join('');
    var e = W.entidad && entidad(W.entidad);
    $('#campo-tramite').hidden = !e;
    $('#grupo-sede').hidden = !(e && W.tramite);
    if (!e) return;
    $('#f-tramite').innerHTML = '<option value="">Elige un trámite</option>' + e.tramites.map(function (t) { return '<option value="' + t.id + '"' + (W.tramite === t.id ? ' selected' : '') + '>' + esc(t.nombre) + '</option>'; }).join('');
    if (!W.tramite) return;
    $('#op-sedes').innerHTML = e.sedes.map(function (s) {
      var p = personasAntes(e.id, s.id, W.tramite, null);
      var m = estimar(e.id, s.id, W.tramite, p, 0);
      var mods = modsTramite(e.id, s.id, W.tramite);
      return '<label class="opcion"><input type="radio" name="sede" value="' + s.id + '"' + (W.sede === s.id ? ' checked' : '') + ' aria-describedby="f-sede-err"><span class="opcion__cuerpo"><span class="opcion__t">' + ico('location_on') + esc(s.nombre) + '</span><span class="opcion__d">' + esc(s.distrito) + ' · Afluencia ' + s.afluencia.toLowerCase() + '</span>' +
        '<span class="opcion__datos"><span>' + ico('groups') + plural(p, 'persona', 'personas') + ' en espera</span><span>' + ico('timer') + (m === null ? 'Sin módulos ahora' : 'Unos ' + m + ' min') + '</span></span>' +
        '<span class="opcion__d">' + (mods.length ? 'Para tu trámite atienden ' + (mods.length === 1 ? 'el módulo ' : 'los módulos ') + listaY(mods.map(String)) + '.' : 'Ningún módulo atiende este trámite en este momento.') + '</span></span></label>';
    }).join('');
  }

  function renderPaso3() {
    var e = entidad(W.entidad), t = tramiteDe(e, W.tramite);
    var ops = '<label class="opcion"><input type="radio" name="cond" value=""' + (!W.condicion ? ' checked' : '') + '><span class="opcion__cuerpo"><span class="opcion__t">' + ico('person') + 'No necesito atención preferente</span><span class="opcion__d">Tu turno irá en la cola regular.</span></span></label>';
    ops += D.condiciones.map(function (c) {
      var disp = c.id !== 'cronica' || e.cronica;
      return '<label class="opcion opcion--pref"><input type="radio" name="cond" value="' + c.id + '"' + (W.condicion === c.id ? ' checked' : '') + (disp ? '' : ' disabled') + '><span class="opcion__cuerpo"><span class="opcion__t">' + ico(c.icono) + esc(c.nombre) + '</span><span class="opcion__d">' + (disp ? esc(c.detalle) : 'No disponible en ' + esc(e.nombre) + '.') + '</span></span></label>';
    }).join('');
    $('#op-pref').innerHTML = ops;
    var det = '';
    if (W.sugerirPref && !W.condicion) det += '<div class="alerta alerta--info">' + ico('info') + '<p>Elige tu condición para recibir un turno preferente.</p></div>';
    if (W.condicion && !t.preferente) {
      det += '<div class="alerta alerta--aviso" role="alert">' + ico('warning') + '<div><span class="alerta__t">Este trámite no admite atención preferente en esta sede</span><p>' + esc(t.motivoNoPreferente || 'Este trámite se atiende en orden de llegada.') + '</p><p>Puedes continuar: tu turno será regular.</p></div></div>';
    } else if (W.condicion) {
      var c = condicion(W.condicion);
      det += '<div class="alerta alerta--pref">' + ico(c.icono) + '<div><span class="alerta__t">Al llegar, presenta: ' + esc(c.documento.split('.')[0]) + '.</span><p>' + esc(c.documento.indexOf('.') < c.documento.length - 1 ? c.documento.slice(c.documento.indexOf('.') + 1).trim() : 'El personal confirmará tu prioridad cuando te llame.') + '</p></div></div>' +
        '<div class="consentimiento"><h3>' + ico('privacy_tip') + 'Uso de tu condición</h3><p>Es un dato sensible. Solo lo usamos para darte prioridad en este turno y no lo compartimos (Ley N.° 29733).</p>' +
        '<div class="check"><input type="checkbox" id="f-consent"' + (W.consentimiento ? ' checked' : '') + ' aria-describedby="f-consent-err"><label for="f-consent">Autorizo que FilaPe use mi condición solo para dar prioridad a este turno.</label></div><p class="campo__error" id="f-consent-err" hidden></p></div>';
    }
    $('#pref-detalle').innerHTML = det;
  }

  function identidadTitular() {
    if (W.paraDni) { var a = S.autorizaciones.find(function (x) { return x.titularDni === W.paraDni && S.sesion && x.famDni === S.sesion.dni; }); return { dni: a.titularDni, nombre: a.titularNombre, celular: a.titularCel, correo: W.correo }; }
    return { dni: W.dni, nombre: (S.sesion && S.sesion.dni === W.dni && S.sesion.nombre) || (persona(W.dni) ? persona(W.dni).nombre : null), celular: W.cel, correo: W.correo };
  }

  function prefAplica() { var e = entidad(W.entidad), t = tramiteDe(e, W.tramite); return !!(W.condicion && t.preferente); }

  function renderPaso4() {
    var e = entidad(W.entidad), t = tramiteDe(e, W.tramite), s = sedeDe(e, W.sede), tit = identidadTitular();
    var pref = prefAplica();
    var p = pref ? colaPrefAntes(e.id, s.id, t.id) : personasAntes(e.id, s.id, t.id, null);
    var m = estimar(e.id, s.id, t.id, p, 0);
    $('#resumen-turno').innerHTML = '<dl class="resumen">' +
      '<dt>Titular</dt><dd>' + esc(tit.nombre || 'Titular del DNI ' + mascaraDni(tit.dni)) + ' · DNI ' + mascaraDni(tit.dni) + '</dd>' +
      (W.paraDni ? '<dt>Lo gestiona</dt><dd>' + esc(S.sesion.nombre) + '</dd>' : '') +
      '<dt>Entidad</dt><dd>' + esc(e.nombre) + ' <span class="insignia insignia--espera">' + esc(e.tipo) + '</span></dd>' +
      '<dt>Trámite</dt><dd>' + esc(t.nombre) + '</dd>' +
      '<dt>Sede</dt><dd>' + esc(s.nombre) + ' · ' + esc(s.distrito) + '</dd>' +
      '<dt>Atención</dt><dd>' + (pref ? '<span class="insignia insignia--pref">' + ico('accessible') + 'Preferente · ' + esc(condicion(W.condicion).nombre) + '</span>' : 'Regular') + '</dd>' +
      '<dt>Avisos al</dt><dd>' + mascaraCel(tit.celular) + '</dd></dl>' +
      '<div class="resumen__estimado"><div><span>Tu posición sería</span><strong class="tabular">' + (p + 1) + '</strong></div><div><span>Personas antes de ti</span><strong class="tabular">' + p + '</strong></div><div><span>Tiempo estimado</span><strong class="tabular">' + (m === null ? '—' : 'Unos ' + m + ' min') + '</strong></div></div>';
    $('#f-reglas').checked = W.reglas;
  }

  function colaPrefAntes(eid, sid, tid) {
    var fake = { pref: true, seq: Infinity };
    return personasAntes(eid, sid, tid, fake);
  }

  function errorGeneral(html) {
    var box = $('#err-turno');
    if (!html) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = html; box.hidden = false;
  }

  function validarPaso() {
    errorGeneral('');
    if (W.paso === 1) {
      W.dni = $('#f-dni').value.trim(); W.cel = $('#f-cel').value.trim(); W.correo = $('#f-correo').value.trim();
      var errs = [];
      var eDni = dniValido(W.dni) ? '' : MSG.dni; marcarError($('#f-dni'), $('#f-dni-err'), eDni); if (eDni) errs.push('#f-dni');
      var eCel = celValido(W.cel) ? '' : MSG.cel; marcarError($('#f-cel'), $('#f-cel-err'), eCel); if (eCel) errs.push('#f-cel');
      var eCo = correoValido(W.correo) ? '' : MSG.correo; marcarError($('#f-correo'), $('#f-correo-err'), eCo); if (eCo) errs.push('#f-correo');
      if (errs.length > 1) errorGeneral(ico('error') + '<p>Revisa ' + errs.length + ' datos marcados para continuar.</p>');
      if (errs.length) { $(errs[0]).focus(); return false; }
      if (!W.paraDni && S.sesion && S.sesion.dni !== W.dni) iniciarSesion({ dni: W.dni, celular: W.cel, correo: W.correo });
      if (!S.sesion) iniciarSesion({ dni: W.dni, celular: W.cel, correo: W.correo });
      return true;
    }
    if (W.paso === 2) {
      ['entidad', 'tramite', 'sede'].forEach(function (k) { var el = $('#f-' + k + '-err'); if (el) { el.hidden = true; el.textContent = ''; } });
      $('#f-tramite').removeAttribute('aria-invalid');
      if (!W.entidad) { var ee = $('#f-entidad-err'); ee.textContent = 'Elige la entidad para continuar.'; ee.hidden = false; $('#op-entidades input').focus(); return false; }
      if (!W.tramite) { marcarError($('#f-tramite'), $('#f-tramite-err'), 'Elige el trámite para continuar.'); $('#f-tramite').focus(); return false; }
      if (!W.sede) { var es = $('#f-sede-err'); es.textContent = 'Elige la sede para continuar.'; es.hidden = false; $('#op-sedes input').focus(); return false; }
      return true;
    }
    if (W.paso === 3) {
      if (prefAplica()) {
        var c = $('#f-consent');
        W.consentimiento = c.checked;
        marcarError(c, $('#f-consent-err'), c.checked ? '' : 'Marca la autorización para usar tu condición, o elige «No necesito atención preferente».');
        if (!c.checked) { c.focus(); return false; }
      }
      return true;
    }
    if (W.paso === 4) {
      var r = $('#f-reglas');
      W.reglas = r.checked;
      marcarError(r, $('#f-reglas-err'), r.checked ? '' : 'Confirma que leíste las reglas de uso para generar tu turno.');
      if (!r.checked) { r.focus(); return false; }
      return true;
    }
    return true;
  }

  function enviarAsistente(ev) {
    ev.preventDefault();
    if (!validarPaso()) return;
    if (W.paso < 4) {
      W.paso++;
      renderAsistente();
      var leg = $('#form-turno .paso[data-paso="' + W.paso + '"] .paso__t');
      leg.setAttribute('tabindex', '-1'); leg.focus();
      anunciar('Paso ' + W.paso + ' de 4.');
      return;
    }
    generarTurno();
  }

  function generarTurno() {
    if (!datosDisponibles()) {
      errorGeneral(ico('wifi_off') + '<div><span class="alerta__t">No pudimos generar tu turno</span><p>' + (enLinea() ? 'El servicio de la cola no responde en este momento.' : 'No hay conexión a internet.') + ' Tus datos se conservan: inténtalo de nuevo en unos segundos.</p></div>');
      $('#err-turno').focus();
      return;
    }
    var e = entidad(W.entidad), t = tramiteDe(e, W.tramite), s = sedeDe(e, W.sede), tit = identidadTitular();
    var existente = S.turnos.find(function (x) { return activo(x) && x.titular.dni === tit.dni && x.entidad === e.id && x.sede === s.id && x.tramite === t.id; });
    if (existente) {
      var d = existente.dato || {};
      errorGeneral(ico('info') + '<div><span class="alerta__t">Ya tienes un turno activo para este trámite en esta sede</span><p>Tu turno es el ' + esc(existente.numero) + (d.pos ? ', en la posición ' + d.pos : '') + '. No se creó otro turno.</p><div class="alerta__acciones"><a class="btn btn--primario btn--sm" href="#mi-turno" data-accion="ver-turno" data-id="' + existente.id + '">Ver mi turno</a></div></div>');
      $('#err-turno').className = 'alerta alerta--info';
      $('#err-turno').focus();
      return;
    }
    $('#err-turno').className = 'alerta alerta--error';
    var rt = sedeRT(e.id, s.id);
    var pref = prefAplica();
    var numero;
    if (pref) { rt.numP++; numero = 'P-' + ('00' + rt.numP).slice(-3); } else { rt.numA++; numero = 'A-' + ('00' + rt.numA).slice(-3); }
    var codigo = 'FP-' + numero.replace('-', '') + '-' + azar(4);
    var gestor = W.paraDni ? { dni: S.sesion.dni, nombre: S.sesion.nombre || 'DNI ' + mascaraDni(S.sesion.dni), parentesco: S.autorizaciones.find(function (a) { return a.titularDni === W.paraDni && a.famDni === S.sesion.dni; }).parentesco } : null;
    var turno = {
      id: 't' + ahora().toString(36) + azar(3), numero: numero, codigo: codigo, pref: pref, condicion: pref ? W.condicion : null,
      entidad: e.id, sede: s.id, tramite: t.id, titular: tit, gestor: gestor,
      creado: ahora(), registro: hhmm(ahora()), estado: 'espera', modulo: null, llamadoEn: 0, llegada: 0,
      masTiempo: false, extraMin: 0, avisos: true, umbral: 3, avisoProximo: false, historial: []
    };
    rt.seq++;
    rt.cola.push({ numero: numero, titular: tit.nombre || 'Titular del DNI ' + mascaraDni(tit.dni), dni: tit.dni, tramite: t.id, registro: turno.registro, codigo: codigo, pref: pref, condicion: turno.condicion, seq: rt.seq, estado: 'espera', turnoId: turno.id });
    S.turnos.push(turno);
    historial(turno, gestor ? 'Turno generado por ' + gestor.nombre + ' (' + gestor.parentesco + ').' : 'Turno generado.');
    actualizarDato(turno, true);
    UI.turnoSel = turno.id;
    UI.msgTurno = { id: turno.id, estado: turno.estado, tipo: 'exito', html: ico('check_circle') + '<div><span class="alerta__t">' + (gestor ? 'Turno ' + numero + ' generado a nombre de ' + esc(tit.nombre) + '.' : '¡Listo! Tu turno es el ' + numero + '.') + '</span><p>' + (gestor ? 'Ambos pueden ver el turno y recibir sus avisos. ' : '') + 'Estás en la posición ' + turno.dato.pos + (turno.dato.m !== null ? ', unos ' + turno.dato.m + ' minutos' : '') + '. Siguiente paso: sigue tu turno aquí; te avisaremos cuando falten pocas personas.</p></div>' };
    guardar();
    reiniciarAsistente(true);
    irA('mi-turno');
    anunciar((gestor ? 'Turno ' + numero + ' generado a nombre de ' + tit.nombre : 'Turno ' + numero + ' generado') + '. Posición ' + turno.dato.pos + '.');
  }

  /* ------------------------------------------------------------------ */
  /* Mi turno                                                            */
  /* ------------------------------------------------------------------ */
  var ESTADOS = {
    espera: { txt: 'En espera', ico: 'hourglass_top', cls: 'espera' },
    proximo: { txt: 'Próximo', ico: 'notifications_active', cls: 'proximo' },
    llamado: { txt: 'Es tu turno', ico: 'campaign', cls: 'llamado' },
    atencion: { txt: 'En atención', ico: 'support_agent', cls: 'atencion' },
    atendido: { txt: 'Atendido', ico: 'task_alt', cls: 'atendido' },
    cancelado: { txt: 'Cancelado', ico: 'cancel', cls: 'cancelado' },
    ausente: { txt: 'No presentado', ico: 'person_off', cls: 'ausente' }
  };

  function moduloEsperado(t) {
    var rt = sedeRT(t.entidad, t.sede);
    var mods = modsTramite(t.entidad, t.sede, t.tramite);
    if (panelEnSede(t.entidad, t.sede)) { var sim = mods.filter(function (m) { return m !== D.personalDemo.modulo; }); if (sim.length) mods = sim; }
    if (!mods.length) return null;
    var p = t.dato && t.dato.p ? t.dato.p : 0;
    return mods.slice().sort()[(rt.rr + p) % mods.length];
  }

  function frase(t, d) {
    var s = sedeDe(entidad(t.entidad), t.sede);
    var est = d.estado;
    if (est === 'llamado') return { cls: 'frase--llamado', ico: 'campaign', txt: 'Es tu turno: acércate al módulo indicado. Ve al Módulo ' + d.modulo + ', ' + s.ubicaciones[d.modulo] + '.' };
    if (est === 'atencion') return { cls: 'frase--neutra', ico: 'support_agent', txt: 'Te están atendiendo en el Módulo ' + d.modulo + '.' };
    if (est === 'atendido') return { cls: 'frase--neutra', ico: 'task_alt', txt: 'Trámite atendido' + (t.atendidoEn ? ' a las ' + hhmm(t.atendidoEn) : '') + '. Gracias por usar FilaPe.' };
    if (est === 'ausente') return { cls: 'frase--neutra', ico: 'person_off', txt: 'Tu turno venció porque no te acercaste dentro de los 10 minutos de tolerancia. Si aún necesitas el trámite, genera un nuevo turno.' };
    if (d.m === null) return { cls: 'frase--proximo', ico: 'warning', txt: 'Ningún módulo atiende tu trámite en este momento. Tu turno se mantiene y te avisaremos cuando vuelvan a atender.' };
    var base = (d.p === 1 ? 'Falta 1 persona' : 'Faltan ' + d.p + ' personas') + ', unos ' + d.m + ' minutos.';
    if (t.llegada) { var me = moduloEsperado(t); return { cls: est === 'proximo' ? 'frase--proximo' : '', ico: 'how_to_reg', txt: (est === 'proximo' ? 'Tu turno está próximo. ' : '') + 'Ya estás en la sede. ' + base + (me ? ' Espera cerca del Módulo ' + me + '.' : '') }; }
    var sal = salida(d.m);
    var rec = sal.ahora ? ' Te recomendamos salir ahora hacia la sede.' : ' Te recomendamos salir a las ' + sal.hora + '.';
    if (est === 'proximo') return { cls: 'frase--proximo', ico: 'notifications_active', txt: 'Tu turno está próximo. ' + base + rec };
    return { cls: '', ico: 'directions_walk', txt: base + rec };
  }

  function renderMiTurno() {
    var cont = $('#mi-turno-cont');
    var lista = turnosVisibles();
    if (!lista.some(function (t) { return t.id === UI.turnoSel; })) UI.turnoSel = lista.length ? lista[0].id : null;
    var t = UI.turnoSel && turnoPorId(UI.turnoSel);
    var datoSinHora = t && t.dato ? Object.assign({}, t.dato, { hora: 0 }) : null;
    var clave = JSON.stringify([lista.map(function (x) { return x.id + x.estado; }), datoSinHora, t && [t.llegada, t.masTiempo, t.avisos, t.umbral, t.cambio, t.estado, t.noAcredita, t.modulo, t.historial && t.historial.length, t.verPref], UI.msgTurno, datosDisponibles(), enLinea(), S.ultimoDato && !datosDisponibles() ? S.ultimoDato : 0, t ? sedeRT(t.entidad, t.sede).cerrados.join() : '']);
    if (clave === UI.miTurnoClave) { var hd = $('[data-hora-dato]'); if (hd && t && t.dato) hd.textContent = hhmmss(t.dato.hora); actualizarHoras(); return; }
    UI.miTurnoClave = clave;
    if (!t) { reemplazar(cont, htmlVacio()); return; }
    var tabs = lista.length > 1 ? '<div class="turno-tabs" role="group" aria-label="Tus turnos">' + lista.map(function (x) { return '<button type="button" id="tab-' + x.id + '" data-accion="sel-turno" data-id="' + x.id + '" aria-pressed="' + (x.id === t.id) + '">' + esc(x.numero) + ' · ' + esc(entidad(x.entidad).nombre) + '</button>'; }).join('') + '</div>' : '';
    reemplazar(cont, tabs + '<div class="mi-turno">' + htmlTurno(t) + '<div class="mi-turno__lado">' + htmlSede(t) + htmlAvisosConf(t) + htmlHistorial(t) + '</div></div>');
    if (UI.resaltar[t.id] && ahora() - UI.resaltar[t.id] < 4000) { var dpos = $('#mt-pos'); if (dpos) dpos.classList.add('resaltado'); }
  }

  /* Cambia el contenido sin perder lo escrito ni el foco del teclado. */
  function reemplazar(cont, html) {
    var vals = {};
    $$('input[id], select[id]', cont).forEach(function (el) { vals[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    var act = document.activeElement, focoId = act && act.id && cont.contains(act) ? act.id : null, selS = null, selE = null;
    try { if (focoId && typeof act.selectionStart === 'number') { selS = act.selectionStart; selE = act.selectionEnd; } } catch (e) { /* sin selección */ }
    cont.innerHTML = html;
    Object.keys(vals).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || !cont.contains(el) || el.hasAttribute('data-estado')) return;
      if (el.type === 'checkbox') el.checked = vals[id];
      else if (el.tagName === 'SELECT') { if ($$('option', el).some(function (o) { return o.value === vals[id] && !o.disabled; })) el.value = vals[id]; }
      else if (el.type !== 'password' || vals[id]) el.value = vals[id];
    });
    if (focoId) {
      var f = document.getElementById(focoId);
      if (f) { f.focus({ preventScroll: true }); try { if (selS !== null) f.setSelectionRange(selS, selE); } catch (e) { /* no aplica */ } }
    }
  }

  function htmlVacio() {
    var s = S.sesion;
    return '<div class="tarjeta vacio"><img src="assets/img/sin-turno.svg" alt="" width="220" height="170"><div>' +
      '<h2>No tienes turnos activos</h2><p>' + (s ? 'Cuando generes un turno, aquí verás tu posición, el tiempo estimado y cuándo salir hacia la sede. Si un familiar te autorizó, sus turnos también aparecen aquí.' : 'Si ya tienes un turno, inicia sesión con tu DNI o consúltalo con el código de tu comprobante.') + '</p>' +
      '<div class="vacio__btns"><a class="btn btn--primario" href="#generar">' + ico('calendar_month') + 'Generar mi turno</a>' + (s ? '' : '<button type="button" class="btn btn--contorno" data-accion="sesion">' + ico('login') + 'Iniciar sesión</button>') + '</div>' +
      '<div class="consulta-codigo"><form id="form-codigo" novalidate><div class="campo"><label for="f-codigo">Código del comprobante</label><p class="campo__ayuda" id="f-codigo-ayuda">Está en tu comprobante. Ejemplo: FP-A072-3SFH.</p><input id="f-codigo" type="text" autocomplete="off" autocapitalize="characters" aria-describedby="f-codigo-ayuda f-codigo-err"><p class="campo__error" id="f-codigo-err" hidden></p></div><button type="submit" class="btn btn--contorno">' + ico('search') + 'Consultar</button></form></div>' +
      '</div></div>';
  }

  function htmlTurno(t) {
    var e = entidad(t.entidad), s = sedeDe(e, t.sede), tr = tramiteDe(e, t.tramite);
    var d = t.dato || { estado: t.estado };
    var disp = datosDisponibles();
    var est = ESTADOS[d.estado] || ESTADOS.espera;
    var alertas = '';
    if (UI.msgTurno && UI.msgTurno.id === t.id && (!UI.msgTurno.estado || UI.msgTurno.estado === t.estado)) alertas += '<div class="alerta alerta--' + UI.msgTurno.tipo + '" id="mt-msg" tabindex="-1">' + UI.msgTurno.html + '</div>';
    if (!enLinea()) alertas += '<div class="alerta alerta--aviso">' + ico('wifi_off') + '<div><span class="alerta__t">Sin conexión: la información puede estar desactualizada.</span><p>Último dato recibido a las ' + hhmmss(S.ultimoDato) + '. Se actualizará cuando vuelva la conexión.</p></div></div>';
    else if (S.demo.falla) alertas += '<div class="alerta alerta--error">' + ico('cloud_off') + '<div><span class="alerta__t">El dato no está disponible en este momento.</span><p>No pudimos obtener el estado de la cola. Última actualización a las ' + hhmmss(S.ultimoDato) + (d.pos ? ': posición ' + d.pos + (d.m !== null ? ', unos ' + d.m + ' minutos' : '') : '') + '. Volveremos a intentarlo en unos segundos.</p></div></div>';
    if (t.cambio && activo(t) && ahora() - t.cambio.hora < 3 * 60000) alertas += '<div class="alerta alerta--aviso">' + ico('update') + '<div><span class="alerta__t">Tu tiempo estimado cambió de ' + t.cambio.de + ' a ' + t.cambio.a + ' minutos.</span><p>Motivo: ' + esc(t.cambio.motivo) + '. ' + (t.cambio.salir === 'ahora' ? 'Te sugerimos salir ahora.' : 'Te sugerimos salir a las ' + t.cambio.salir + '.') + '</p><div class="alerta__acciones"><button type="button" class="btn btn--contorno btn--sm" id="mt-cambio-ok" data-accion="cambio-ok" data-id="' + t.id + '">Entendido</button></div></div></div>';
    if (t.noAcredita && activo(t)) alertas += '<div class="alerta alerta--info">' + ico('info') + '<p>No se pudo acreditar tu prioridad. Tu turno pasó a la cola regular según la hora en que lo sacaste (' + t.registro + ').</p></div>';

    if (t.estado === 'cancelado') {
      return '<article class="tarjeta turno" aria-labelledby="mt-num"><div class="turno__cuerpo">' + alertas + '<div class="alerta alerta--info">' + ico('cancel') + '<div><span class="alerta__t" id="mt-num">Turno cancelado</span><p>Cancelaste el turno ' + esc(t.numero) + ' de ' + esc(e.nombre) + ' (' + esc(tr.nombre) + '). Tu lugar quedó libre para otra persona.</p><div class="alerta__acciones"><a class="btn btn--primario" href="#generar" id="mt-nuevo">' + ico('add') + 'Generar un nuevo turno</a></div></div></div></div></article>';
    }

    var prefBadge = t.pref && !t.noAcredita ? '<span class="insignia insignia--pref">' + ico('accessible') + 'Atención preferente · ' + esc(condicion(t.condicion).nombre) + '</span>' : '';
    var datos;
    if (activo(t) && (d.estado === 'espera' || d.estado === 'proximo')) {
      var noDisp = !disp && S.demo.falla && enLinea();
      datos = '<dl class="turno__datos">' +
        '<div class="dato" id="mt-pos"><dt>Posición</dt><dd>' + (noDisp ? '—' : d.pos) + '</dd></div>' +
        '<div class="dato"><dt>Personas antes de ti</dt><dd>' + (noDisp ? '—' : d.p) + '</dd></div>' +
        '<div class="dato"><dt>Tiempo estimado</dt><dd>' + (noDisp || d.m === null ? '—' : d.m + ' min') + (t.pref && !t.noAcredita && !noDisp ? '<small>Ya considera la cola preferente</small>' : '') + '</dd></div></dl>';
    } else datos = '';
    var f = frase(t, d);
    var fraseHtml = (S.demo.falla && enLinea() && (d.estado === 'espera' || d.estado === 'proximo')) ? '' : '<p class="frase ' + f.cls + '">' + ico(f.ico) + '<span>' + esc(f.txt) + '</span></p>';
    var tol = '';
    if (d.estado === 'llamado' && !t.llamadoPorPanel) tol = '<p class="tolerancia">' + ico('timer') + '<span>Tolerancia: <span data-cuenta="' + (t.llamadoEn + D.toleranciaDemoSeg * 1000) + '">' + Math.max(0, Math.ceil((t.llamadoEn + D.toleranciaDemoSeg * 1000 - ahora()) / 1000)) + ' s</span> (10 minutos reales; acelerado en la demostración).</span></p>';
    var acciones = '';
    if (activo(t)) {
      acciones += '<button type="button" class="btn btn--suave" id="mt-comp" data-accion="comprobante" data-id="' + t.id + '">' + ico('qr_code_2') + 'Ver comprobante</button>';
      if (t.estado !== 'atencion') {
        if (!t.llegada) acciones += '<button type="button" class="btn btn--exito" id="mt-llegue" data-accion="llegue" data-id="' + t.id + '">' + ico('how_to_reg') + 'Ya llegué</button>';
        acciones += '<button type="button" class="btn btn--contorno" id="mt-mas" data-accion="mas-tiempo" data-id="' + t.id + '">' + ico('more_time') + 'Necesito más tiempo</button>';
        acciones += '<button type="button" class="btn btn--contorno" id="mt-cancelar" data-accion="cancelar" data-id="' + t.id + '">' + ico('cancel') + 'Cancelar turno</button>';
      }
      if (t.pref && !t.noAcredita) acciones += '<button type="button" class="btn btn--contorno" id="mt-pref" data-accion="ver-pref" data-id="' + t.id + '" aria-expanded="' + !!t.verPref + '" aria-controls="mt-pref-det">' + ico('accessible') + 'Detalle de la prioridad</button>';
    } else {
      acciones += '<a class="btn btn--primario" href="#generar" id="mt-nuevo">' + ico('add') + 'Generar un nuevo turno</a>';
      acciones += '<button type="button" class="btn btn--suave" id="mt-comp" data-accion="comprobante" data-id="' + t.id + '">' + ico('qr_code_2') + 'Ver comprobante</button>';
    }
    var prefDet = '';
    if (t.pref && !t.noAcredita && t.verPref) { var c = condicion(t.condicion); prefDet = '<div class="alerta alerta--pref" id="mt-pref-det" style="margin-top:1rem">' + ico(c.icono) + '<div><span class="alerta__t">Al llegar, presenta: ' + esc(c.documento.split('.')[0]) + '.</span><p>El personal confirmará tu prioridad cuando te llame. Si no puedes acreditarla, tu turno pasa a la cola regular según la hora en que lo sacaste (' + t.registro + ').</p></div></div>'; }
    var llegadaTxt = t.llegada ? '<span>' + ico('how_to_reg') + 'Llegada registrada a las ' + hhmm(t.llegada) + '</span>' : '';
    return '<article class="tarjeta turno" aria-labelledby="mt-num-etq mt-num">' +
      '<div class="turno__cab"><div class="turno__entidad"><span class="entidad__ico">' + ico(e.icono) + '</span><div><strong>' + esc(e.nombre) + '</strong><p>' + esc(tr.nombre) + '</p><p>' + esc(s.nombre) + ' · ' + esc(s.distrito) + '</p></div></div>' +
      '<span class="insignia insignia--' + est.cls + '">' + ico(est.ico) + esc(est.txt) + '</span></div>' +
      '<div class="turno__cuerpo">' + alertas +
      '<div class="turno__numero-zona"><div><span class="turno__etq" id="mt-num-etq">Tu turno</span><span class="turno__numero' + (t.pref && !t.noAcredita ? ' turno__numero--pref' : '') + '" id="mt-num">' + esc(t.numero) + '</span></div>' + prefBadge + '</div>' +
      datos + fraseHtml +
      '<p class="turno__actualizado">' + ico('update') + (datosDisponibles() ? '<span>Actualizado a las <span data-hora-dato>' + hhmmss(d.hora || ahora()) + '</span> · se actualiza solo</span>' : '<span>Último dato: ' + hhmmss(S.ultimoDato) + '</span>') + '</p>' +
      tol + '<div class="turno__acciones">' + acciones + '</div>' + prefDet + '</div>' +
      '<div class="turno__pie"><span>' + ico('person') + 'Titular: ' + esc(t.titular.nombre || 'DNI ' + mascaraDni(t.titular.dni)) + '</span>' + (t.gestor ? '<span>' + ico('family_restroom') + 'Gestionado por ' + esc(t.gestor.nombre) + ' (' + esc(t.gestor.parentesco) + ')</span>' : '') + '<span>' + ico('schedule') + 'Generado a las ' + t.registro + '</span>' + llegadaTxt + '<span>' + ico('confirmation_number') + 'Código <span class="codigo">' + esc(t.codigo) + '</span></span></div>' +
      '</article>';
  }

  function htmlSede(t) {
    var e = entidad(t.entidad), s = sedeDe(e, t.sede), rt = sedeRT(t.entidad, t.sede);
    var d = t.dato || {};
    var act = d.activos || modsActivos(t.entidad, t.sede);
    var mt = d.modsTramite || modsTramite(t.entidad, t.sede, t.tramite);
    var lista = '';
    for (var i = 1; i <= s.modulosTotal; i++) {
      var on = act.indexOf(i) >= 0, tuyo = mt.indexOf(i) >= 0;
      lista += '<li class="' + (on ? 'on' : 'off') + (tuyo && on ? ' tuyo' : '') + '"><strong>' + i + '</strong>' + (on ? (tuyo ? 'Tu trámite' : 'Atiende') : 'Cerrado') + '</li>';
    }
    var ritmoTxt = !mt.length ? 'Ningún módulo atiende tu trámite ahora.' : (rt.retraso > 0 ? 'La atención va más lenta de lo normal.' : (rt.cerrados.length ? 'La cola avanza más lento porque cerró un módulo.' : 'La cola avanza a ritmo normal.'));
    return '<section class="tarjeta sede-estado" aria-labelledby="t-sede-estado"><h2 id="t-sede-estado">' + ico('domain') + 'Estado de la sede</h2>' +
      '<p class="sede-estado__resumen">' + act.length + ' de ' + s.modulosTotal + ' módulos atendiendo</p>' +
      '<ul class="modulos" aria-label="Módulos de la sede">' + lista + '</ul>' +
      '<p>' + (mt.length ? 'Para tu trámite ' + (mt.length === 1 ? 'atiende el módulo ' : 'atienden los módulos ') + listaY(mt.map(String)) + '. ' : '') + ritmoTxt + '</p>' +
      '<p style="margin:0">Afluencia ' + s.afluencia.toLowerCase() + '.</p></section>';
  }

  function htmlAvisosConf(t) {
    if (!activo(t)) return '';
    return '<section class="tarjeta avisos-conf" aria-labelledby="t-avisos-conf"><h2 id="t-avisos-conf">' + ico('notifications') + 'Avisos</h2>' +
      '<button type="button" class="interruptor" role="switch" id="mt-avisos" aria-checked="' + !!t.avisos + '" data-accion="avisos" data-id="' + t.id + '"><span>Recibir avisos de este turno</span><span class="interruptor__pista" aria-hidden="true"></span></button>' +
      '<div class="campo" style="margin:.5rem 0 0"><label for="mt-umbral">Avisarme cuando falten</label><select id="mt-umbral" data-estado data-id="' + t.id + '"' + (t.avisos ? '' : ' disabled') + '>' + [5, 3, 1].map(function (n) { return '<option value="' + n + '"' + (t.umbral === n ? ' selected' : '') + '>' + plural(n, 'turno', 'turnos') + '</option>'; }).join('') + '</select></div>' +
      '<p class="campo__ayuda" style="margin:.5rem 0 0">Te avisamos una sola vez' + (t.titular.celular ? ', también por SMS al ' + mascaraCel(t.titular.celular) : '') + '.</p></section>';
  }

  function htmlHistorial(t) {
    if (!t.historial || !t.historial.length) return '';
    return '<section class="tarjeta historial" aria-labelledby="t-hist"><h2 id="t-hist">' + ico('history') + 'Lo último de tu turno</h2><ol>' + t.historial.slice(0, 6).map(function (h) { return '<li><time>' + hhmm(h.t) + '</time><span>' + esc(h.txt) + '</span></li>'; }).join('') + '</ol></section>';
  }

  function actualizarHoras() {
    $$('[data-cuenta]').forEach(function (el) { el.textContent = Math.max(0, Math.ceil((Number(el.getAttribute('data-cuenta')) - ahora()) / 1000)) + ' s'; });
  }

  function msgTurno(t, tipo, html, txtAnuncio) {
    UI.msgTurno = { id: t.id, tipo: tipo, html: html, estado: t.estado };
    renderMiTurno();
    if (txtAnuncio) anunciar(txtAnuncio);
  }

  function sinConexionAccion(t, accion) {
    if (datosDisponibles()) return false;
    msgTurno(t, 'aviso', ico('wifi_off') + '<p>' + (enLinea() ? 'El servicio no responde' : 'Sin conexión') + ': no pudimos ' + accion + '. Inténtalo cuando vuelva la conexión.</p>', 'No se pudo ' + accion + '.');
    return true;
  }

  function accionLlegue(t) {
    if (sinConexionAccion(t, 'registrar tu llegada')) return;
    var d = t.dato;
    var s = sedeDe(entidad(t.entidad), t.sede);
    if (t.estado === 'espera') {
      var txt = 'Todavía no corresponde confirmar tu llegada. ' + (d.p === 1 ? 'Falta 1 persona' : 'Faltan ' + d.p + ' personas') + ', unos ' + d.m + ' minutos. Te avisaremos cuando estés cerca.';
      msgTurno(t, 'aviso', ico('schedule') + '<p>' + esc(txt) + '</p>', txt);
      return;
    }
    t.llegada = ahora();
    var mod = t.estado === 'llamado' ? t.modulo : moduloEsperado(t);
    historial(t, 'Registraste tu llegada a la sede.');
    var txt2 = 'Llegada registrada a las ' + hhmm(t.llegada) + '. La entidad sabe que estás en la sede.' + (mod ? ' Dirígete al Módulo ' + mod + ' (' + s.ubicaciones[mod] + ').' : '');
    guardar();
    msgTurno(t, 'exito', ico('how_to_reg') + '<div><span class="alerta__t">Llegada registrada a las ' + hhmm(t.llegada) + '</span><p>La entidad sabe que estás en la sede.' + (mod ? ' Dirígete al Módulo ' + mod + ' (' + esc(s.ubicaciones[mod]) + ').' : '') + '</p></div>', txt2);
  }

  function accionMasTiempo(t) {
    if (sinConexionAccion(t, 'darte más tiempo')) return;
    if (t.masTiempo) {
      var txt = 'Ya usaste tu solicitud de más tiempo en este turno. Si no llegas cuando te llamen, tendrás 10 minutos de tolerancia antes de que el turno se marque como no presentado.';
      msgTurno(t, 'aviso', ico('info') + '<p>' + txt + '</p>', txt);
      return;
    }
    t.masTiempo = true;
    t.extraMin = 10;
    if (t.estado === 'llamado') {
      liberarModulo(t);
      var it = itemDeTurno(t); if (it) { it.estado = 'espera'; it.modulo = null; }
      t.estado = 'proximo'; t.modulo = null; t.llamadoPorPanel = false;
    }
    actualizarDato(t, true);
    historial(t, 'Pediste 10 minutos más.');
    guardar();
    var txt2 = 'Listo: tienes 10 minutos más para llegar. Tu nuevo tiempo estimado es de ' + t.dato.m + ' minutos y conservas tu turno.';
    msgTurno(t, 'exito', ico('more_time') + '<p>' + txt2 + '</p>', txt2);
  }

  function accionCancelar(t) {
    if (sinConexionAccion(t, 'cancelar tu turno')) return;
    confirmar({ titulo: '¿Cancelar el turno ' + t.numero + '?', texto: 'Si lo cancelas, tu lugar queda libre para otra persona y no podrás recuperarlo.', si: 'Sí, cancelar', no: 'No, mantener' }).then(function (ok) {
      if (!ok) {
        var d = t.dato || {};
        var txt = 'Tu turno ' + t.numero + ' sigue en espera' + (d.pos ? ' en la posición ' + d.pos : '') + '.';
        msgTurno(t, 'info', ico('info') + '<p>' + txt + '</p>', txt);
        return;
      }
      t.estado = 'cancelado'; t.canceladoEn = ahora();
      var it = itemDeTurno(t); if (it) it.estado = 'cancelado';
      liberarModulo(t);
      historial(t, 'Cancelaste el turno.');
      actualizarDato(t, true);
      UI.turnoSel = t.id; UI.msgTurno = null;
      guardar(); renderTodo();
      var h = $('#mt-num'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      anunciar('Turno cancelado.');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Comprobante y QR                                                    */
  /* ------------------------------------------------------------------ */
  function qrSvg(texto, cell) {
    var q = window.qrcode(0, 'M');
    q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: cell || 4, margin: 2, scalable: true });
  }
  function ponerQr(el, texto) {
    el.innerHTML = qrSvg(texto);
    var svg = el.querySelector('svg'); if (svg) { svg.setAttribute('aria-hidden', 'true'); svg.removeAttribute('role'); }
  }

  function abrirComprobante(t) {
    var e = entidad(t.entidad), s = sedeDe(e, t.sede), tr = tramiteDe(e, t.tramite);
    var filas = [
      ['Entidad', e.nombre + ' · ' + e.tipo], ['Trámite', tr.nombre], ['Sede', s.nombre + ' · ' + s.distrito],
      ['Fecha', fecha(t.creado) + ', ' + t.registro], ['Titular', (t.titular.nombre || 'Titular') + ' · DNI ' + mascaraDni(t.titular.dni)]
    ];
    if (t.gestor) filas.push(['Gestionado por', t.gestor.nombre + ' (' + t.gestor.parentesco + ')']);
    filas.push(['Atención', t.pref && !t.noAcredita ? 'Preferente · ' + condicion(t.condicion).nombre : 'Regular']);
    filas.push(['Código', t.codigo]);
    $('#dlg-comp-cuerpo').innerHTML = '<div class="comprobante"><div><span class="turno__etq">Turno</span><p class="comprobante__num">' + esc(t.numero) + '</p>' +
      (t.pref && !t.noAcredita ? '<p><span class="insignia insignia--pref">' + ico('accessible') + 'Atención preferente</span></p>' : '') +
      '<dl>' + filas.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd' + (f[0] === 'Código' ? ' class="codigo"' : '') + '>' + esc(f[1]) + '</dd>'; }).join('') + '</dl></div>' +
      '<div class="comprobante__qr"><div class="qr" id="comp-qr" role="img" aria-label="Código QR del comprobante ' + esc(t.codigo) + '"></div>Muéstralo en la sede</div></div>' +
      '<p class="campo__ayuda" style="margin-top:1rem">Vale solo para hoy y para esta sede. El personal puede validarlo con el código.</p>' +
      '<button type="button" class="btn btn--primario btn--bloque" data-accion="descargar" data-id="' + t.id + '">' + ico('download') + 'Descargar comprobante (PNG)</button>';
    ponerQr($('#comp-qr'), t.codigo);
    abrirDialogo('dlg-comprobante');
  }

  function descargarComprobante(t) {
    var e = entidad(t.entidad), s = sedeDe(e, t.sede), tr = tramiteDe(e, t.tramite);
    var c = document.createElement('canvas'), W0 = 720, H0 = 1000;
    c.width = W0; c.height = H0;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W0, H0);
    x.fillStyle = '#0B2A4A'; x.fillRect(0, 0, W0, 110);
    x.fillStyle = '#ffffff'; x.font = '700 40px Roboto, Arial, sans-serif'; x.fillText('FilaPe', 48, 70);
    x.font = '400 22px Roboto, Arial, sans-serif'; x.fillText('Comprobante de turno', 210, 68);
    x.fillStyle = '#475467'; x.font = '500 24px Roboto, Arial, sans-serif'; x.fillText('Turno', 48, 170);
    x.fillStyle = t.pref && !t.noAcredita ? '#5B34A6' : '#0B2A4A'; x.font = '700 96px Roboto, Arial, sans-serif'; x.fillText(t.numero, 44, 260);
    var y = 300;
    if (t.pref && !t.noAcredita) { x.fillStyle = '#F1EBFA'; x.fillRect(48, y - 4, 520, 44); x.fillStyle = '#5B34A6'; x.font = '700 22px Roboto, Arial, sans-serif'; x.fillText('Atención preferente · ' + condicion(t.condicion).nombre, 62, y + 26); y += 64; }
    var filas = [['Entidad', e.nombre + ' · ' + e.tipo], ['Trámite', tr.nombre], ['Sede', s.nombre], ['Fecha', fecha(t.creado) + ', ' + t.registro], ['Titular', (t.titular.nombre || 'Titular') + ' · DNI ' + mascaraDni(t.titular.dni)]];
    if (t.gestor) filas.push(['Gestionado por', t.gestor.nombre + ' (' + t.gestor.parentesco + ')']);
    if (!(t.pref && !t.noAcredita)) filas.push(['Atención', 'Regular']);
    filas.forEach(function (f) {
      x.fillStyle = '#475467'; x.font = '400 22px Roboto, Arial, sans-serif'; x.fillText(f[0], 48, y + 24);
      x.fillStyle = '#101828'; x.font = '500 22px Roboto, Arial, sans-serif'; x.fillText(f[1], 230, y + 24);
      y += 44;
    });
    var q = window.qrcode(0, 'M'); q.addData(t.codigo); q.make();
    var n = q.getModuleCount(), tam = 280, cel = Math.floor(tam / (n + 4)), ox = Math.round((W0 - cel * (n + 4)) / 2), oy = Math.round(y + 30);
    x.fillStyle = '#ffffff'; x.fillRect(ox, oy, cel * (n + 4), cel * (n + 4));
    x.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(ox + (k + 2) * cel, oy + (r + 2) * cel, cel, cel);
    y = oy + cel * (n + 4) + 50;
    x.fillStyle = '#0B2A4A'; x.font = '700 34px monospace'; x.textAlign = 'center'; x.fillText(t.codigo, W0 / 2, y);
    x.fillStyle = '#475467'; x.font = '400 20px Roboto, Arial, sans-serif'; x.fillText('Vale solo para hoy y para esta sede.', W0 / 2, y + 40);
    x.fillText('Prototipo académico · datos de demostración', W0 / 2, H0 - 30);
    c.toBlob(function (b) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = 'comprobante-' + t.numero + '.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      anunciar('Descargaste el comprobante ' + t.numero + '.');
    }, 'image/png');
  }

  /* ------------------------------------------------------------------ */
  /* Familiares                                                          */
  /* ------------------------------------------------------------------ */
  var PARENTESCOS = ['Hijo', 'Hija', 'Esposo', 'Esposa', 'Padre', 'Madre', 'Hermano', 'Hermana', 'Nieto', 'Nieta', 'Otro'];

  function renderFamiliares() {
    var cont = $('#fam-cont'), s = S.sesion;
    if (!s) {
      cont.innerHTML = '<div class="tarjeta vacio"><img src="assets/img/familia.svg" alt="" width="240" height="170"><div><h2>Inicia sesión para continuar</h2><p>Con tu DNI y tu celular puedes autorizar a un familiar o ver los turnos de quienes te autorizaron.</p><div class="vacio__btns"><button type="button" class="btn btn--primario" data-accion="sesion" id="fam-sesion">' + ico('login') + 'Iniciar sesión</button></div></div></div>';
      return;
    }
    var mias = S.autorizaciones.filter(function (a) { return a.titularDni === s.dni; });
    var deOtros = autorizacionesDe(s.dni);
    var msg = UI.msgFam ? '<div class="alerta alerta--' + UI.msgFam.tipo + '" id="fam-msg" tabindex="-1">' + UI.msgFam.html + '</div>' : '';
    var form;
    if (UI.famPaso === 'codigo' && UI.famPendiente) {
      form = '<form id="form-fam-codigo" novalidate><p>Te enviamos un código de 6 números a tu celular ' + mascaraCel(s.celular || '900000000') + '. Escríbelo para confirmar que autorizas a <strong>' + esc(UI.famPendiente.famNombre) + '</strong>.</p>' +
        '<p class="demo-dato">' + ico('science') + 'Demostración: el código es ' + D.codigoVinculacionDemo + '.</p>' +
        '<div class="campo"><label for="fam-cod">Código de verificación</label><input id="fam-cod" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-describedby="fam-cod-err"' + (UI.famErrores.cod ? ' aria-invalid="true"' : '') + '><p class="campo__error" id="fam-cod-err"' + (UI.famErrores.cod ? '' : ' hidden') + '>' + esc(UI.famErrores.cod || '') + '</p></div>' +
        '<div class="acciones-fila"><button type="button" class="btn btn--contorno" data-accion="fam-volver" id="fam-volver">' + ico('arrow_back') + 'Volver</button><button type="submit" class="btn btn--primario" id="fam-confirmar">' + ico('verified') + 'Confirmar autorización</button></div></form>';
    } else {
      var v = UI.famValores || {};
      var err = UI.famErrores;
      form = '<form id="form-fam" novalidate><div class="fila-campos">' +
        '<div class="campo"><label for="fam-dni">DNI del familiar</label><p class="campo__ayuda" id="fam-dni-ayuda">8 números.</p><input id="fam-dni" type="text" inputmode="numeric" maxlength="8" autocomplete="off" value="' + esc(v.dni || '') + '" aria-describedby="fam-dni-ayuda fam-dni-err"' + (err.dni ? ' aria-invalid="true"' : '') + '><p class="campo__error" id="fam-dni-err"' + (err.dni ? '' : ' hidden') + '>' + esc(err.dni || '') + '</p></div>' +
        '<div class="campo"><label for="fam-cel">Celular del familiar</label><p class="campo__ayuda" id="fam-cel-ayuda">Le avisaremos aquí.</p><input id="fam-cel" type="tel" inputmode="numeric" maxlength="9" autocomplete="off" value="' + esc(v.cel || '') + '" aria-describedby="fam-cel-ayuda fam-cel-err"' + (err.cel ? ' aria-invalid="true"' : '') + '><p class="campo__error" id="fam-cel-err"' + (err.cel ? '' : ' hidden') + '>' + esc(err.cel || '') + '</p></div>' +
        '</div><div class="campo"><label for="fam-par">Parentesco</label><select id="fam-par">' + PARENTESCOS.map(function (p) { return '<option' + ((v.par || 'Hijo') === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
        '<div class="acciones-fila"><button type="submit" class="btn btn--primario" id="fam-enviar">' + ico('person_add') + 'Enviar código de confirmación</button><button type="button" class="enlace" data-accion="fam-ejemplo" id="fam-ejemplo">' + ico('edit') + 'Completar con datos de ejemplo</button></div></form>';
    }
    var listaMias = mias.length ? '<ul class="fam-lista">' + mias.map(function (a) {
      return '<li class="fam-item"><div class="fam-item__datos"><span class="avatar" aria-hidden="true">' + esc(a.famNombre.charAt(0)) + '</span><div><strong>' + esc(a.famNombre) + ' (' + esc(a.parentesco) + ')</strong><span>DNI ' + mascaraDni(a.famDni) + ' · Autorizado el ' + fecha(a.fecha) + '</span></div></div>' +
        '<div class="fam-item__acciones"><button type="button" class="btn btn--contorno btn--sm" id="fam-quitar-' + a.famDni + '" data-accion="fam-quitar" data-dni="' + a.famDni + '">' + ico('person_off') + 'Quitar acceso</button></div></li>';
    }).join('') + '</ul>' : '<p class="sub">Todavía no autorizaste a nadie.</p>';
    var listaOtros = deOtros.length ? '<ul class="fam-lista">' + deOtros.map(function (a) {
      var n = S.turnos.filter(function (t) { return t.titular.dni === a.titularDni && activo(t); }).length;
      return '<li class="fam-item"><div class="fam-item__datos"><span class="avatar" aria-hidden="true">' + esc(a.titularNombre.charAt(0)) + '</span><div><strong>' + esc(a.titularNombre) + '</strong><span>Te autorizó como ' + esc(a.parentesco.toLowerCase()) + ' · ' + plural(n, 'turno activo', 'turnos activos') + '</span></div></div>' +
        '<div class="fam-item__acciones"><button type="button" class="btn btn--primario btn--sm" id="fam-gen-' + a.titularDni + '" data-accion="fam-generar" data-dni="' + a.titularDni + '">' + ico('calendar_month') + 'Generar turno a su nombre</button><button type="button" class="btn btn--contorno btn--sm" id="fam-ver-' + a.titularDni + '" data-accion="fam-ver" data-dni="' + a.titularDni + '">' + ico('search') + 'Ver sus turnos</button></div></li>';
    }).join('') + '</ul>' : '<p class="sub">Nadie te ha autorizado todavía.</p>';
    var vConsulta = UI.famConsulta || '';
    cont.innerHTML = msg + '<div class="fam">' +
      '<section class="tarjeta" aria-labelledby="t-fam-autorizar"><h2 id="t-fam-autorizar">' + ico('person_add') + 'Autorizar a un familiar</h2><p class="sub">Podrá sacar y seguir tus turnos. Tus turnos siguen a tu nombre.</p>' + form + '</section>' +
      '<div class="mi-turno__lado">' +
      '<section class="tarjeta" aria-labelledby="t-fam-mias"><h2 id="t-fam-mias">' + ico('verified') + 'Personas que autorizaste</h2>' + listaMias + '</section>' +
      '<section class="tarjeta" aria-labelledby="t-fam-otros"><h2 id="t-fam-otros">' + ico('family_restroom') + 'Personas que te autorizaron</h2>' + listaOtros +
      '<form id="form-fam-consulta" class="consulta-codigo" novalidate><div class="acciones-fila"><div class="campo"><label for="fam-cons-dni">Ver los turnos de otra persona (DNI)</label><input id="fam-cons-dni" type="text" inputmode="numeric" maxlength="8" autocomplete="off" value="' + esc(vConsulta) + '" aria-describedby="fam-cons-err"></div><button type="submit" class="btn btn--contorno" id="fam-cons-btn">' + ico('search') + 'Consultar</button></div><p class="campo__error" id="fam-cons-err" hidden></p></form></section>' +
      '</div></div>';
  }

  function enviarFamiliar() {
    var s = S.sesion;
    var dni = $('#fam-dni').value.trim(), cel = $('#fam-cel').value.trim(), par = $('#fam-par').value;
    UI.famValores = { dni: dni, cel: cel, par: par };
    var err = {};
    if (!dniValido(dni)) err.dni = 'El DNI debe tener 8 dígitos numéricos.';
    else if (dni === s.dni) err.dni = 'No puedes autorizarte a ti misma o a ti mismo. Escribe el DNI de tu familiar.';
    else if (autorizado(s.dni, dni)) err.dni = 'Esa persona ya está autorizada.';
    if (!celValido(cel)) err.cel = 'El celular debe tener 9 dígitos y empezar con 9.';
    UI.famErrores = err;
    if (err.dni || err.cel) {
      UI.msgFam = { tipo: 'error', html: ico('error') + '<p>No se realizó la vinculación. Corrige el dato marcado.</p>' };
      renderFamiliares();
      $(err.dni ? '#fam-dni' : '#fam-cel').focus();
      anunciar('No se realizó la vinculación. Corrige el dato marcado. ' + (err.dni || err.cel));
      return;
    }
    UI.msgFam = null;
    UI.famPendiente = { titularDni: s.dni, titularNombre: s.nombre || 'Titular del DNI ' + mascaraDni(s.dni), titularCel: s.celular, famDni: dni, famNombre: persona(dni) ? persona(dni).nombre : 'La persona con DNI ' + mascaraDni(dni), famCel: cel, parentesco: par };
    UI.famPaso = 'codigo';
    renderFamiliares();
    $('#fam-cod').focus();
    anunciar('Te enviamos un código de 6 números a tu celular.');
  }

  function confirmarFamiliar() {
    var cod = $('#fam-cod').value.trim();
    if (cod !== D.codigoVinculacionDemo) {
      UI.famErrores = { cod: /^\d{6}$/.test(cod) ? 'El código no coincide. Revisa el mensaje e inténtalo otra vez.' : 'Escribe los 6 números del código.' };
      renderFamiliares(); $('#fam-cod').focus(); anunciar(UI.famErrores.cod); return;
    }
    var a = UI.famPendiente; a.fecha = ahora();
    S.autorizaciones.push(a);
    UI.famPaso = 'form'; UI.famPendiente = null; UI.famValores = {}; UI.famErrores = {};
    var txt = a.famNombre + ' quedó autorizado. Le enviamos un aviso al ' + mascaraCel(a.famCel) + '. Tus turnos siguen a tu nombre.';
    UI.msgFam = { tipo: 'exito', html: ico('verified') + '<p>' + esc(txt) + '</p>' };
    guardar(); renderFamiliares();
    $('#fam-msg').focus(); anunciar(txt);
  }

  function quitarFamiliar(dni) {
    var s = S.sesion, a = S.autorizaciones.find(function (x) { return x.titularDni === s.dni && x.famDni === dni; });
    if (!a) return;
    confirmar({ titulo: '¿Quitar el acceso a ' + a.famNombre + '?', texto: 'Ya no podrá sacar ni ver tus turnos. Tus turnos activos se mantienen.', si: 'Sí, quitar acceso', no: 'No' }).then(function (ok) {
      if (!ok) return;
      S.autorizaciones = S.autorizaciones.filter(function (x) { return x !== a; });
      var txt = a.famNombre + ' ya no puede sacar ni ver tus turnos.';
      UI.msgFam = { tipo: 'info', html: ico('info') + '<p>' + esc(txt) + '</p>' };
      guardar(); renderFamiliares(); $('#fam-msg').focus(); anunciar(txt);
    });
  }

  function consultarOtro() {
    var dni = $('#fam-cons-dni').value.trim(), err = $('#fam-cons-err');
    UI.famConsulta = dni;
    if (!dniValido(dni)) { marcarError($('#fam-cons-dni'), err, 'El DNI debe tener 8 dígitos numéricos.'); $('#fam-cons-dni').focus(); return; }
    marcarError($('#fam-cons-dni'), err, '');
    if (dni === S.sesion.dni || autorizado(dni, S.sesion.dni)) {
      var t = S.turnos.find(function (x) { return x.titular.dni === dni && activo(x); });
      UI.turnoSel = t ? t.id : null; UI.msgTurno = null; UI.famConsulta = '';
      irA('mi-turno');
      return;
    }
    var txt = 'No tienes autorización para ver estos turnos. Solo puedes ver los turnos de las personas que te autorizaron. Pídele a la persona titular que te autorice desde la sección Familiares.';
    UI.msgFam = { tipo: 'error', html: ico('lock') + '<div><span class="alerta__t">No tienes autorización para ver estos turnos</span><p>Solo puedes ver los turnos de las personas que te autorizaron. Pídele a la persona titular que te autorice desde la sección Familiares.</p></div>' };
    renderFamiliares(); $('#fam-msg').focus(); anunciar(txt);
  }

  /* ------------------------------------------------------------------ */
  /* Panel de la sede (personal de atención)                             */
  /* ------------------------------------------------------------------ */
  var P = D.personalDemo;

  function colaPanel() { return sedeRT(P.entidad, P.sede).cola; }
  function esDeMiModulo(x) { return x.tramite && P.tramitesModulo.indexOf(x.tramite) >= 0; }
  function itemActual() { return S.panel.actual ? colaPanel().find(function (x) { return x.numero === S.panel.actual; }) : null; }
  function turnoDeItem(x) { return x && x.turnoId ? turnoPorId(x.turnoId) : null; }

  function renderPanel() {
    var cont = $('#panel-cont');
    var e = entidad(P.entidad), s = sedeDe(e, P.sede);
    $('#panel-sub').textContent = S.panel.sesion ? 'Tu cola, tus llamados y la validación de comprobantes en un solo lugar.' : 'Para el personal de atención de las entidades.';
    if (!S.panel.sesion) {
      var cl = 'login' + (S.panel.bloqueoHasta > ahora()) + JSON.stringify(UI.msgPanel);
      if (cl !== UI.panelClave) { UI.panelClave = cl; reemplazar(cont, htmlPanelLogin()); }
      return;
    }
    var rt = sedeRT(P.entidad, P.sede);
    var clave = JSON.stringify([rt.cola.map(function (x) { return x.numero + x.estado + (x.noAcredita ? 'n' : '') + (x.modulo || ''); }), S.panel, UI.msgPanel, UI.msgValidacion, enLinea(), rt.atendidos, Object.keys(rt.enModulo).join()]);
    if (clave === UI.panelClave) { var h = $('#panel-hora'); if (h && enLinea()) h.textContent = hhmmss(ahora()); actualizarHoras(); return; }
    UI.panelClave = clave;
    reemplazar(cont, htmlPanel());
  }

  function htmlPanelLogin() {
    var bloqueado = S.panel.bloqueoHasta > ahora();
    var msg = UI.msgPanel ? '<div class="alerta alerta--' + UI.msgPanel.tipo + '" id="panel-msg" tabindex="-1">' + UI.msgPanel.html + '</div>' : '';
    return '<div class="panel-login"><section class="tarjeta" aria-labelledby="t-panel-login"><h2 id="t-panel-login">' + ico('lock') + 'Ingresa al panel de tu módulo</h2>' + msg +
      '<form id="form-panel" novalidate><div class="campo"><label for="p-usuario">Usuario</label><input id="p-usuario" type="text" autocomplete="username" autocapitalize="none" spellcheck="false"></div>' +
      '<div class="campo"><label for="p-clave">Contraseña</label><div style="position:relative"><input id="p-clave" type="password" autocomplete="current-password" style="padding-right:3.5rem"><button type="button" class="btn-icono" id="p-ver" data-accion="ver-clave" aria-pressed="false" style="position:absolute;right:.125rem;top:50%;transform:translateY(-50%)">' + ico('visibility') + '<span class="sr">Mostrar contraseña</span></button></div></div>' +
      '<p class="demo-dato">' + ico('science') + 'Demostración: usuario ' + P.usuario + ' · contraseña ' + P.clave + '</p>' +
      '<button type="submit" class="btn btn--primario btn--bloque" id="p-entrar">' + ico('login') + 'Ingresar</button>' +
      (bloqueado ? '<p class="campo__ayuda" style="margin-top:.75rem">Acceso bloqueado hasta las ' + hhmm(S.panel.bloqueoHasta) + '.</p>' : '') + '</form></section>' +
      '<img class="panel-login__img" src="assets/img/panel-sede.svg" alt="" width="280" height="210"></div>';
  }

  function htmlPanel() {
    var e = entidad(P.entidad), s = sedeDe(e, P.sede), rt = sedeRT(P.entidad, P.sede);
    var cola = rt.cola.filter(function (x) { return x.estado === 'espera'; }).sort(ordenCola);
    var enAtencion = Object.keys(rt.enModulo).length + (S.panel.actual && !Object.keys(rt.enModulo).some(function (m) { return rt.enModulo[m] === S.panel.actual; }) ? 1 : 0);
    var filtro = S.panel.filtro;
    var vis = cola.filter(function (x) { return filtro === 'todos' || (filtro === 'pref' && esPref(x)) || (filtro === 'modulo' && esDeMiModulo(x)); });
    var msg = UI.msgPanel ? '<div class="alerta alerta--' + UI.msgPanel.tipo + '" id="panel-msg" tabindex="-1">' + UI.msgPanel.html + '</div>' : '';
    var online = enLinea();
    var cab = '<div class="panel-cab"><div><h2>' + esc(s.nombre) + ' · ' + esc(P.moduloNombre) + '</h2><p>' + esc(e.nombre) + ' · ' + esc(s.distrito) + '</p></div>' +
      '<div class="acciones-fila"><span class="en-linea' + (online ? '' : ' en-linea--off') + '">' + (online ? 'En línea · actualizado a las <span id="panel-hora">' + hhmmss(ahora()) + '</span>' : 'Sin conexión · último dato a las ' + hhmmss(S.ultimoDato)) + '</span>' +
      (S.panel.contingencia ? '<span class="insignia insignia--sync">' + ico('sync') + 'Modo contingencia activo</span>' : '') +
      '<button type="button" class="btn btn--contorno btn--sm" data-accion="panel-salir" id="panel-salir">' + ico('logout') + 'Cerrar sesión</button></div></div>';
    var stats = '<dl class="panel-stats"><div><dt>En espera</dt><dd>' + cola.length + '</dd></div><div><dt>En atención</dt><dd>' + enAtencion + '</dd></div><div><dt>Atendidos hoy</dt><dd>' + rt.atendidos + '</dd></div></dl>';
    var filtros = '<div class="filtros" role="group" aria-label="Filtrar la cola">' + [['todos', 'Todos'], ['pref', 'Preferentes'], ['modulo', 'Mi módulo']].map(function (f) { return '<button type="button" id="filtro-' + f[0] + '" data-accion="panel-filtro" data-f="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>';
    var grupos;
    if (!cola.length) grupos = '<div class="vacio" style="grid-template-columns:1fr;text-align:center"><div><h3>Sin turnos en espera</h3><p>Atendidos hoy: ' + rt.atendidos + '</p></div></div>';
    else if (!vis.length) grupos = '<p class="sub">No hay turnos con este filtro.</p>';
    else grupos = e.tramites.map(function (tr) {
      var items = vis.filter(function (x) { return x.tramite === tr.id; });
      if (!items.length) return '';
      return '<section class="cola-grupo" aria-labelledby="g-' + tr.id + '"><h3 id="g-' + tr.id + '">' + esc(tr.nombre) + ' <span>' + plural(items.length, 'en espera', 'en espera') + '</span></h3><ul class="cola">' + items.map(function (x) {
        var c = x.condicion && condicion(x.condicion);
        return '<li class="' + (esPref(x) ? 'es-pref' : '') + (x.turnoId ? ' es-mio' : '') + '"><span class="cola__num' + (esPref(x) ? ' cola__num--pref' : '') + '">' + esc(x.numero) + '</span><span class="cola__persona">' + esc(x.titular) +
          (esPref(x) ? '<span><span class="insignia insignia--pref">' + ico('accessible') + 'Preferente</span> acredita: ' + esc(c.documento.split('.')[0]) + '</span>' : '') +
          (x.noAcredita ? '<span>No acreditó prioridad: cola regular</span>' : '') + (x.turnoId ? '<span>Turno de la demostración (Mi turno)</span>' : '') + '</span><span class="cola__hora">' + esc(x.registro) + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('');
    var lado = htmlPanelActual() + htmlPanelValidar() + htmlPanelContingencia();
    return cab + msg + stats + '<div class="panel"><section aria-labelledby="t-cola"><h2 id="t-cola" class="sr">Cola de la sede</h2>' + filtros + grupos + '</section><div class="panel__lado">' + lado + '</div></div>';
  }

  function htmlPanelActual() {
    var x = itemActual();
    var llamar = '<button type="button" class="btn btn--primario btn--lg btn--bloque" data-accion="panel-llamar" id="panel-llamar">' + ico('campaign') + 'Llamar siguiente</button>';
    if (!x) return '<section class="tarjeta atencion-actual" aria-labelledby="t-actual"><h2 id="t-actual">Atención en tu módulo</h2><p class="sub">No estás atendiendo a nadie.</p>' + llamar + '</section>';
    var e = entidad(P.entidad), tr = x.tramite ? tramiteDe(e, x.tramite) : null, c = x.condicion && condicion(x.condicion);
    var fin = S.panel.llamadoEn + D.toleranciaDemoSeg * 1000;
    var restante = Math.max(0, Math.ceil((fin - ahora()) / 1000));
    var opcionesMod = tr.modulos.filter(function (m) { return m !== P.modulo; }).map(function (m) { var on = modsActivos(P.entidad, P.sede).indexOf(m) >= 0; return '<option value="' + m + '"' + (on ? '' : ' disabled') + '>Módulo ' + m + (on ? '' : ' (cerrado)') + '</option>'; }).join('');
    return '<section class="tarjeta atencion-actual" aria-labelledby="t-actual"><h2 id="t-actual">Atención en tu módulo</h2>' +
      '<p class="atencion-actual__num' + (esPref(x) ? ' atencion-actual__num--pref' : '') + '">' + esc(x.numero) + '</p>' +
      '<p><strong>' + esc(x.titular) + '</strong>' + (x.dni ? ' · DNI ' + mascaraDni(x.dni) : '') + '<br>' + esc(tr ? tr.nombre : '') + '<br>Llamado a las ' + hhmm(S.panel.llamadoEn) + (x.porSincronizar ? ' <span class="insignia insignia--sync">' + ico('sync') + 'Por sincronizar</span>' : '') + '</p>' +
      (esPref(x) ? '<div class="alerta alerta--pref">' + ico('accessible') + '<div><span class="alerta__t">Preferente · ' + esc(c.nombre) + '</span><p>Verifica: ' + esc(c.documento.split('.')[0]) + '.' + (x.prioridadConfirmada ? ' Prioridad confirmada.' : '') + '</p></div></div>' : '') +
      '<p class="tolerancia" style="color:var(--gris-600)">' + ico('timer') + '<span>Tolerancia: <span data-cuenta="' + fin + '">' + restante + ' s</span> (10 min reales, acelerado)</span></p>' +
      '<div class="acciones-col">' +
      (esPref(x) && !x.prioridadConfirmada ? '<div class="acciones-fila"><button type="button" class="btn btn--pref" data-accion="panel-confirmar-pref" id="panel-conf-pref">' + ico('verified') + 'Confirmar prioridad</button><button type="button" class="btn btn--contorno" data-accion="panel-no-acredita" id="panel-no-acr">' + ico('block') + 'No acredita</button></div>' : '') +
      '<button type="button" class="btn btn--exito" data-accion="panel-finalizar" id="panel-fin">' + ico('task_alt') + 'Finalizar atención</button>' +
      '<button type="button" class="btn btn--contorno" data-accion="panel-ausente" id="panel-ausente">' + ico('person_off') + 'No se presentó</button>' +
      '<div class="acciones-fila"><div class="campo"><label for="panel-mod">Reasignar a</label><select id="panel-mod">' + opcionesMod + '</select></div><button type="button" class="btn btn--contorno" data-accion="panel-reasignar" id="panel-reasignar">' + ico('swap_horiz') + 'Reasignar</button></div>' +
      '</div></section>';
  }

  function htmlPanelValidar() {
    var r = UI.msgValidacion ? '<div class="panel-resultado"><div class="alerta alerta--' + UI.msgValidacion.tipo + '" id="panel-val-res" tabindex="-1">' + UI.msgValidacion.html + '</div></div>' : '';
    return '<section class="tarjeta" aria-labelledby="t-validar"><h2 id="t-validar">' + ico('qr_code_2') + 'Validar comprobante</h2><form id="form-validar" novalidate><div class="acciones-fila"><div class="campo"><label for="panel-codigo">Código del comprobante</label><p class="campo__ayuda" id="panel-codigo-ayuda">Ejemplo: FP-A063-2HX8.</p><input id="panel-codigo" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="panel-codigo-ayuda"></div><button type="submit" class="btn btn--contorno" id="panel-validar">' + ico('fact_check') + 'Validar</button></div></form>' + r + '</section>';
  }

  function htmlPanelContingencia() {
    var online = enLinea();
    var cont = S.panel.contingencia;
    var cuerpo;
    if (cont) cuerpo = '<p><strong>Modo contingencia activo.</strong> ' + esc(S.panel.copia) + '</p><p class="campo__ayuda">Las llamadas se guardan como «por sincronizar» y se envían cuando vuelva la conexión.</p>';
    else cuerpo = '<p class="campo__ayuda" id="cont-ayuda">' + (online ? 'Disponible solo si se pierde la conexión.' : 'Sin conexión: puedes seguir atendiendo con la copia local de la cola.') + '</p><button type="button" class="btn btn--contorno btn--bloque" data-accion="panel-contingencia" id="panel-cont-btn" aria-describedby="cont-ayuda"' + (online ? ' disabled' : '') + '>' + ico('wifi_off') + 'Activar modo contingencia</button>';
    return '<section class="tarjeta" aria-labelledby="t-cont"><h2 id="t-cont">' + ico('shield') + 'Contingencia</h2>' + cuerpo + '</section>';
  }

  function msgPanel(tipo, html, txt, foco) {
    UI.msgPanel = { tipo: tipo, html: html };
    UI.panelClave = null; renderPanel();
    if (txt) anunciar(txt);
    if (foco) { var m = $('#panel-msg'); if (m) m.focus(); }
  }

  function loginPanel() {
    var u = $('#p-usuario').value.trim(), c = $('#p-clave').value;
    if (S.panel.bloqueoHasta > ahora()) {
      var t0 = 'Acceso bloqueado temporalmente. Por seguridad, el acceso se bloqueó por 15 minutos (hasta las ' + hhmm(S.panel.bloqueoHasta) + ').';
      return msgPanel('error', ico('lock') + '<div><span class="alerta__t">Acceso bloqueado temporalmente</span><p>Por seguridad, el acceso se bloqueó por 15 minutos (hasta las ' + hhmm(S.panel.bloqueoHasta) + ').</p></div>', t0, true);
    }
    if (!u || !c) return msgPanel('error', ico('error') + '<p>Escribe tu usuario y tu contraseña.</p>', 'Escribe tu usuario y tu contraseña.', true);
    if (u === P.usuario && c === P.clave) {
      S.panel.sesion = true; S.panel.intentos = 0; UI.msgPanel = null; UI.msgValidacion = null;
      guardar(); UI.panelClave = null; renderPanel();
      var h = $('.panel-cab h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      anunciar('Ingresaste al panel de ' + sedeDe(entidad(P.entidad), P.sede).nombre + ', ' + P.moduloNombre + '.');
      return;
    }
    S.panel.intentos++;
    if (S.panel.intentos >= 3) {
      S.panel.bloqueoHasta = ahora() + 15 * 60000; S.panel.intentos = 0; guardar();
      return loginPanel();
    }
    guardar();
    msgPanel('error', ico('error') + '<div><span class="alerta__t">Usuario o contraseña incorrectos</span><p>Revisa tus datos e inténtalo otra vez.</p></div>', 'Usuario o contraseña incorrectos. Revisa tus datos e inténtalo otra vez.', true);
  }

  function panelLlamar(prefijo) {
    var rt = sedeRT(P.entidad, P.sede);
    if (itemActual()) {
      return msgPanel('aviso', ico('info') + '<p>Primero finaliza la atención del turno ' + esc(S.panel.actual) + ' o márcalo como no presentado.</p>', 'Primero finaliza la atención del turno actual.', true);
    }
    var cand = rt.cola.filter(function (x) { return x.estado === 'espera' && esDeMiModulo(x) && (!x.modulo || x.modulo === P.modulo); }).sort(ordenCola);
    if (!cand.length) {
      var t1 = (prefijo || '') + 'La cola está vacía: no hay turnos en espera para tu módulo.';
      return msgPanel('info', ico('info') + '<p>' + esc(t1) + '</p>', t1, true);
    }
    var x = cand[0];
    x.estado = 'llamado'; x.modulo = P.modulo;
    S.panel.actual = x.numero; S.panel.llamadoEn = ahora();
    var tu = turnoDeItem(x);
    if (tu) llamarTurnoUsuario(tu, P.modulo, true);
    var pref = esPref(x) ? ' (preferente)' : '';
    if (S.panel.contingencia) {
      x.porSincronizar = true; S.panel.porSincronizar++;
      var tc = (prefijo || '') + (prefijo ? 'Se llamó al turno ' : 'Llamaste al turno ') + x.numero + pref + ' en modo contingencia (por sincronizar). El aviso se enviará cuando vuelva la conexión.';
      guardar();
      return msgPanel('aviso', ico('sync') + '<p>' + esc(tc) + '</p>', tc, true);
    }
    var t2 = prefijo ? prefijo + 'Se llamó al turno ' + x.numero + pref + ' y se le notificó que se acerque al Módulo ' + P.modulo + '.' : 'Llamaste al turno ' + x.numero + pref + '. Se le notificó que se acerque al Módulo ' + P.modulo + '.';
    guardar();
    msgPanel('exito', ico('campaign') + '<p>' + esc(t2) + '</p>', t2, true);
    notificar({ origen: 'FilaPe · aviso enviado', titulo: 'Se notificó a ' + x.titular + ' (' + x.numero + ')', texto: '«Turno ' + x.numero + ': acércate al Módulo ' + P.modulo + '.»' });
  }

  function panelFinalizar() {
    var x = itemActual(); if (!x) return;
    var rt = sedeRT(P.entidad, P.sede);
    x.estado = 'atendido'; rt.atendidos++;
    var tu = turnoDeItem(x);
    if (tu) { tu.estado = 'atendido'; tu.atendidoEn = ahora(); historial(tu, 'Trámite atendido.'); actualizarDato(tu, true); }
    S.panel.actual = null; guardar();
    var t = 'Terminaste la atención del turno ' + x.numero + '.';
    msgPanel('exito', ico('task_alt') + '<p>' + t + '</p>', t, true);
  }

  function panelAusente() {
    var x = itemActual(); if (!x) return;
    var resta = Math.ceil((S.panel.llamadoEn + D.toleranciaDemoSeg * 1000 - ahora()) / 1000);
    if (resta > 0) {
      var t = 'Aún no vence la tolerancia de 10 minutos. Podrás marcar la ausencia en ' + resta + ' s (tiempo acelerado de la demostración: 1 minuto real equivale a ' + (60 / ACELERACION) + ' s).';
      return msgPanel('aviso', ico('timer') + '<p>' + esc(t) + '</p>', t, true);
    }
    x.estado = 'ausente';
    var tu = turnoDeItem(x);
    if (tu) { tu.estado = 'ausente'; historial(tu, 'El personal marcó tu turno como no presentado.'); actualizarDato(tu, true); }
    var num = x.numero;
    S.panel.actual = null; guardar();
    if (!S.panel.contingencia) notificar({ origen: 'FilaPe · aviso enviado', titulo: 'Se notificó a ' + x.titular + ' (' + num + ')', texto: '«Tu turno ' + num + ' se marcó como no presentado.»' });
    panelLlamar('El turno ' + num + ' quedó registrado como no presentado y se le avisó. ');
  }

  function panelConfirmarPref() {
    var x = itemActual(); if (!x) return;
    x.prioridadConfirmada = true; guardar();
    var t = 'Prioridad confirmada para el turno ' + x.numero + '. Se mantiene en la cola preferente.';
    msgPanel('exito', ico('verified') + '<p>' + t + '</p>', t, true);
  }

  function panelNoAcredita() {
    var x = itemActual(); if (!x) return;
    x.noAcredita = true; x.estado = 'espera'; x.modulo = null;
    S.panel.actual = null;
    var tu = turnoDeItem(x);
    if (tu) { tu.noAcredita = true; tu.estado = 'espera'; tu.modulo = null; tu.llamadoPorPanel = false; historial(tu, 'Tu prioridad no se acreditó: pasaste a la cola regular.'); actualizarDato(tu, true); }
    var reg = sedeRT(P.entidad, P.sede).cola.filter(function (y) { return y.estado === 'espera' && esDeMiModulo(y) && !esPref(y); }).sort(ordenCola);
    var pos = reg.indexOf(x) + 1;
    guardar();
    var t = 'El turno ' + x.numero + ' pasó a la cola regular en la posición ' + pos + ', según su hora de registro (' + x.registro + ').';
    msgPanel('info', ico('swap_horiz') + '<p>' + t + '</p>', t, true);
  }

  function panelReasignar() {
    var x = itemActual(); if (!x) return;
    var m = Number($('#panel-mod').value);
    if (!m) return;
    x.modulo = m; x.estado = 'atencion';
    var rt = sedeRT(P.entidad, P.sede);
    rt.enModulo[m] = x.numero;
    var tu = turnoDeItem(x);
    if (tu) { tu.modulo = m; tu.llamadoPorPanel = true; historial(tu, 'Tu turno pasó al Módulo ' + m + '.'); if (tu.avisos) notificar({ origen: 'FilaPe · ' + entidad(tu.entidad).nombre, titulo: 'Cambio de módulo', texto: 'Turno ' + tu.numero + ': ve al Módulo ' + m + ', ' + sedeDe(entidad(tu.entidad), tu.sede).ubicaciones[m] + '.' }); actualizarDato(tu, true); }
    S.panel.actual = null; guardar();
    var t = 'El turno ' + x.numero + ' se reasignó al Módulo ' + m + ' y se notificó al ciudadano.';
    msgPanel('exito', ico('swap_horiz') + '<p>' + t + '</p>', t, true);
  }

  function panelValidar() {
    var cod = $('#panel-codigo').value.trim().toUpperCase();
    var res;
    if (!cod) res = { tipo: 'error', html: ico('error') + '<p>Escribe el código del comprobante.</p>', txt: 'Escribe el código del comprobante.' };
    else {
      var x = colaPanel().find(function (y) { return y.codigo === cod; });
      var otro = !x && S.turnos.find(function (t) { return t.codigo === cod; });
      var nombresEstado = { espera: 'En espera', llamado: 'Llamado', atencion: 'En atención', atendido: 'Atendido', ausente: 'No presentado', cancelado: 'Cancelado' };
      if (x && ['espera', 'llamado', 'atencion'].indexOf(x.estado) >= 0) {
        var tr = tramiteDe(entidad(P.entidad), x.tramite);
        res = { tipo: 'exito', html: ico('verified') + '<div><span class="alerta__t">Comprobante válido y vigente</span><p>Turno ' + esc(x.numero) + ' · Titular: ' + esc(x.titular) + ' · DNI ' + mascaraDni(x.dni) + '</p><p>Trámite: ' + esc(tr.nombre) + '</p><p>Estado: ' + nombresEstado[x.estado] + (esPref(x) ? ' · Preferente' : '') + '</p></div>', txt: 'Comprobante válido y vigente. Turno ' + x.numero + ', titular ' + x.titular + '.' };
      } else if (x) {
        res = { tipo: 'aviso', html: ico('warning') + '<div><span class="alerta__t">El comprobante ya no está vigente</span><p>El turno ' + esc(x.numero) + ' figura como «' + nombresEstado[x.estado] + '».</p></div>', txt: 'El comprobante ya no está vigente.' };
      } else if (otro) {
        var eo = entidad(otro.entidad);
        res = { tipo: 'aviso', html: ico('warning') + '<div><span class="alerta__t">El comprobante es de otra sede</span><p>Corresponde a ' + esc(eo.nombre) + ', ' + esc(sedeDe(eo, otro.sede).nombre) + '.</p></div>', txt: 'El comprobante es de otra sede.' };
      } else {
        res = { tipo: 'error', html: ico('error') + '<div><span class="alerta__t">El comprobante no es válido</span><p>El código ' + esc(cod) + ' no corresponde a ningún turno vigente. Pide al ciudadano que revise su comprobante.</p></div>', txt: 'El comprobante no es válido. El código ' + cod + ' no corresponde a ningún turno vigente.' };
      }
    }
    UI.msgValidacion = res; UI.panelClave = null; renderPanel();
    var inp = $('#panel-codigo'); if (inp) inp.value = cod;
    var r = $('#panel-val-res'); if (r) r.focus();
    anunciar(res.txt);
  }

  function activarContingencia() {
    if (enLinea()) return;
    var n = colaPanel().filter(function (x) { return x.estado === 'espera' && esDeMiModulo(x); }).length;
    S.panel.contingencia = true; S.panel.porSincronizar = 0;
    S.panel.copia = 'Copia local de la cola: ' + plural(n, 'turno', 'turnos') + ' · guardada a las ' + hhmmss(ahora()) + '.';
    guardar();
    msgPanel('aviso', ico('shield') + '<div><span class="alerta__t">Modo contingencia activo</span><p>' + esc(S.panel.copia) + '</p></div>', 'Modo contingencia activo. ' + S.panel.copia, true);
  }

  function terminarContingencia() {
    var n = S.panel.porSincronizar;
    S.panel.contingencia = false; S.panel.copia = null; S.panel.porSincronizar = 0;
    colaPanel().forEach(function (x) { x.porSincronizar = false; });
    UI.msgPanel = { tipo: 'exito', html: ico('sync') + '<p>Conexión recuperada. ' + (n === 1 ? 'Se sincronizó 1 llamada.' : n ? 'Se sincronizaron ' + n + ' llamadas.' : 'No había llamadas por sincronizar.') + '</p>' };
    UI.panelClave = null;
  }

  /* ------------------------------------------------------------------ */
  /* Diálogos                                                            */
  /* ------------------------------------------------------------------ */
  var abridor = {};
  function abrirDialogo(id) {
    var d = document.getElementById(id);
    abridor[id] = document.activeElement;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
  }
  function cerrarDialogo(d) { if (d.open) { if (typeof d.close === 'function') d.close(); else d.removeAttribute('open'); } }

  function confirmar(o) {
    return new Promise(function (resolver) {
      var d = $('#dlg-confirmar');
      $('#dlg-conf-t').textContent = o.titulo; $('#dlg-conf-txt').textContent = o.texto;
      var si = $('#dlg-conf-si'), no = $('#dlg-conf-no');
      si.textContent = o.si || 'Sí'; no.textContent = o.no || 'No';
      var hecho = false;
      function fin(v) { if (hecho) return; hecho = true; si.removeEventListener('click', onSi); no.removeEventListener('click', onNo); d.removeEventListener('close', onClose); cerrarDialogo(d); resolver(v); }
      function onSi() { fin(true); } function onNo() { fin(false); } function onClose() { fin(false); }
      si.addEventListener('click', onSi); no.addEventListener('click', onNo); d.addEventListener('close', onClose);
      abrirDialogo('dlg-confirmar');
      no.focus();
    });
  }

  function renderCondiciones() {
    var html = D.condiciones.map(function (c) {
      return '<li class="condicion"><span class="condicion__ico" aria-hidden="true">' + ico(c.icono) + '</span><div><h3>' + esc(c.nombre) + '</h3><p>' + esc(c.detalle) + '</p><p class="condicion__doc">' + ico('description') + '<span><strong>Documento:</strong> ' + esc(c.documento) + '</span></p>' + (c.legal ? '' : '<p>Según la política de cada entidad.</p>') + '</div></li>';
    }).join('');
    $('#lista-condiciones').innerHTML = html;
    $('#dlg-pref-lista').innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* Estado de red                                                       */
  /* ------------------------------------------------------------------ */
  function renderRed() {
    var bar = $('#estado-red');
    if (!enLinea()) {
      bar.innerHTML = '<div class="contenedor">' + ico('wifi_off') + '<span>Sin conexión: la información puede estar desactualizada. Último dato recibido a las ' + hhmmss(S.ultimoDato) + '. Se actualizará cuando vuelva la conexión.</span></div>';
      bar.hidden = false;
    } else bar.hidden = true;
    $('#demo-offline').setAttribute('aria-pressed', String(!!S.demo.offline));
    $('#demo-falla').setAttribute('aria-pressed', String(!!S.demo.falla));
    $('#demo-pausa').setAttribute('aria-pressed', String(!!S.demo.pausa));
    var k = sedeObjetivo(), rt = sedeRT(k[0], k[1]);
    $('#demo-modulo').setAttribute('aria-pressed', String(rt.cerrados.length > 0));
    $('#demo-modulo').textContent = rt.cerrados.length ? 'Reabrir módulo ' + rt.cerrados[0] : 'Cerrar módulo ' + moduloACerrar(k);
    $('#demo-retraso').setAttribute('aria-pressed', String(rt.retraso > 0));
  }

  function renderVivo() {
    renderRed(); renderHero();
    if (UI.ruta === 'mi-turno') renderMiTurno();
    if (UI.ruta === 'entidades') renderPanel();
  }

  function renderTodo() {
    UI.miTurnoClave = null; UI.panelClave = null;
    renderSesion(); renderVivo();
    if (UI.ruta === 'familiares') renderFamiliares();
    if (UI.ruta === 'generar') renderAsistente();
  }

  /* ------------------------------------------------------------------ */
  /* Panel de demostración                                               */
  /* ------------------------------------------------------------------ */
  function sedeObjetivo() {
    var t = UI.turnoSel && turnoPorId(UI.turnoSel);
    if (!t || !activo(t)) t = S.turnos.filter(activo).sort(function (a, b) { return b.creado - a.creado; })[0];
    return t ? [t.entidad, t.sede, t.tramite] : [P.entidad, P.sede, P.tramitesModulo[0]];
  }
  function moduloACerrar(k) { var mods = modsTramite(k[0], k[1], k[2]).slice().sort(); return mods.length ? mods[0] : 1; }

  function accionDemo(a) {
    var k = sedeObjetivo(), rt = sedeRT(k[0], k[1]);
    var txt = '';
    if (a === 'como-teresa' || a === 'como-andres') {
      var p = persona(a === 'como-teresa' ? '08451236' : '45879632');
      iniciarSesion({ dni: p.dni, nombre: p.nombre, celular: p.celular, correo: p.correo });
      reiniciarAsistente(false);
      txt = 'Entraste como ' + p.nombre + '.';
    } else if (a === 'pausa') { S.demo.pausa = !S.demo.pausa; txt = S.demo.pausa ? 'Avance automático en pausa.' : 'La cola vuelve a avanzar sola.'; }
    else if (a === 'avanzar') { tick(true); txt = 'La cola avanzó.'; }
    else if (a === 'modulo') {
      if (rt.cerrados.length) { var m0 = rt.cerrados[0]; rt.cerrados = []; rt.motivo = 'el módulo ' + m0 + ' volvió a atender'; txt = 'Módulo ' + m0 + ' abierto otra vez.'; }
      else { var m = moduloACerrar(k); rt.cerrados = [m]; rt.motivo = 'el módulo ' + m + ' cerró temporalmente'; if (rt.enModulo[m]) { var ocu = rt.enModulo[m]; var tu = S.turnos.find(function (t) { return t.numero === ocu && t.entidad === k[0] && t.sede === k[1]; }); if (!tu || !activo(tu)) delete rt.enModulo[m]; } txt = 'Módulo ' + m + ' cerrado.'; }
    } else if (a === 'retraso') { rt.retraso = rt.retraso ? 0 : 5; rt.motivo = rt.retraso ? 'la atención se retrasó 5 minutos' : 'la atención volvió a su ritmo'; txt = rt.retraso ? 'Retraso de 5 minutos aplicado.' : 'Retraso quitado.'; }
    else if (a === 'vaciar') {
      var c = sedeRT(P.entidad, P.sede);
      c.cola.forEach(function (x) { if (x.estado === 'espera' && !x.turnoId) x.estado = 'retirado'; });
      txt = 'Se vació la cola de la sede del panel.';
    } else if (a === 'offline') { S.demo.offline = !S.demo.offline; txt = S.demo.offline ? 'Simulando sin conexión.' : 'Conexión recuperada.'; }
    else if (a === 'falla') { S.demo.falla = !S.demo.falla; txt = S.demo.falla ? 'Simulando falla del servicio de la cola.' : 'El servicio de la cola responde otra vez.'; }
    else if (a === 'reiniciar') {
      confirmar({ titulo: '¿Reiniciar la demostración?', texto: 'Se borran los turnos, las autorizaciones y el estado de las colas guardados en este navegador. El tamaño de texto se conserva.', si: 'Sí, reiniciar', no: 'No' }).then(function (ok) {
        if (!ok) return;
        try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ }
        S = estadoInicial();
        UI.turnoSel = null; UI.consultaCodigo = null; UI.msgTurno = null; UI.msgPanel = null; UI.msgValidacion = null; UI.msgFam = null; UI.famPaso = 'form'; UI.famPendiente = null; UI.famErrores = {}; UI.famValores = {}; UI.resaltar = {};
        reiniciarAsistente(false);
        guardar(); renderTodo();
        anunciar('Demostración reiniciada.');
      });
      return;
    }
    guardar();
    refrescar();
    if (UI.ruta === 'generar') renderAsistente();
    if (txt) anunciar(txt);
  }

  /* ------------------------------------------------------------------ */
  /* Eventos                                                             */
  /* ------------------------------------------------------------------ */
  function enlazar() {
    window.addEventListener('hashchange', mostrarRuta);
    window.addEventListener('online', function () { refrescar(); });
    window.addEventListener('offline', function () { renderVivo(); });

    $('.saltar').addEventListener('click', function (ev) { ev.preventDefault(); var h = $('.vista:not([hidden]) h1'); if (h) h.focus(); else $('#contenido').focus(); });

    $$('.tamano button').forEach(function (b) { b.addEventListener('click', function () { aplicarTexto(b.getAttribute('data-texto'), true); }); });

    $('#btn-menu').addEventListener('click', function () {
      var m = $('#menu-movil'), b = $('#btn-menu'), abrir = m.hidden;
      m.hidden = !abrir; b.setAttribute('aria-expanded', String(abrir));
      b.querySelector('.sr').textContent = abrir ? 'Cerrar menú' : 'Abrir menú';
      b.querySelector('use').setAttribute('href', abrir ? '#i-close' : '#i-menu');
      if (abrir) { var a = $('#menu-movil a'); if (a) a.focus(); }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (!$('#menu-movil').hidden) { cerrarMenu(); $('#btn-menu').focus(); }
        if (!$('#demo-panel').hidden) { cerrarDemo(); }
      }
    });

    $('#btn-qr').addEventListener('click', function () {
      var url = location.href.split('#')[0];
      ponerQr($('#qr-url'), url);
      $('#qr-url-texto').textContent = url;
      abrirDialogo('dlg-qr');
    });
    $('#btn-copiar-url').addEventListener('click', function () {
      var url = location.href.split('#')[0];
      var ok = function () { anunciar('Enlace copiado.'); $('#btn-copiar-url').lastChild.textContent = 'Enlace copiado'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { anunciar('No se pudo copiar el enlace.'); });
    });

    $$('dialog').forEach(function (d) {
      d.addEventListener('close', function () { var a = abridor[d.id]; if (a && document.contains(a)) a.focus(); });
      d.addEventListener('click', function (ev) { if (ev.target === d && d.id !== 'dlg-confirmar') cerrarDialogo(d); });
    });

    // Asistente
    $('#form-turno').addEventListener('submit', enviarAsistente);
    $('#btn-atras').addEventListener('click', function () {
      errorGeneral('');
      if (W.paso === 4) W.reglas = $('#f-reglas').checked;
      if (W.paso === 3 && $('#f-consent')) W.consentimiento = $('#f-consent').checked;
      if (W.paso === 1) return;
      W.paso--; renderAsistente();
      var leg = $('#form-turno .paso[data-paso="' + W.paso + '"] .paso__t'); leg.setAttribute('tabindex', '-1'); leg.focus();
      anunciar('Paso ' + W.paso + ' de 4.');
    });
    $('#btn-ejemplo').addEventListener('click', function () {
      var p = D.personasDemo[0];
      $('#f-dni').value = p.dni; $('#f-cel').value = p.celular; $('#f-correo').value = p.correo;
      anunciar('Datos de ejemplo completados.');
    });
    $('#form-turno').addEventListener('change', function (ev) {
      var el = ev.target;
      if (el.name === 'para') {
        W.paraDni = el.value || null;
        if (W.paraDni) { var a = S.autorizaciones.find(function (x) { return x.titularDni === W.paraDni; }); W.dni = a.titularDni; W.cel = a.titularCel || ''; W.correo = ''; }
        else { W.dni = S.sesion.dni; W.cel = S.sesion.celular || ''; W.correo = S.sesion.correo || ''; }
        renderPaso1();
      }
      if (el.name === 'entidad') { W.entidad = el.value; W.tramite = null; W.sede = null; W.condicion = null; renderPaso2(); var fe = $('#f-entidad-err'); fe.hidden = true; }
      if (el.id === 'f-tramite') { W.tramite = el.value || null; W.sede = null; W.condicion = null; renderPaso2(); marcarError(el, $('#f-tramite-err'), ''); }
      if (el.name === 'sede') { W.sede = el.value; $('#f-sede-err').hidden = true; }
      if (el.name === 'cond') { W.condicion = el.value || null; W.consentimiento = false; renderPaso3(); var r = $('#op-pref input[name="cond"][value="' + (W.condicion || '') + '"]'); if (r) r.focus(); }
      if (el.id === 'f-consent') W.consentimiento = el.checked;
      if (el.id === 'f-reglas') { W.reglas = el.checked; if (el.checked) marcarError(el, $('#f-reglas-err'), ''); }
    });

    // Delegación general de clics
    document.addEventListener('click', function (ev) {
      var cerrar = ev.target.closest('[data-cerrar]');
      if (cerrar) { cerrarDialogo(cerrar.closest('dialog')); return; }
      var dlg = ev.target.closest('[data-dialogo]');
      if (dlg) { abrirDialogo(dlg.getAttribute('data-dialogo')); return; }
      var pref = ev.target.closest('[data-preferente]');
      if (pref) { reiniciarAsistente(true); W.sugerirPref = true; }
      var demo = ev.target.closest('[data-demo]');
      if (demo) { accionDemo(demo.getAttribute('data-demo')); return; }
      var b = ev.target.closest('[data-accion]');
      if (!b) return;
      var acc = b.getAttribute('data-accion'), id = b.getAttribute('data-id');
      var t = id && turnoPorId(id);
      switch (acc) {
        case 'sesion': abrirDialogo('dlg-sesion'); setTimeout(function () { $('#s-dni').focus(); }, 30); break;
        case 'salir': cerrarSesion(); break;
        case 'ver-entidad': abrirEntidad(id); break;
        case 'generar-en': cerrarDialogo($('#dlg-entidad')); reiniciarAsistente(true); W.entidad = id; break;
        case 'ver-turno': UI.turnoSel = id; UI.msgTurno = null; break;
        case 'sel-turno': UI.turnoSel = id; UI.msgTurno = null; UI.miTurnoClave = null; renderMiTurno(); break;
        case 'comprobante': if (t) abrirComprobante(t); break;
        case 'descargar': if (t) descargarComprobante(t); break;
        case 'llegue': if (t) accionLlegue(t); break;
        case 'mas-tiempo': if (t) accionMasTiempo(t); break;
        case 'cancelar': if (t) accionCancelar(t); break;
        case 'cambio-ok': if (t) { t.cambio = null; guardar(); renderMiTurno(); var nn = $('#mt-num'); if (nn) { nn.setAttribute('tabindex', '-1'); nn.focus(); } } break;
        case 'ver-pref': if (t) { t.verPref = !t.verPref; guardar(); renderMiTurno(); } break;
        case 'avisos': if (t) { t.avisos = !t.avisos; historial(t, t.avisos ? 'Activaste los avisos.' : 'Desactivaste los avisos.'); guardar(); renderMiTurno(); anunciar(t.avisos ? 'Avisos activados.' : 'Avisos desactivados.'); } break;
        case 'fam-ejemplo': $('#fam-dni').value = D.familiarEjemplo.dni; $('#fam-cel').value = D.familiarEjemplo.celular; $('#fam-par').value = D.familiarEjemplo.parentesco; anunciar('Datos de ejemplo completados.'); break;
        case 'fam-volver': UI.famPaso = 'form'; UI.famErrores = {}; renderFamiliares(); $('#fam-dni').focus(); break;
        case 'fam-quitar': quitarFamiliar(b.getAttribute('data-dni')); break;
        case 'fam-generar': reiniciarAsistente(false); W.paraDni = b.getAttribute('data-dni'); var au = S.autorizaciones.find(function (x) { return x.titularDni === W.paraDni && x.famDni === S.sesion.dni; }); W.dni = au.titularDni; W.cel = au.titularCel || ''; irA('generar'); break;
        case 'fam-ver': var tt = S.turnos.find(function (x) { return x.titular.dni === b.getAttribute('data-dni') && activo(x); }); UI.turnoSel = tt ? tt.id : null; UI.msgTurno = null; irA('mi-turno'); break;
        case 'ver-clave': var inp = $('#p-clave'), ver = inp.type === 'password'; inp.type = ver ? 'text' : 'password'; b.setAttribute('aria-pressed', String(ver)); b.querySelector('.sr').textContent = ver ? 'Ocultar contraseña' : 'Mostrar contraseña'; b.querySelector('use').setAttribute('href', ver ? '#i-visibility_off' : '#i-visibility'); break;
        case 'panel-salir': S.panel.sesion = false; S.panel.actual = null; UI.msgPanel = null; UI.msgValidacion = null; guardar(); renderPanel(); anunciar('Cerraste la sesión del panel.'); break;
        case 'panel-filtro': S.panel.filtro = b.getAttribute('data-f'); guardar(); renderPanel(); break;
        case 'panel-llamar': panelLlamar(); break;
        case 'panel-finalizar': panelFinalizar(); break;
        case 'panel-ausente': panelAusente(); break;
        case 'panel-confirmar-pref': panelConfirmarPref(); break;
        case 'panel-no-acredita': panelNoAcredita(); break;
        case 'panel-reasignar': panelReasignar(); break;
        case 'panel-contingencia': activarContingencia(); break;
      }
    });

    document.addEventListener('change', function (ev) {
      if (ev.target.id === 'mt-umbral') {
        var t = turnoPorId(ev.target.getAttribute('data-id'));
        t.umbral = Number(ev.target.value);
        if (datosDisponibles()) actualizarDato(t);
        guardar(); renderMiTurno();
        anunciar('Te avisaremos cuando falten ' + plural(t.umbral, 'turno', 'turnos') + '.');
      }
    });

    document.addEventListener('submit', function (ev) {
      var f = ev.target;
      if (f.id === 'form-turno') return;
      ev.preventDefault();
      if (f.id === 'form-sesion') {
        var dni = $('#s-dni').value.trim(), cel = $('#s-cel').value.trim();
        var eD = dniValido(dni) ? '' : MSG.dni, eC = celValido(cel) ? '' : MSG.cel;
        var pd = persona(dni);
        if (!eD && !eC && pd && pd.celular !== cel) eC = 'El celular no coincide con el registrado para este DNI.';
        marcarError($('#s-dni'), $('#s-dni-err'), eD); marcarError($('#s-cel'), $('#s-cel-err'), eC);
        if (eD) return $('#s-dni').focus();
        if (eC) return $('#s-cel').focus();
        cerrarDialogo($('#dlg-sesion'));
        reiniciarAsistente(false);
        iniciarSesion({ dni: dni, celular: cel });
        anunciar('Iniciaste sesión' + (S.sesion.nombre ? ' como ' + S.sesion.nombre : '') + '.');
      }
      if (f.id === 'form-codigo') {
        var cod = $('#f-codigo').value.trim().toUpperCase();
        var t = S.turnos.find(function (x) { return x.codigo === cod; });
        if (!t) { marcarError($('#f-codigo'), $('#f-codigo-err'), 'No encontramos un turno con ese código. Revisa que esté escrito como en tu comprobante.'); $('#f-codigo').focus(); return; }
        UI.consultaCodigo = t.id; UI.turnoSel = t.id; UI.msgTurno = null; UI.miTurnoClave = null; renderMiTurno();
        var n = $('#mt-num'); if (n) { n.setAttribute('tabindex', '-1'); n.focus(); }
      }
      if (f.id === 'form-fam') enviarFamiliar();
      if (f.id === 'form-fam-codigo') confirmarFamiliar();
      if (f.id === 'form-fam-consulta') consultarOtro();
      if (f.id === 'form-panel') loginPanel();
      if (f.id === 'form-validar') panelValidar();
    });

    // Panel de demostración
    $('#demo-btn').addEventListener('click', function () {
      var p = $('#demo-panel'), abrir = p.hidden;
      p.hidden = !abrir; $('#demo-btn').setAttribute('aria-expanded', String(abrir));
      if (abrir) $('#demo-panel button[data-demo]').focus();
    });
    $('#demo-cerrar').addEventListener('click', cerrarDemo);
  }

  function cerrarDemo() { $('#demo-panel').hidden = true; $('#demo-btn').setAttribute('aria-expanded', 'false'); $('#demo-btn').focus(); }

  /* ------------------------------------------------------------------ */
  /* Inicio                                                              */
  /* ------------------------------------------------------------------ */
  function iniciar() {
    var tx = document.documentElement.getAttribute('data-texto') || '100';
    aplicarTexto(tx, false);
    renderEntidades();
    renderCondiciones();
    renderSesion();
    enlazar();
    S.turnos.forEach(function (t) { if (activo(t) && datosDisponibles()) actualizarDato(t, true); });
    mostrarRuta();
    renderVivo();
    setInterval(function () { tick(false); }, D.intervaloColaSeg * 1000);
    setInterval(refrescar, D.intervaloHoraSeg * 1000);
    setInterval(actualizarHoras, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
