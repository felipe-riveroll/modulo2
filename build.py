#!/usr/bin/env python3
"""Genera index.html a partir de ../Modulo2_v3.pptx (solo biblioteca estándar)."""
import html, json, posixpath, re, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
z = zipfile.ZipFile(HERE.parent / 'Modulo2_v3.pptx')

def paras(root):
    return [t for p in root.iter(A + 'p') if (t := ''.join(x.text or '' for x in p.iter(A + 't')).strip())]

def notes(i):
    rels = ET.fromstring(z.read(f'ppt/slides/_rels/slide{i}.xml.rels'))
    for r in rels:
        if r.get('Type').endswith('/notesSlide'):
            root = ET.fromstring(z.read(posixpath.normpath('ppt/slides/' + r.get('Target'))))
            return [t for sp in root.iter(P + 'sp')
                    if any(ph.get('type') == 'body' for ph in sp.iter(P + 'ph')) for t in paras(sp)]
    return []

S = {i: paras(ET.fromstring(z.read(f'ppt/slides/slide{i}.xml'))) for i in range(1, 43)}
e = html.escape
j = lambda o: e(json.dumps(o, ensure_ascii=False))
num = lambda t: re.match(r'(\d)\s+(.*)', t).groups()

def foot(t): return f'<p class="pie">{e(t)}</p>'
def h2(t): return f'<h2>{e(t)}</h2>'
def note(t, cls='clave'): return f'<p class="{cls}">{e(t)}</p>'

def cards(items, extra='', attrs=''):
    return f'<div class="cards {extra}"{attrs}>' + ''.join(
        f'<div class="card k{k % 4} fragment">' + (f'<i>{n}</i>' if n else '') + f'<h3>{e(a)}</h3><p>{e(b)}</p></div>'
        for k, (n, a, b) in enumerate(items)) + '</div>'

def pairs(xs): return [('', a, b) for a, b in zip(xs[::2], xs[1::2])]

def table(rows, cls='', attrs=''):
    return f'<table class="{cls}"{attrs}>' + ''.join(
        '<tr>' + ''.join(f'<{t}>{e(c)}</{t}>' for c in r) + '</tr>'
        for k, r in enumerate(rows) for t in ['th' if k == 0 else 'td']) + '</table>'

def scene(name, data, label, h=760):
    d = f' data-datos="{j(data)}"' if data is not None else ''
    return f'<div class="escena3d" data-escena="{name}"{d} data-prevent-swipe role="group" aria-label="{e(label)}" style="height:{h}px"></div>'

def body(i):
    t = S[i]
    if i in (1, 5, 12, 23, 31, 37):
        return f'<img src="assets/image1.png" alt=""><h1>{e(t[0])}</h1><p>{e(t[1])}</p>'
    if i in (2, 13, 19, 25, 27, 33, 36, 38, 41):
        rest = t[1:-1]
        extra = note(rest[6]) if len(rest) > 6 else ''
        if i == 2:  # el séptimo texto es la fuente, no la idea clave
            return h2(t[0]) + cards(pairs(rest[:6])) + foot(rest[6] + ' · ' + t[-1])
        if i == 33:
            return h2(t[0]) + cards(pairs(rest[:6]), 'bajas') + '<div class="anon-box" data-anon></div>' + foot(t[-1])
        if i == 36:
            return h2(t[0]) + cards(pairs(rest[:6]), 'bajas') + '<div class="veredicto-box" data-veredicto></div>' + foot(t[-1])
        if i == 38:
            return h2(t[0]) + cards(pairs(rest[:6]), '', ' data-entregables') + '<p class="taller-progreso" aria-live="polite"></p>' + foot(t[-1])
        return h2(t[0]) + cards(pairs(rest[:6])) + extra + foot(t[-1])
    if i == 18:
        return h2(t[0]) + cards(pairs(t[1:7]), 'bajas') + '<div class="grafica-alcance" data-alcance data-prevent-swipe></div>' + note(t[7]) + foot(t[-1])
    if i == 3:
        return h2(t[0]) + cards([('', t[k], t[k + 1]) for k in (1, 3, 5)], 'cifras', ' data-cifras') + foot(t[7]) + f'<p class="bloque">{e(t[8])}</p>'
    if i == 4:
        return h2(t[0]) + '<ol class="indice" data-indice>' + ''.join(
            f'<li class="k{k}"><i>{num(t[1 + 2 * k])[0]}</i><span>{e(num(t[1 + 2 * k])[1])}</span><b>{e(t[2 + 2 * k])}</b></li>'
            for k in range(4)) + '</ol>' + foot(t[-1])
    if i == 6:
        return h2(t[0]) + f'<blockquote>{e(t[1])}</blockquote>' + note(t[2], 'clave fragment') + foot(t[-1])
    if i == 7:
        cols = '<div class="cards dos-col">' + ''.join(
            f'<div class="card k{k}"><h3>{e(t[a])}</h3><p><b>{e(t[a + 1])}</b> {e(t[a + 2])}</p></div>' for k, a in enumerate((1, 4))) + '</div>'
        return h2(t[0]) + cols + scene('libro', None, 'Libro cerrado frente a libro abierto con documentos', 470) + foot(t[7] + ' · ' + t[8])
    if i == 8:
        rows = [['', t[1], t[2]]] + [t[k:k + 3] for k in range(3, 15, 3)]
        return h2(t[0]) + table(rows) + foot(t[15] + ' · ' + t[16])
    if i == 9:
        return h2(t[0]) + '<div class="flujo flujo-con-demo">' + cards(pairs(t[2:10])) + '</div><div class="demo-panel" data-demo="sin-web"></div>' + foot(t[1])
    if i == 10:
        return h2(t[0]) + '<div class="flujo flujo-con-demo">' + cards(pairs(t[2:10])) + '</div><div class="demo-panel" data-demo="auditoria"></div>' + foot(t[1])
    if i in (11, 22, 39, 40):
        fases = {11: '60,120,120', 22: '60,180,60', 39: '60,180,60', 40: '120,120,60'}[i]
        prompts = {
            11: 'Sin buscar en la web, ¿qué tendencias hay en [nicho]?\n---\nBusca en la web tendencias actuales de [nicho] con enlaces verificables y fechas recientes.',
            40: 'Agrupa estas dudas reales de la audiencia por tema y propón 3 piezas de contenido (formato y objetivo), sin inventar datos ni citar comentarios que no estén aquí:\n[pega aquí 5 comentarios públicos sin nombres personales]'
        }
        p_attr = f' data-prompt="{e(prompts[i])}"' if i in prompts else ''
        cls_extra = 'act-con-audit' if i == 22 else ''
        audit_html = '<div class="audit-vivo" data-audit-vivo></div>' if i == 22 else ''
        return h2(t[0]) + cards([(num(a)[0], num(a)[1], b) for a, b in zip(t[1:7:2], t[2:7:2])], cls_extra) + f'<div data-fases="{fases}"{p_attr}></div>' + audit_html + foot(t[-1])
    if i == 14:
        f = [num(x)[1].split(' · ') for x in t[1:6]]
        return h2(t[0]) + scene('embudo', {'filtros': f}, 'Embudo de cinco filtros', 700) + note(t[6], 'sub') + foot(t[7]) + \
            '<p class="sr">' + ' '.join(map(e, t[1:6])) + '</p>'
    if i in (15, 16, 17):
        start, lead = (2, note(t[1], 'sub')) if i == 16 else (1, '')
        rows = ''.join(f'<li class="k{k} fragment"><h3>{e(t[start + 2 * k])}</h3><p>{e(t[start + 2 * k + 1])}</p></li>' for k in range(3))
        return h2(t[0]) + lead + f'<ul class="filas">{rows}</ul>' + note(t[-2]) + foot(t[-1])
    if i == 20:
        q = [[t[k], t[k + 1]] for k in (1, 3, 5, 7)]
        return h2(t[0]) + scene('matriz', q, 'Matriz de alcance por relevancia') + foot(t[9] + '   ·   ' + t[10]) + \
            '<p class="sr">' + ' '.join(e(a + ': ' + b) for a, b in q) + '</p>'
    if i == 21:
        return h2(t[0]) + table([t[k:k + 3] for k in range(1, 19, 3)], attrs=' data-tabla-aula') + '<p class="acciones"></p>' + foot(t[19] + ' · ' + t[20])
    if i == 24:
        return h2(t[0]) + cards([(num(a)[0], num(a)[1], b) for a, b in zip(t[1:7:2], t[2:7:2])]) + foot(t[-1])
    if i == 26:
        lines = ''.join('<p>' + re.sub(r'90 días', '<mark data-campo="ventana">90 días</mark>', re.sub(r'\[(industria|nicho)\]', r'<mark data-campo="\1">[\1]</mark>', e(x))) + '</p>' for x in t[2:7])
        tools = '<div class="prompt-tools"><div class="chips"><strong>Ejemplos:</strong>' \
            '<button type="button" data-preset="Cafetería de especialidad|cold brew y café de origen">Cafetería</button>' \
            '<button type="button" data-preset="Software SaaS B2B|automatización para pymes">SaaS B2B</button>' \
            '<button type="button" data-preset="Educación en línea|cursos cortos de habilidades digitales">Educación</button>' \
            '<button type="button" data-preset="Salud y bienestar|nutrición preventiva">Salud</button></div>' \
            '<div class="chips"><strong>Ventana:</strong>' \
            '<button type="button" data-ventana="30" aria-pressed="false">30 d</button>' \
            '<button type="button" data-ventana="90" aria-pressed="true">90 d</button>' \
            '<button type="button" data-ventana="180" aria-pressed="false">180 d</button></div>' \
            '<button type="button" data-copy-prompt><i class="fa-regular fa-copy"></i> Copiar prompt</button>' \
            '<button type="button" data-reset-prompt>Restablecer</button></div>'
        return h2(t[0]) + '<div class="prompt"><div class="campos"><label>Industria <input name="industria" autocomplete="off" placeholder="Ej. Cafetería"></label>' \
            f'<label>Nicho <input name="nicho" autocomplete="off" placeholder="Ej. Cold brew"></label></div>{tools}<div class="hoja"><h3>{e(t[1])}</h3>{lines}</div></div>' + foot(t[-1])
    if i == 28:
        rows = [t[k:k + 4] for k in range(1, 21, 4)]
        tb = table(rows, attrs=' data-tabla-brechas')
        tb = re.sub(r'<tr>(?=(?:(?!</tr>).)*<td>Sí</td>)', '<tr class="brecha">', tb)
        sub_txt = t[21].replace('a fondo.', 'a fondo (clic en las celdas para simular).')
        return h2(t[0]) + tb + '<p class="acciones"><button type="button" data-brechas aria-pressed="false">Resaltar brechas</button>' \
            '<button type="button" data-reset-brechas>Restablecer ejemplo</button><output class="brecha-resumen" aria-live="polite"></output></p>' + note(sub_txt, 'sub') + foot(t[22])
    if i == 29:
        return h2(t[0]) + note(t[1], 'sub') + note(t[2], 'sub') + cards(pairs(t[3:7])) + foot(t[-1])
    if i == 30:
        return h2(t[0]) + scene('clusters', [list(x) for x in zip(t[2:10:2], t[3:10:2])], 'Comentarios agrupados hasta llegar al calendario') + foot(t[1]) + \
            '<p class="sr">' + ' '.join(map(e, t[2:10])) + '</p>'
    if i == 32:
        c = ''.join(f'<button type="button" class="luz {n}" aria-pressed="false"><h3>{e(t[k])}</h3><p>{e(t[k + 1])}</p></button>'
                    for n, k in (('verde', 1), ('amarillo', 3), ('rojo', 5)))
        return h2(t[0]) + f'<div class="semaforo">{c}</div><div class="semaforo-detalle" aria-live="polite"></div>' + note(t[8], 'sub') + foot(t[7])
    if i == 34:
        casos = [
            ('Leer la web pública de un competidor', 'verde', 'Verde: analizar información pública abierta sin saltar barreras es válido.'),
            ('Exportar comentarios públicos con nombres de usuarios', 'amarillo', 'Amarillo: aunque el comentario es público, contiene datos personales y exige revisar términos y anonimizar (LFPDPPP / RGPD).'),
            ('Copiar su artículo', 'rojo', 'Rojo: copiar contenido protegido infringe propiedad intelectual; hay que inspirarse y crear contenido propio.'),
            ('Entrar con una cuenta falsa', 'rojo', 'Rojo: crear cuentas falsas viola términos de servicio y ética profesional.')
        ]
        quiz = ''.join(f'<div class="caso" data-ok="{ok}" data-exp="{e(exp)}"><span>{c}</span>' + ''.join(
            f'<button type="button" data-r data-v="{v}">{v.capitalize()}</button>' for v in ('verde', 'amarillo', 'rojo')) +
            '<output aria-live="polite"></output></div>' for c, ok, exp in casos)
        return h2(t[0]) + cards(pairs(t[1:7]), 'bajas') + f'<div class="quiz">{quiz}</div><div class="quiz-pie" aria-live="polite"></div>' + foot(t[-1])
    if i == 35:
        d = [list(x) for x in zip(t[2:10:2], t[3:10:2])]
        return h2(t[0]) + scene('ciclo', d, 'Ciclo: investigar, auditar, decidir y publicar', 700) + note(t[10], 'sub') + foot(t[1]) + \
            '<p class="sr">' + ' '.join(map(e, t[2:10])) + '</p>'
    if i == 42:
        refs = [re.sub(r'(ahrefs\.com/\S+)', r'<a href="https://\1" target="_blank" rel="noopener noreferrer">\1</a>', e(x)) for x in t[1:]]
        return h2(t[0]) + '<ul class="refs">' + ''.join(f'<li>{x}</li>' for x in refs) + '</ul>'
    raise SystemExit(f'sin plantilla: {i}')

def section(i, block, n=None, inner=None):
    cover = ' class="cover"' if i in (1, 5, 12, 23, 31, 37) else ''
    aside = ''.join(f'<p>{e(x)}</p>' for x in notes(i))
    return f'<section data-n="{n or i}" data-block="{block}"{cover}>\n{inner or body(i)}\n<aside class="notes">{aside}</aside>\n</section>'

stacks = []
for block, rng in enumerate([range(1, 5), range(5, 12), range(12, 23), range(23, 31), range(31, 37), range(37, 43)]):
    out = []
    for i in rng:
        out.append(section(i, block))
        if i == 21:
            t = S[21]
            data = {'filtros': [[t[k], t[k + 1]] for k in range(4, 19, 3)],
                    'resultados': [[t[k + 2], t[k + 2] == 'Sí'] for k in range(4, 19, 3)]}
            out.append(section(i, block, '21b', '<h2>El ejemplo, filtro por filtro</h2>' + scene('embudo', data, 'Embudo aplicado al ejemplo') + foot(t[19] + ' · ' + t[20])))
    stacks.append('<section>\n' + '\n'.join(out) + '\n</section>')

page = (HERE / 'plantilla.html').read_text().replace('<!--SLIDES-->', '\n'.join(stacks))
(HERE / 'index.html').write_text(page)

# comprobación: todo el texto y todas las notas del pptx están en la salida
plain = re.sub(r'\s+', ' ', html.unescape(html.unescape(re.sub(r'<(?!div class="escena3d")[^>]*>', ' ', page)) ))
norm = lambda s: re.sub(r'\s+', ' ', s).strip()
missing = []
for i, t in S.items():
    for x in t + notes(i):
        parts = re.split(r' · |\[(?:industria|nicho)\]|^\d\s+|\s{2,}', x)
        missing += [(i, p) for p in parts if p and norm(p) not in plain]
assert not missing, missing
assert page.count('<aside class="notes">') == 43 and all(notes(i) for i in S)
print('OK: 42 diapositivas + 21b')
