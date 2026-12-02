'use strict';
// Escenas three.js e interactivos pedagógicos del Módulo 2
(function () {
  const W = 1740, H = 580, INK = '#12343b', COLORS = [0xff9f1c, 0x2ec4b6, 0xb8e04a, 0xc3a6ff, 0x1d4e89];
  const PRINT = /print-pdf/i.test(location.search);
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = PRINT || CALM ? 1 : 0.12;
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const put = (g, o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const btn = (t, extra) => '<button type="button" ' + (extra || '') + '>' + t + '</button>';

  function slideHas(box) {
    const cur = typeof Reveal !== 'undefined' && Reveal.getCurrentSlide ? Reveal.getCurrentSlide() : null;
    return !!(cur && cur.contains(box));
  }

  function copyText(text, button) {
    const done = () => {
      if (!button) return;
      if (!button.dataset.origHtml) button.dataset.origHtml = button.innerHTML;
      button.classList.add('copiado');
      button.innerHTML = '<i class="fa-solid fa-check"></i> Copiado';
      clearTimeout(button._copyTimer);
      button._copyTimer = setTimeout(() => {
        button.classList.remove('copiado');
        button.innerHTML = button.dataset.origHtml;
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (_) {}
    document.body.removeChild(ta);
  }

  function label(text, size) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 64px Outfit, sans-serif';
    c.height = 90;
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 24;
    g.font = font; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, 45);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    s.scale.set(size * c.width / c.height, size, 1);
    return s;
  }

  // Escena común: cámara, luces, giro con arrastre, raycasting recursivo y render solo cuando la diapositiva está visible
  function stage(box, view, onPick, size = [W, H], host = box) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: PRINT }); }
    catch (e) { host.textContent = 'Este navegador no puede mostrar gráficos 3D (WebGL).'; return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(size[0], size[1]);
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), group = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(35, size[0] / size[1], 0.1, 100);
    camera.position.set(...view); camera.lookAt(...(view.length > 3 ? view.slice(3) : [0, 0.8, 0]));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(3, 8, 6);
    scene.add(group, sun, new THREE.AmbientLight(0xffffff, 0.65));

    const el = renderer.domElement, ray = new THREE.Raycaster();
    el.style.cursor = onPick ? 'pointer' : 'grab';
    el.style.touchAction = 'none';
    let drag = null;
    el.addEventListener('pointerdown', e => { drag = { x: e.clientX, moved: 0 }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.x = e.clientX; drag.moved += Math.abs(dx);
      group.rotation.y = Math.max(-0.9, Math.min(0.9, group.rotation.y + dx * 0.005));
    });
    el.addEventListener('pointerup', e => {
      if (drag && drag.moved < 5 && onPick) {
        const r = el.getBoundingClientRect();
        ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, camera);
        const hits = ray.intersectObjects(group.children, true);
        const hit = hits.find(h => h.object.userData.i !== undefined);
        if (hit) onPick(hit.object.userData.i);
      }
      drag = null;
    });
    el.addEventListener('pointercancel', () => { drag = null; });

    let running = false, tick = () => {};
    function frame(t) {
      if (!slideHas(box)) { running = false; return; }
      tick(t);
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    function start() {
      if (PRINT) { for (let k = 0; k < 60; k++) tick(0); renderer.render(scene, camera); return; }
      if (!running && slideHas(box)) { running = true; requestAnimationFrame(frame); }
    }
    Reveal.on('slidechanged', start);
    return { group, onTick: f => { tick = f; }, start };
  }

  function controls(box, html) {
    const bar = document.createElement('div');
    bar.className = 'controles3d';
    bar.innerHTML = html;
    box.appendChild(bar);
    bar.addEventListener('pointerup', e => {
      const b = e.target.closest('button');
      if (b) setTimeout(() => b.blur(), 0);
    });
    return bar;
  }

  function autoplay(box, playBtn, avanzar, ms = 2500) {
    let t = null;
    const stop = () => {
      clearInterval(t); t = null;
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.innerHTML = '<i class="fa-solid fa-play"></i> Reproducir';
    };
    playBtn.addEventListener('click', () => {
      if (t) return stop();
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar';
      t = setInterval(() => { if (!slideHas(box)) return stop(); avanzar(); }, ms);
    });
    return stop;
  }
  const PLAY = '<button type="button" data-play aria-pressed="false"><i class="fa-solid fa-play"></i> Reproducir</button>';

  // Diap. 35: Ciclo IA + humano
  function ciclo(box) {
    const D = JSON.parse(box.dataset.datos);
    const ICONS = ['fa-magnifying-glass', 'fa-user-check', 'fa-gavel', 'fa-bullhorn'];
    const TONOS = ['#ff9f1c', '#2ec4b6', '#b8e04a', '#c3a6ff'];
    const ROLES = ['Rol: IA (asistida)', 'Rol: Especialista humano', 'Rol: Criterio editorial', 'Rol: Humano + Datos'];
    const NOTAS = [
      'Entrega: tabla preliminar con fuentes, enlaces y fechas.',
      'Control: aplica E-A-A-A-A y abre cada enlace primario.',
      'Veredicto: Verificada y apta · Requiere ajuste · Rechazada.',
      'Métrica: desempeño real que alimenta el siguiente ciclo.'
    ];
    const steps = D.map(([name, text], i) => ({
      name: (i + 1) + '. ' + name, text, icon: ICONS[i], color: TONOS[i], role: ROLES[i], note: NOTAS[i]
    }));
    let current = 0, travel = null;
    box.innerHTML = '<div class="ciclo3d"><div class="ciclo-esc"></div><aside class="ciclo-panel" aria-live="polite"></aside></div>';
    const host = box.querySelector('.ciclo-esc'), panel = box.querySelector('.ciclo-panel');
    const st = stage(box, [0, 11.2, 12, 0, 0.4, 1.0], i => select(i), [1040, 600], host);
    if (!st) return;
    const E = { a: 4.8, b: 2.7 }, ang = i => -Math.PI / 2 + i * Math.PI / 2;
    const onRing = a => new THREE.Vector3(Math.cos(a) * E.a, 0.7, Math.sin(a) * E.b);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0xffe3a3, transparent: true, opacity: 0.55 }));
    floor.rotation.x = -Math.PI / 2; floor.scale.set(E.a + 1.6, E.b + 1.4, 1); floor.position.y = -0.02;
    st.group.add(floor);

    const ink = new THREE.MeshLambertMaterial({ color: 0x12343b });
    const curves = [];
    for (let i = 0; i < 3; i++) {
      const pts = [];
      for (let k = 0; k <= 24; k++) pts.push(onRing(ang(i) + Math.PI / 2 * (0.2 + 0.6 * k / 24)));
      const curve = new THREE.CatmullRomCurve3(pts);
      curves.push(curve);
      st.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.07, 8), ink));
      const end = pts[pts.length - 1], dir = end.clone().sub(pts[pts.length - 2]).normalize();
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 16), ink);
      tip.position.copy(end); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      st.group.add(tip);
    }
    // Retorno punteado 4 → 1 («Siguiente ciclo»)
    const back = new THREE.QuadraticBezierCurve3(
      onRing(ang(3)).setZ(onRing(ang(3)).z - 1.1),
      new THREE.Vector3(-1.2, 1.2, 0.6),
      onRing(ang(0)).setZ(onRing(ang(0)).z + 1.1)
    );
    back.getPoints(16).forEach((p, k) => {
      if (!(k % 2)) return;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0x47636a }));
      dot.position.copy(p);
      st.group.add(dot);
    });
    const loopTxt = label('↻ Siguiente ciclo', 0.4);
    loopTxt.position.set(-1.6, 0.4, 0.9);
    st.group.add(loopTxt);

    const nodes = steps.map((s, i) => {
      const p = onRing(ang(i)), c = new THREE.Color(s.color);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.78, 40, 28), new THREE.MeshLambertMaterial({ color: c }));
      ball.position.copy(p); ball.userData.i = i;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 12, 48), new THREE.MeshBasicMaterial({ color: c }));
      halo.rotation.x = Math.PI / 2; halo.position.set(p.x, 0.02, p.z); halo.visible = false;
      const num = label(String(i + 1), 0.8); num.position.copy(p);
      const name = label(s.name.slice(3), 0.62);
      const out = new THREE.Vector3(p.x, 0, p.z).normalize();
      name.position.set(p.x + out.x * 0.2, p.y + (i === 0 ? 1.6 : i === 2 ? -1.7 : 1.35), p.z + (i === 2 ? 0.9 : 0));
      st.group.add(ball, halo, num, name);
      return { ball, halo };
    });
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    spark.visible = false; st.group.add(spark);

    const ui = controls(box, steps.map(s => '<button type="button">' + s.name + '</button>').join('') + PLAY);
    const buttons = [...ui.querySelectorAll('button:not([data-play])')], play = ui.querySelector('[data-play]');

    function select(i, silent) {
      if (!silent && i !== current && !PRINT) travel = { from: current, to: i, t0: performance.now() };
      current = i;
      const s = steps[i], next = steps[(i + 1) % 4];
      panel.style.setProperty('--paso', s.color);
      panel.innerHTML = '<div class="ciclo-cab"><span class="ciclo-ico"><i class="fa-solid ' + s.icon + '"></i></span><h3>' + s.name + '</h3></div>' +
        '<span class="ciclo-rol">' + s.role + '</span>' +
        '<p class="ciclo-txt">' + s.text + '</p>' +
        '<p class="ciclo-nota">' + s.note + '</p>' +
        '<p class="ciclo-sig">Siguiente: ' + next.name + '</p>' +
        '<div class="ciclo-pasos" aria-hidden="true">' + steps.map((_, k) => '<b class="' + (k < i ? 'hecho' : k === i ? 'act' : '') + '"></b>').join('') + '</div>';
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    }
    buttons.forEach((b, i) => b.addEventListener('click', () => select(i)));
    autoplay(box, play, () => select((current + 1) % 4), 2400);

    st.onTick(t => {
      nodes.forEach((n, i) => {
        const on = i === current, k = on ? (CALM ? 1.25 : 1.25 + Math.sin(t / 260) * 0.06) : 1;
        n.ball.scale.setScalar(n.ball.scale.x + (k - n.ball.scale.x) * 0.2);
        n.halo.visible = on;
        n.halo.scale.setScalar(CALM ? 1 : 1 + 0.12 * Math.sin(t / 260));
        n.ball.material.emissive.setHex(on ? 0x333333 : 0);
      });
      if (travel) {
        const p = Math.min(1, (performance.now() - travel.t0) / 800);
        spark.visible = p < 1;
        if (travel.to === travel.from + 1) {
          spark.position.copy(curves[travel.from].getPoint(0.04 + p * 0.92));
        } else if (travel.from === 3 && travel.to === 0) {
          spark.position.copy(back.getPoint(p));
        } else {
          const a = onRing(ang(travel.from)), b = onRing(ang(travel.to));
          spark.position.lerpVectors(a, b, p).setY(0.7 + Math.sin(p * Math.PI) * 1.2);
        }
        if (p >= 1) travel = null;
      }
    });
    select(0, true);
    st.start();
  }

  // Diap. 7: LLM sin web (libro cerrado) frente a RAG (libro abierto que consulta documentos)
  function libro(box) {
    let web = true, k = 1;
    const setRef = { fn: () => {} };
    const st = stage(box, [0, 3.2, 8, 0, 1, 0], i => setRef.fn(i === 1), [1740, 360]);
    if (!st) return;

    const closed = new THREE.Group(), open = new THREE.Group();
    const tag = (m, idx) => { m.userData.i = idx; return m; };
    put(closed, tag(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 3), mat(0xff9f1c)), 0), 0, 0.4, 0);
    put(closed, tag(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 3.05), mat(0xffffff)), 0), 0.12, 0.4, 0);
    [-1, 1].forEach(s => {
      const page = put(open, tag(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 2.8), mat(0xffffff)), 1), s * 1.05, 0.5, 0);
      page.rotation.z = s * 0.18;
      const cover = put(open, tag(new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 3), mat(0x2ec4b6)), 1), s * 1.1, 0.33, 0);
      cover.rotation.z = s * 0.18;
    });
    closed.position.x = -4.5; open.position.x = 4.5;

    const docs = [0xb8e04a, 0xc3a6ff, 0xff9f1c, 0x1d4e89].map(c => {
      const d = tag(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.06), mat(c)), 1);
      st.group.add(d);
      return d;
    });
    // Haces/partículas de recuperación desde cada documento hacia el libro abierto
    const beams = [0xb8e04a, 0xc3a6ff, 0xff9f1c, 0x1d4e89].map(c => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshBasicMaterial({ color: c }));
      st.group.add(b);
      return b;
    });

    const cut = label('Memoria con fecha de corte', 0.45), live = label('Enlaces a fuentes', 0.45);
    put(st.group, cut, -4.5, 2.1, 0); put(st.group, live, 4.5, 2.6, 0);
    st.group.add(closed, open);

    const ui = controls(box, btn('Sin web (libro cerrado)', 'data-w="0"') + btn('Con búsqueda web (RAG)', 'data-w="1"') +
      '<p class="estado3d" aria-live="polite"></p>');
    const status = ui.querySelector('.estado3d');
    const cards = box.closest('section') ? [...box.closest('section').querySelectorAll('.dos-col .card')] : [];

    const set = v => {
      web = v;
      ui.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.w === v)));
      if (cards.length === 2) {
        cards[0].classList.toggle('activo', !v);
        cards[0].classList.toggle('atenuado', v);
        cards[1].classList.toggle('activo', v);
        cards[1].classList.toggle('atenuado', !v);
      }
      status.textContent = v
        ? 'Modo activo: RAG consulta documentos externos y enlaza fuentes en tiempo real.'
        : 'Modo activo: LLM sin conexión responde solo desde su memoria congelada (haz clic en el libro abierto para comparar).';
    };
    setRef.fn = set;
    ui.querySelectorAll('button').forEach(b => b.addEventListener('click', () => set(!!+b.dataset.w)));

    st.onTick(t => {
      k += ((web ? 1 : 0) - k) * EASE;
      const spin = CALM || PRINT ? 0 : t / 1400;
      const pulse = CALM || PRINT ? 0.5 : (t / 900) % 1;
      docs.forEach((d, i) => {
        const a = spin + i * Math.PI / 2 + 0.4;
        const dx = 4.5 + Math.cos(a) * 3, dy = 1.4, dz = Math.sin(a) * 1.8;
        d.position.set(dx, dy, dz);
        d.scale.setScalar(Math.max(0.001, k));
        const b = beams[i];
        const phase = (pulse + i * 0.25) % 1;
        b.position.set(dx + (4.5 - dx) * phase, dy + (0.65 - dy) * phase + Math.sin(phase * Math.PI) * 0.4, dz * (1 - phase));
        b.scale.setScalar(Math.max(0.001, k * (1 - phase * 0.3)));
        b.visible = k > 0.05;
      });
      live.visible = web;
      open.scale.setScalar(0.82 + 0.22 * k);
      closed.scale.setScalar(1.22 - 0.22 * k);
    });
    set(PRINT ? true : false);
    st.start();
  }

  // Diaps. 14 y 21b: Embudo de cinco filtros (con simulador de fallo en diap. 14)
  function embudo(box) {
    const D = JSON.parse(box.dataset.datos);
    const hasResults = !!D.resultados;
    box.innerHTML = '<div class="dos"><div class="esc"></div><div class="embudo-panel">' +
      '<ol class="lista" aria-live="polite"></ol><div class="embudo-veredicto" aria-live="polite"></div></div></div>';
    let n = PRINT ? 5 : 0;
    const simOk = [true, true, true, true, true];
    const jumpRef = { fn: () => {} };
    const st = stage(box, [0, 3, 14, 0, 3, 0], i => jumpRef.fn(i + 1), [720, 580], box.querySelector('.esc'));
    if (!st) return;

    const y = i => 5.6 - i * 1.3;
    const rings = D.filtros.map((_, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(3.2 - i * 0.45, 0.14, 14, 64), mat(COLORS[i]));
      r.rotation.x = Math.PI / 2;
      r.userData.i = i;
      put(st.group, r, 0, y(i), 0);
      put(st.group, label(String(i + 1), 0.6), -(3.2 - i * 0.45) - 0.45, y(i), 0);
      return r;
    });
    const ballMat = mat(0x12343b);
    const ball = put(st.group, new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), ballMat), 0, 7, 0);

    const ui = controls(box,
      btn('<i class="fa-solid fa-backward-step"></i> Anterior', 'data-a="prev"') +
      btn('Siguiente filtro <i class="fa-solid fa-forward-step"></i>', 'data-a="next"') +
      (hasResults ? btn('Ver todo', 'data-a="all"') : '') +
      PLAY +
      btn('Reiniciar', 'data-a="reset"'));
    const list = box.querySelector('.lista'), ver = box.querySelector('.embudo-veredicto');
    const bien = i => (hasResults ? D.resultados[i][1] : simOk[i]);

    function firstFail() {
      for (let i = 0; i < 5; i++) if (!bien(i)) return i;
      return -1;
    }

    function draw() {
      const failIdx = !hasResults ? firstFail() : -1;
      const stopAt = !hasResults && failIdx !== -1 ? Math.min(n, failIdx + 1) : n;

      list.innerHTML = D.filtros.map((f, i) => {
        const done = i < stopAt, ok = bien(i);
        const simBtn = !hasResults
          ? '<button type="button" class="f-sim ' + (ok ? '' : 'falla') + '" data-sim="' + i + '" aria-label="Alternar resultado de ' + f[0] + '">' + (ok ? '✓ Pasa' : '✗ Falla') + '</button>'
          : '';
        const detail = done
          ? '<em>' + (ok ? '✓ ' : '✗ ') + (hasResults ? D.resultados[i][0] : (ok ? 'Pasa el filtro' : 'Falla: tendencia detenida')) + '</em>'
          : '';
        return '<li class="' + (done ? (ok ? 'ok' : 'mal') : '') + '" data-step="' + (i + 1) + '">' +
          '<span class="f-txt"><b>' + (i + 1) + '. ' + f[0] + '</b> ' + f[1] + '</span>' + simBtn + detail + '</li>';
      }).join('');

      const fallos = D.filtros.filter((_, i) => !bien(i)).length;
      if (!hasResults) {
        if (failIdx !== -1 && stopAt > failIdx) {
          ver.className = 'embudo-veredicto mal';
          ver.textContent = '✗ Bloqueada en filtro ' + (failIdx + 1) + ' (' + D.filtros[failIdx][0] + '): los 5 filtros son obligatorios.';
        } else if (stopAt === 5) {
          ver.className = 'embudo-veredicto ok';
          ver.textContent = '✓ Oportunidad aprobada (5/5 filtros superados).';
        } else {
          ver.className = 'embudo-veredicto';
          ver.textContent = 'Avanza filtro por filtro o pulsa ✓/✗ en un filtro para simular un fallo.';
        }
      } else {
        if (n === 5) {
          ver.className = 'embudo-veredicto ' + (fallos ? 'mal' : 'ok');
          ver.textContent = fallos ? '✗ No se aprueba: falla ' + fallos + ' de 5 filtros.' : '✓ Oportunidad aprobada.';
        } else {
          ver.className = 'embudo-veredicto';
          ver.textContent = 'Progreso: ' + n + '/5 filtros evaluados.';
        }
      }

      rings.forEach((r, i) => r.material.color.setHex(i < stopAt ? (bien(i) ? 0x2ec4b6 : 0xc1121f) : COLORS[i]));
      if (stopAt === 0) ballMat.color.setHex(0x12343b);
      else if ((!hasResults && failIdx !== -1 && stopAt > failIdx) || (hasResults && !bien(stopAt - 1)) || (hasResults && stopAt === 5 && fallos > 0)) ballMat.color.setHex(0xc1121f);
      else if (stopAt === 5 && fallos === 0) ballMat.color.setHex(0x2ec4b6);
      else ballMat.color.setHex(0x12343b);
    }

    jumpRef.fn = step => { n = Math.max(0, Math.min(5, step)); draw(); };

    list.addEventListener('click', e => {
      const sim = e.target.closest('[data-sim]');
      if (sim) {
        const idx = +sim.dataset.sim;
        simOk[idx] = !simOk[idx];
        if (!simOk[idx] && n <= idx) n = idx + 1;
        draw();
        setTimeout(() => sim.blur(), 0);
        return;
      }
      const li = e.target.closest('li[data-step]');
      if (li) jumpRef.fn(+li.dataset.step);
    });

    ui.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'reset') n = 0;
      else if (a === 'prev') n = Math.max(0, n - 1);
      else if (a === 'all') n = 5;
      else n = Math.min(5, n + 1);
      draw();
    });

    autoplay(box, ui.querySelector('[data-play]'), () => {
      const failIdx = !hasResults ? firstFail() : -1;
      const maxStep = !hasResults && failIdx !== -1 ? failIdx + 1 : 5;
      n = n >= maxStep ? 0 : n + 1;
      draw();
    }, 1800);

    st.onTick(() => {
      const failIdx = !hasResults ? firstFail() : -1;
      const stopAt = !hasResults && failIdx !== -1 ? Math.min(n, failIdx + 1) : n;
      const ty = stopAt ? y(stopAt - 1) - (stopAt === 5 && failIdx === -1 ? 0.9 : 0) : 7;
      ball.position.y += (ty - ball.position.y) * EASE;
    });
    draw();
    st.start();
  }

  // Diap. 20: Matriz alcance × relevancia
  function matriz(box) {
    const Q = JSON.parse(box.dataset.datos); // sup. izq., sup. der., inf. izq., inf. der.
    const T = [
      ['Tema viral ajeno a lo que vendes', 0],
      ['Duda masiva sobre tu producto', 1],
      ['Meme local de un día, sin relación', 2],
      ['Pregunta técnica de pocos clientes', 3]
    ];
    box.innerHTML = '<div class="dos"><div class="esc"></div><div class="lado">' +
      '<div class="matriz-head"><span>Ejemplos hipotéticos. Elige el cuadrante.</span><span class="matriz-progreso" aria-live="polite">Resueltas: 0/4</span></div>' +
      '<h3></h3>' +
      '<div class="cuads">' + Q.map((q, i) => btn('<b>' + q[0] + '</b><span>' + (PRINT ? q[1] : 'Evaluar cuadrante') + '</span>', 'data-q="' + i + '"')).join('') + '</div>' +
      '<p class="respuesta" aria-live="polite"></p>' +
      '<div class="matriz-nav">' + btn('<i class="fa-solid fa-backward-step"></i> Anterior', 'data-m="prev"') + btn('Siguiente tendencia <i class="fa-solid fa-forward-step"></i>', 'data-m="next"') + btn('Reiniciar', 'data-m="reset"') + '</div>' +
      '</div></div>';

    let n = 0, target = [0, 0];
    const solved = [false, false, false, false];
    const chooseRef = { fn: () => {} };
    const st = stage(box, [0, 11, 10, 0, 0, 0.7], i => chooseRef.fn(i), [880, 660], box.querySelector('.esc'));
    if (!st) return;

    const pos = i => [i % 2 ? 2.1 : -2.1, i < 2 ? -2.1 : 2.1];
    const baseColors = [0xc3a6ff, 0xb8e04a, 0xcfd8d8, 0x2ec4b6];
    const tiles = Q.map((q, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4, 0.22, 4), mat(baseColors[i]));
      m.userData.i = i;
      put(st.group, m, pos(i)[0], 0, pos(i)[1]);
      put(st.group, label(q[1].split(':')[0], 0.55), pos(i)[0], 0.55, pos(i)[1] + 1.2);
      return m;
    });
    put(st.group, label('Relevancia →', 0.5), 0, 0, 4.7);
    put(st.group, label('↑ Alcance', 0.5), -4.5, 0.8, 0);
    const ball = put(st.group, new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 20), mat(0xff9f1c)), 0, 1.6, 0);

    const title = box.querySelector('h3'), out = box.querySelector('.respuesta'), prog = box.querySelector('.matriz-progreso');
    const qBtns = [...box.querySelectorAll('[data-q]')];

    function updateProgress() {
      const total = solved.filter(Boolean).length;
      prog.textContent = 'Resueltas: ' + total + '/' + T.length;
    }

    function load() {
      title.textContent = (n + 1) + '/' + T.length + ' · ' + T[n][0];
      out.textContent = '';
      target = [0, 0];
      tiles.forEach(t => { t.position.y = 0; t.material.emissive.setHex(0); });
      qBtns.forEach((b, i) => {
        b.setAttribute('aria-pressed', 'false');
        b.classList.remove('ok', 'mal');
        b.querySelector('span').textContent = PRINT ? Q[i][1] : 'Evaluar cuadrante';
      });
      if (solved[n]) choose(T[n][1], true);
      updateProgress();
    }

    function choose(i, silent) {
      const ok = i === T[n][1];
      target = pos(i);
      tiles.forEach((t, j) => {
        t.position.y = j === i ? 0.3 : 0;
        t.material.emissive.setHex(j === i ? (ok ? 0x1c2826 : 0x3b1216) : 0);
      });
      qBtns.forEach((b, j) => {
        b.setAttribute('aria-pressed', String(j === i));
        b.classList.toggle('ok', j === i && ok);
        b.classList.toggle('mal', j === i && !ok);
        if (j === i && ok) b.querySelector('span').textContent = Q[j][1];
      });
      if (ok) {
        solved[n] = true;
        updateProgress();
      }
      const allDone = solved.every(Boolean);
      out.textContent = (ok ? '✓ ' : '✗ Revisa: ') +
        (ok ? Q[i][0] + ' → ' + Q[i][1] + (allDone && !silent ? ' · ¡4/4 completadas!' : '') : 'evalúa por separado alcance y relevancia.');
    }
    chooseRef.fn = choose;

    qBtns.forEach(b => b.addEventListener('click', () => { choose(+b.dataset.q); setTimeout(() => b.blur(), 0); }));
    box.querySelector('.matriz-nav').addEventListener('click', e => {
      const b = e.target.closest('button[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'prev') n = (n - 1 + T.length) % T.length;
      else if (m === 'next') n = (n + 1) % T.length;
      else if (m === 'reset') { solved.fill(false); n = 0; }
      load();
      setTimeout(() => b.blur(), 0);
    });

    st.onTick(() => {
      ball.position.x += (target[0] - ball.position.x) * EASE;
      ball.position.z += (target[1] - ball.position.z) * EASE;
    });
    load();
    st.start();
  }

  // Diap. 30: Comentarios → clústeres → formatos → calendario (datos hipotéticos)
  function clusters(box) {
    const D = JSON.parse(box.dataset.datos);
    const G = [
      ['«¿Cuánto cuesta al mes?»', 'Duda de precio', 'Artículo', 'Semana 1'],
      ['«No sé cómo empezar»', 'Primeros pasos', 'Video', 'Semana 2'],
      ['«Se me traba al instalar»', 'Fricción técnica', 'Guía', 'Semana 3']
    ];
    box.innerHTML = '<div class="pasos4">' + D.map((d, i) => btn('<b>' + d[0] + '</b>' + d[1], 'data-s="' + i + '"')).join('') +
      '</div><div class="esc"></div><div class="cluster-traza" aria-live="polite"></div>';

    let step = PRINT ? 3 : 0, activeGroup = PRINT ? 0 : null;
    const origenRef = { fn: () => {} };
    const st = stage(box, [0, 3.2, 13, 0, 1, 0], i => origenRef.fn(i), [1740, 440], box.querySelector('.esc'));
    if (!st) return;

    // 3 bases semanales visibles únicamente en el paso 3 (Calendario)
    const plinths = G.map((g, i) => {
      const p = put(st.group, new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 2.2), mat(COLORS[i])), (i - 1) * 5, 0.08, 0);
      p.scale.setScalar(0.001);
      return p;
    });

    const dots = Array.from({ length: 18 }, (_, k) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), mat(0x47636a));
      m.userData.i = k % 3;
      st.group.add(m);
      return m;
    });
    const tags = G.map((g, i) => [1, 2, 3].map(s => put(st.group, label(s === 3 ? g[3] + ' · ' + g[2] : g[s], 0.55), (i - 1) * 5, 3.25, 0)));
    const traza = box.querySelector('.cluster-traza');

    // Precalcular todas las posiciones objetivo por paso para evitar GC en onTick
    const tmpVec = new THREE.Vector3();
    const targets = [0, 1, 2, 3].map(s => Array.from({ length: 18 }, (_, k) => {
      const g = k % 3, n = Math.floor(k / 3), cx = (g - 1) * 5;
      if (s === 0) return new THREE.Vector3(((k * 7) % 18 - 8.5) * 0.75, 0.35 + ((k * 5) % 7) * 0.38, ((k * 11) % 5 - 2) * 0.6);
      if (s === 1) return new THREE.Vector3(cx + Math.cos(n * 1.05) * 0.85, 1.3 + Math.sin(n * 1.05) * 0.85, (n % 2) * 0.4);
      if (s === 2) return new THREE.Vector3(cx + (n % 2 - 0.5) * 0.9, 0.5 + Math.floor(n / 2) * 0.78, 0); // Pilares verticales de formato
      return new THREE.Vector3(cx + (n % 3 - 1) * 0.82, 0.48, (Math.floor(n / 3) - 0.5) * 0.85); // Casillas de calendario sobre las bases
    }));

    const ui = controls(box, G.map((_, i) => btn('Origen ' + (i + 1), 'data-g="' + i + '"')).join('') + PLAY);
    const gBtns = [...ui.querySelectorAll('[data-g]')];

    function renderTraza() {
      if (activeGroup !== null) {
        const g = G[activeGroup];
        traza.innerHTML = '<span class="traza-badge">Ejemplo hipotético · Grupo ' + (activeGroup + 1) + '</span>' +
          '<span class="traza-paso">' + g[0] + '</span><span class="traza-flecha">→</span>' +
          '<span class="traza-paso">' + g[1] + '</span><span class="traza-flecha">→</span>' +
          '<span class="traza-paso">' + g[2] + '</span><span class="traza-flecha">→</span>' +
          '<span class="traza-paso">' + g[3] + '</span>';
      } else {
        traza.innerHTML = step === 0
          ? '<span>Comentarios sueltos sin agrupar (haz clic en un paso arriba o en un grupo).</span>'
          : '<span>Paso activo: <b>' + D[step][0] + '</b> — haz clic en un grupo 3D o en «Origen 1–3» para ver la trazabilidad.</span>';
      }
    }

    function origen(i) {
      activeGroup = activeGroup === i ? null : i;
      gBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(activeGroup === j)));
      renderTraza();
    }
    origenRef.fn = origen;

    function go(s) {
      step = s;
      box.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.s === s)));
      dots.forEach(d => d.material.color.setHex(s ? COLORS[d.userData.i] : 0x47636a));
      tags.forEach(t => t.forEach((l, j) => { l.visible = j === s - 1; }));
      renderTraza();
    }

    box.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { go(+b.dataset.s); setTimeout(() => b.blur(), 0); }));
    gBtns.forEach(b => b.addEventListener('click', () => origen(+b.dataset.g)));
    autoplay(box, ui.querySelector('[data-play]'), () => go((step + 1) % 4));

    st.onTick(() => {
      const stepTargets = targets[step];
      dots.forEach((d, k) => {
        d.position.lerp(stepTargets[k], EASE);
        const sel = activeGroup === null ? 1 : (d.userData.i === activeGroup ? 1.28 : 0.72);
        tmpVec.set(sel, sel, sel);
        d.scale.lerp(tmpVec, EASE);
      });
      plinths.forEach((p, i) => {
        const s = step === 3 ? (activeGroup === i ? 1.08 : 1) : 0.001;
        tmpVec.set(s, s, s);
        p.scale.lerp(tmpVec, EASE);
      });
    });
    go(step);
    st.start();
  }

  // Interactivos HTML mejorados: semáforo (32), prompt (26), brechas (28), quiz (34)
  function initWidgets() {
    // Diap. 32: Semáforo ético con panel de ejemplos y acción recomendada
    const SEMAFORO_INFO = {
      verde: {
        cls: 'luz-verde',
        titulo: 'Uso seguro y trazable',
        ejemplos: 'Ejemplos: reportes públicos abiertos, comunicados oficiales, Google Trends y APIs autorizadas.',
        accion: 'Acción: registrar enlace y fecha primaria.'
      },
      amarillo: {
        cls: 'luz-amarillo',
        titulo: 'Requiere revisión previa',
        ejemplos: 'Ejemplos: foros o redes con términos restrictivos, comentarios públicos con nombres visibles.',
        accion: 'Acción: auditar términos de uso y anonimizar (LFPDPPP / RGPD).'
      },
      rojo: {
        cls: 'luz-rojo',
        titulo: 'Práctica prohibida',
        ejemplos: 'Ejemplos: eludir robots.txt, scraping masivo, saltar muros de pago o pegar bases privadas de clientes.',
        accion: 'Acción: descartar la fuente y buscar alternativa pública.'
      }
    };
    document.querySelectorAll('.semaforo').forEach(wrap => {
      const detail = wrap.parentElement.querySelector('.semaforo-detalle');
      const buttons = [...wrap.querySelectorAll('button')];
      const render = key => {
        if (!detail) return;
        detail.className = 'semaforo-detalle' + (key ? ' ' + SEMAFORO_INFO[key].cls : '');
        if (!key) {
          detail.innerHTML = '<span>Haz clic en <b>Verde</b>, <b>Amarillo</b> o <b>Rojo</b> para ver ejemplos concretos y la acción recomendada.</span>';
          return;
        }
        const info = SEMAFORO_INFO[key];
        detail.innerHTML = '<div><strong>' + info.titulo + ':</strong> ' + info.ejemplos + '</div><b>' + info.accion + '</b>';
      };
      render(PRINT ? 'amarillo' : null);
      buttons.forEach(b => b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        const key = b.classList.contains('verde') ? 'verde' : b.classList.contains('amarillo') ? 'amarillo' : 'rojo';
        buttons.forEach(x => x.setAttribute('aria-pressed', String(on && x === b)));
        wrap.classList.toggle('tiene-activo', on);
        render(on ? key : null);
      }));
    });

    // Diap. 34: Quiz ético con 4 casos, explicación y puntaje
    document.querySelectorAll('.quiz').forEach(quiz => {
      const pie = quiz.parentElement.querySelector('.quiz-pie');
      const rows = [...quiz.querySelectorAll('.caso')];
      const answers = new Map();
      const updatePie = rationale => {
        if (!pie) return;
        let okCount = 0;
        answers.forEach((v, r) => { if (v === r.dataset.ok) okCount++; });
        const msg = rationale || 'Elige Verde, Amarillo o Rojo en cada caso para evaluar el criterio ético.';
        pie.innerHTML = '<span>' + msg + '</span><span class="quiz-score">Aciertos: ' + okCount + '/' + rows.length + '</span>' +
          '<button type="button" data-quiz-reset>Reiniciar</button>';
        pie.querySelector('[data-quiz-reset]').addEventListener('click', () => {
          answers.clear();
          rows.forEach(r => {
            r.querySelector('output').textContent = '';
            r.querySelectorAll('[data-r]').forEach(x => { x.classList.remove('ok', 'mal'); x.setAttribute('aria-pressed', 'false'); });
          });
          updatePie('');
        });
      };
      rows.forEach(row => {
        row.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
          const val = b.dataset.v, ok = row.dataset.ok;
          answers.set(row, val);
          row.querySelectorAll('[data-r]').forEach(x => {
            const active = x === b;
            x.setAttribute('aria-pressed', String(active));
            x.classList.toggle('ok', active && val === ok);
            x.classList.toggle('mal', active && val !== ok);
          });
          row.querySelector('output').textContent = val === ok ? '✓ Correcto' : '✗ Es ' + ok;
          updatePie(row.dataset.exp || '');
        }));
      });
      updatePie('');
    });

    // Diap. 26: Plantilla de prompt con presets, ventana temporal y botón copiar
    document.querySelectorAll('.prompt').forEach(wrap => {
      const hoja = wrap.querySelector('.hoja');
      const inputs = [...wrap.querySelectorAll('input')];
      const syncInputs = () => {
        inputs.forEach(i => {
          wrap.querySelectorAll('[data-campo="' + i.name + '"]').forEach(s => { s.textContent = i.value || '[' + i.name + ']'; });
        });
      };
      inputs.forEach(i => {
        i.addEventListener('input', syncInputs);
        i.addEventListener('keydown', e => e.stopPropagation());
      });
      wrap.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
        const [ind, nic] = b.dataset.preset.split('|');
        const inInd = wrap.querySelector('input[name="industria"]');
        const inNic = wrap.querySelector('input[name="nicho"]');
        if (inInd) inInd.value = ind;
        if (inNic) inNic.value = nic;
        syncInputs();
      }));
      wrap.querySelectorAll('[data-ventana]').forEach(b => b.addEventListener('click', () => {
        wrap.querySelectorAll('[data-ventana]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        wrap.querySelectorAll('[data-campo="ventana"]').forEach(s => { s.textContent = b.dataset.ventana + ' días'; });
      }));
      const copyBtn = wrap.querySelector('[data-copy-prompt]');
      if (copyBtn && hoja) {
        copyBtn.addEventListener('click', () => {
          const lines = [...hoja.querySelectorAll('p')].map(p => p.textContent.trim()).join('\n');
          copyText(lines, copyBtn);
        });
      }
      const resetBtn = wrap.querySelector('[data-reset-prompt]');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          inputs.forEach(i => { i.value = ''; });
          syncInputs();
          const v90 = wrap.querySelector('[data-ventana="90"]');
          if (v90) v90.click();
        });
      }
    });

    // Diap. 28: Tabla de brechas editable por clic + recálculo en tiempo real
    document.querySelectorAll('[data-tabla-brechas]').forEach(tbl => {
      const sec = tbl.closest('section');
      const rows = [...tbl.querySelectorAll('tr')].slice(1);
      const initial = rows.map(r => [...r.cells].slice(1, 3).map(c => c.textContent.trim()));
      const LEVELS = ['Ninguno', 'Superficial', 'Profundo'];
      const resumen = sec.querySelector('.brecha-resumen');
      const clsFor = lvl => lvl === 'Profundo' ? 'nivel-profundo' : lvl === 'Superficial' ? 'nivel-superficial' : 'nivel-ninguno';

      function recalc() {
        let gaps = 0;
        rows.forEach(r => {
          const a = r.cells[1].dataset.nivel;
          const b = r.cells[2].dataset.nivel;
          const isGap = a !== 'Profundo' && b !== 'Profundo';
          r.classList.toggle('brecha', isGap);
          if (isGap) {
            gaps++;
            r.cells[3].textContent = 'Sí';
          } else if (a === 'Profundo' && b === 'Profundo') {
            r.cells[3].textContent = 'No: A y B cubren';
          } else {
            r.cells[3].textContent = a === 'Profundo' ? 'No: A ya lo cubre' : 'No: B ya lo cubre';
          }
        });
        if (resumen) resumen.textContent = 'Brechas detectadas: ' + gaps + ' de ' + rows.length;
      }

      rows.forEach((r, ri) => {
        [1, 2].forEach(ci => {
          const td = r.cells[ci];
          const val = initial[ri][ci - 1];
          td.dataset.nivel = val;
          td.innerHTML = '<button type="button" class="celda-nivel ' + clsFor(val) + '">' + val + '</button>';
          td.querySelector('button').addEventListener('click', e => {
            const cur = td.dataset.nivel;
            const next = LEVELS[(LEVELS.indexOf(cur) + 1) % LEVELS.length];
            td.dataset.nivel = next;
            const bt = e.currentTarget;
            bt.textContent = next;
            bt.className = 'celda-nivel ' + clsFor(next);
            recalc();
          });
        });
      });

      const hlBtn = sec.querySelector('[data-brechas]');
      if (hlBtn) {
        hlBtn.addEventListener('click', () => {
          hlBtn.setAttribute('aria-pressed', String(sec.classList.toggle('ver-brechas')));
        });
      }
      const rstBtn = sec.querySelector('[data-reset-brechas]');
      if (rstBtn) {
        rstBtn.addEventListener('click', () => {
          rows.forEach((r, ri) => [1, 2].forEach(ci => {
            const val = initial[ri][ci - 1];
            const td = r.cells[ci];
            td.dataset.nivel = val;
            const bt = td.querySelector('button');
            bt.textContent = val;
            bt.className = 'celda-nivel ' + clsFor(val);
          }));
          recalc();
        });
      }
      recalc();
    });
  }

  // Nuevas interacciones pedagógicas
  function initExtras() {
    // Diap. 3: Cifras auditables
    const CIFRAS_META = [
      { pct: '86.4%', fuente: 'HubSpot (2026), State of Marketing Report · Muestra: 1,500+ profesionales de marketing (abr. 2026).' },
      { pct: '74%', fuente: 'Ahrefs (19 may. 2025) · Estudio de 900,000 páginas web nuevas en inglés.' },
      { pct: '49%', fuente: 'Gartner (mar. 2026, vía Enrich Labs) · Encuesta a 307 consumidores de EE. UU.' }
    ];
    document.querySelectorAll('.cards.cifras[data-cifras] .card').forEach((card, i) => {
      const m = CIFRAS_META[i];
      if (!m) return;
      card.setAttribute('data-cifra', '');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-expanded', PRINT ? 'true' : 'false');
      card.insertAdjacentHTML('beforeend',
        '<div class="cifra-barra" style="--pct:' + m.pct + '"><i></i></div>' +
        '<span class="cifra-hint"><i class="fa-solid fa-magnifying-glass"></i> Ver fuente primaria</span>' +
        '<div class="cifra-fuente">' + m.fuente + '</div>');
      const toggle = () => {
        const open = card.getAttribute('aria-expanded') !== 'true';
        card.setAttribute('aria-expanded', String(open));
      };
      card.addEventListener('click', toggle);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
    });

    // Diap. 4: Índice navegable
    document.querySelectorAll('ol.indice[data-indice]').forEach(ol => {
      ol.querySelectorAll('li').forEach((li, k) => {
        li.classList.add('indice-btn');
        li.setAttribute('role', 'button');
        li.setAttribute('tabindex', '0');
        const go = () => Reveal.slide(k + 1, 0);
        li.addEventListener('click', go);
        li.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
      });
      ol.insertAdjacentHTML('afterend', '<p class="indice-meta">Duración total estimada: 120 min · Haz clic en cualquier bloque para saltar directo.</p>');
    });

    // Diap. 9: Simulador «Sin web»
    document.querySelectorAll('[data-demo="sin-web"]').forEach(box => {
      const sec = box.closest('section');
      const cards = sec ? [...sec.querySelectorAll('.card')] : [];
      const FLAGS = [
        { label: 'Sin fecha', txt: 'No indica de qué año ni trimestre provienen los datos.', hl: 'en los últimos meses' },
        { label: 'Moda vieja', txt: 'Cita el reto Dalgona (2020–2022) como si fuera novedad vigente.', hl: 'café Dalgona casero' },
        { label: 'Sin enlace', txt: 'Afirma una cifra sin fuente primaria ni enlace auditable.', hl: 'el 65 % de los jóvenes' }
      ];
      box.innerHTML = '<div class="demo-cab"><strong>Ejemplo simulado (LLM sin conexión):</strong>' +
        '<div class="demo-controles">' + FLAGS.map((f, i) => btn('<i class="fa-solid fa-triangle-exclamation"></i> ' + f.label, 'data-flag="' + i + '"')).join('') + '</div></div>' +
        '<p class="demo-texto">«Las tendencias clave <span data-hl="0">en los últimos meses</span> son el <span data-hl="1">café Dalgona casero</span>, elegido por <span data-hl="2">el 65 % de los jóvenes</span>.»</p>' +
        '<p class="demo-nota" aria-live="polite">Haz clic en cada alerta para detectar por qué una respuesta fluida puede engañar.</p>';
      const noteEl = box.querySelector('.demo-nota');
      const spans = [...box.querySelectorAll('[data-hl]')];
      box.querySelectorAll('[data-flag]').forEach(b => b.addEventListener('click', () => {
        const idx = +b.dataset.flag;
        box.querySelectorAll('[data-flag]').forEach((x, j) => x.setAttribute('aria-pressed', String(j === idx)));
        spans.forEach((sp, j) => { sp.innerHTML = j === idx ? '<mark class="bandera-hl">' + FLAGS[j].hl + '</mark>' : FLAGS[j].hl; });
        noteEl.textContent = 'Alerta ' + (idx + 1) + ': ' + FLAGS[idx].txt;
        cards.forEach((c, j) => c.classList.toggle('paso-activo', j === 3 || j === 2));
      }));
    });

    // Diap. 10: Inspector de auditoría (4 pasos)
    document.querySelectorAll('[data-demo="auditoria"]').forEach(box => {
      const sec = box.closest('section');
      const cards = sec ? [...sec.querySelectorAll('.card')] : [];
      const STEPS = [
        { k: '1. Afirmación', texto: 'La IA propone: «El 74 % de páginas nuevas en inglés ya incluye contenido generado por IA».', nota: 'Nunca aceptes el dato solo porque suena verosímil.' },
        { k: '2. Enlace', texto: 'Enlace citado: ahrefs.com/blog/what-percentage-of-new-content-is-ai-generated', nota: 'Comprueba que la URL exista, cargue y pertenezca a una fuente reconocible.' },
        { k: '3. Fuente primaria', texto: 'Extracto original (Ahrefs, 19 may. 2025): estudio sobre 900,000 páginas nuevas analizadas en abril de 2025.', nota: 'Verifica cifra, muestra, idioma (inglés) y fecha exacta.' },
        { k: '4. Auditoría', texto: 'Veredicto registrado: ✓ Aprobada con matiz («páginas en inglés, abril 2025»).', nota: 'Solo tras este paso el dato entra en tu estrategia de contenido.' }
      ];
      box.innerHTML = '<div class="demo-cab"><strong>Recorrido de auditoría (clic en pasos o tarjetas):</strong>' +
        '<div class="demo-controles">' + STEPS.map((s, i) => btn(s.k, 'data-aud="' + i + '"')).join('') + '</div></div>' +
        '<p class="demo-texto" aria-live="polite"></p><p class="demo-nota"></p>';
      const txtEl = box.querySelector('.demo-texto'), noteEl = box.querySelector('.demo-nota');
      const setStep = idx => {
        box.querySelectorAll('[data-aud]').forEach((b, j) => b.setAttribute('aria-pressed', String(j === idx)));
        cards.forEach((c, j) => c.classList.toggle('paso-activo', j === idx));
        txtEl.textContent = STEPS[idx].texto;
        noteEl.textContent = STEPS[idx].nota;
      };
      box.querySelectorAll('[data-aud]').forEach(b => b.addEventListener('click', () => setStep(+b.dataset.aud)));
      cards.forEach((c, i) => { c.style.cursor = 'pointer'; c.addEventListener('click', () => setStep(i)); });
      setStep(0);
    });

    // Diap. 18: Gráfica de alcance con Chart.js local
    document.querySelectorAll('[data-alcance]').forEach(box => {
      box.innerHTML = '<div class="grafica-top"><strong>Tendencia de búsquedas (12 meses · datos ilustrativos)</strong>' +
        '<div class="grafica-btns">' +
        btn('Comparar las 3', 'data-serie="all" aria-pressed="true"') +
        btn('Crecimiento sostenido', 'data-serie="0" aria-pressed="false"') +
        btn('Pico efímero (2 sem.)', 'data-serie="1" aria-pressed="false"') +
        btn('Moda en declive', 'data-serie="2" aria-pressed="false"') +
        '</div></div><div class="grafica-wrap"><canvas></canvas></div>' +
        '<p class="grafica-nota" aria-live="polite">Comparando los 3 patrones de interés en el tiempo.</p>';
      if (typeof Chart === 'undefined') {
        box.querySelector('.grafica-wrap').textContent = 'Chart.js no disponible.';
        return;
      }
      const SERIES = [
        { label: 'Crecimiento sostenido (masa crítica)', data: [18, 22, 27, 34, 41, 48, 56, 63, 70, 76, 81, 86], borderColor: '#0f968a', backgroundColor: 'rgba(15,150,138,0.14)', borderWidth: 4, tension: 0.35, fill: true },
        { label: 'Pico efímero (2 semanas)', data: [12, 14, 13, 94, 20, 15, 13, 12, 11, 12, 11, 10], borderColor: '#ff9f1c', backgroundColor: 'rgba(255,159,28,0.12)', borderWidth: 4, tension: 0.25, fill: false },
        { label: 'Moda en declive', data: [84, 79, 72, 65, 58, 50, 44, 38, 32, 28, 24, 21], borderColor: '#c1121f', backgroundColor: 'rgba(193,18,31,0.1)', borderWidth: 4, borderDash: [8, 6], tension: 0.35, fill: false }
      ];
      const NOTAS = {
        all: 'Comparando los 3 patrones de interés en el tiempo.',
        0: 'Crecimiento sostenido: volumen constante y creciente en varias plataformas — vale la pena invertir.',
        1: 'Pico efímero: explosión viral de 2 semanas que cae casi a cero — alto riesgo de llegar tarde.',
        2: 'Moda en declive: tema que un LLM sin web sigue recomendando desde su fecha de corte.'
      };
      const chart = new Chart(box.querySelector('canvas').getContext('2d'), {
        type: 'line',
        data: { labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'], datasets: SERIES.map(s => Object.assign({}, s)) },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: (PRINT || CALM) ? false : { duration: 450 },
          plugins: {
            legend: { labels: { font: { family: 'Outfit, sans-serif', size: 18, weight: '700' }, color: INK } },
            tooltip: { titleFont: { family: 'Outfit, sans-serif', size: 16 }, bodyFont: { family: 'Outfit, sans-serif', size: 16 } }
          },
          scales: {
            y: { min: 0, max: 100, ticks: { font: { family: 'Outfit, sans-serif', size: 16 }, color: INK }, title: { display: true, text: 'Interés relativo', color: INK, font: { family: 'Outfit, sans-serif', size: 16, weight: '700' } } },
            x: { ticks: { font: { family: 'Outfit, sans-serif', size: 16 }, color: INK } }
          }
        }
      });
      const notaEl = box.querySelector('.grafica-nota');
      box.querySelectorAll('[data-serie]').forEach(b => b.addEventListener('click', () => {
        const v = b.dataset.serie;
        box.querySelectorAll('[data-serie]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        chart.data.datasets.forEach((ds, i) => { ds.hidden = v !== 'all' && String(i) !== v; });
        chart.update();
        notaEl.textContent = NOTAS[v];
      }));
    });

    // Diap. 21: Modo aula (ocultar y revelar resultados fila por fila)
    document.querySelectorAll('[data-tabla-aula]').forEach(tbl => {
      const sec = tbl.closest('section');
      const acciones = sec.querySelector('.acciones');
      if (!acciones) return;
      acciones.innerHTML = btn('<i class="fa-solid fa-eye-slash"></i> Modo aula: ocultar resultados', 'data-ocultar aria-pressed="false"') +
        btn('Revelar todos', 'data-revelar-todo hidden');
      const tog = acciones.querySelector('[data-ocultar]'), all = acciones.querySelector('[data-revelar-todo]');
      const rows = [...tbl.querySelectorAll('tr')].slice(1);
      rows.forEach(r => r.addEventListener('click', () => {
        if (tbl.classList.contains('tabla-oculta')) r.classList.toggle('revelada');
      }));
      tog.addEventListener('click', () => {
        const on = tbl.classList.toggle('tabla-oculta');
        tog.setAttribute('aria-pressed', String(on));
        tog.innerHTML = on
          ? '<i class="fa-solid fa-eye"></i> Mostrar resultados'
          : '<i class="fa-solid fa-eye-slash"></i> Modo aula: ocultar resultados';
        all.hidden = !on;
        rows.forEach(r => r.classList.remove('revelada'));
      });
      all.addEventListener('click', () => rows.forEach(r => r.classList.add('revelada')));
    });

    // Diap. 33: Demo «Anonimizador antes de pegar»
    document.querySelectorAll('[data-anon]').forEach(box => {
      const ORIG = '«Resume las quejas de <span class="tok-pii">María López</span> (<span class="tok-pii">maria@empresa.mx</span>), ventas Q3 <span class="tok-pii">$1.4M</span> y contrato <span class="tok-pii">#8821</span> sobre retrasos en entregas.»';
      const SAFE = '«Resume las quejas de <span class="tok-safe">[CLIENTE_A]</span> (<span class="tok-safe">[CORREO_OMITIDO]</span>), ventas Q3 <span class="tok-safe">[RANGO_VENTAS]</span> y contrato <span class="tok-safe">[ID_CONTRATO]</span> sobre retrasos en entregas.»';
      let anon = PRINT;
      box.innerHTML = '<div class="anon-cab"><strong>Prueba antes de pegar en un LLM público:</strong>' +
        btn('<i class="fa-solid fa-shield-halved"></i> Anonimizar antes de pegar', 'data-anon-btn aria-pressed="false"') + '</div>' +
        '<p class="anon-texto"></p>' +
        '<div class="anon-pie"><span class="anon-estado" aria-live="polite"></span><b>Regla: nunca pegues PII ni cifras internas sin enmascarar.</b></div>';
      const txt = box.querySelector('.anon-texto'), est = box.querySelector('.anon-estado'), b = box.querySelector('[data-anon-btn]');
      const render = () => {
        txt.innerHTML = anon ? SAFE : ORIG;
        b.setAttribute('aria-pressed', String(anon));
        b.innerHTML = anon
          ? '<i class="fa-solid fa-eye"></i> Ver texto original (riesgoso)'
          : '<i class="fa-solid fa-shield-halved"></i> Anonimizar antes de pegar';
        est.textContent = anon ? '✓ 4 datos sensibles protegidos.' : '⚠ 4 datos confidenciales expuestos.';
      };
      b.addEventListener('click', () => { anon = !anon; render(); });
      render();
    });

    // Diap. 36: Selector rápido de veredicto
    document.querySelectorAll('[data-veredicto]').forEach(box => {
      let q5 = 'si', fit = 'alto';
      box.innerHTML = '<div class="veredicto-grupo"><strong>1. ¿Supera las 5 preguntas?</strong><div class="veredicto-btns">' +
        btn('Sí (5/5)', 'data-q5="si" aria-pressed="true"') +
        btn('Falta un dato', 'data-q5="ajuste" aria-pressed="false"') +
        btn('Falla clave', 'data-q5="no" aria-pressed="false"') +
        '</div></div><div class="veredicto-grupo"><strong>2. ¿Encaje con marca e impacto?</strong><div class="veredicto-btns">' +
        btn('Alto', 'data-fit="alto" aria-pressed="true"') +
        btn('Bajo', 'data-fit="bajo" aria-pressed="false"') +
        '</div></div><div class="veredicto-res" aria-live="polite"></div>';
      const res = box.querySelector('.veredicto-res');
      const update = () => {
        if (q5 === 'no' || fit === 'bajo') {
          res.className = 'veredicto-res v-rechazada';
          res.innerHTML = '<h4><i class="fa-solid fa-xmark"></i> Rechazada</h4><p>' +
            (q5 === 'no' ? 'Sin respaldo factual no entra al plan.' : 'Bajo encaje o impacto comercial insuficiente.') + '</p>';
        } else if (q5 === 'ajuste') {
          res.className = 'veredicto-res v-ajuste';
          res.innerHTML = '<h4><i class="fa-solid fa-wrench"></i> Requiere ajuste</h4><p>Busca la fuente primaria o acota el enfoque antes de producir.</p>';
        } else {
          res.className = 'veredicto-res v-apta';
          res.innerHTML = '<h4><i class="fa-solid fa-check"></i> Verificada y apta</h4><p>Lista para entrar al calendario editorial.</p>';
        }
      };
      box.querySelectorAll('[data-q5]').forEach(b => b.addEventListener('click', () => {
        q5 = b.dataset.q5;
        box.querySelectorAll('[data-q5]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        update();
      }));
      box.querySelectorAll('[data-fit]').forEach(b => b.addEventListener('click', () => {
        fit = b.dataset.fit;
        box.querySelectorAll('[data-fit]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        update();
      }));
      update();
    });

    // Diap. 38: Checklist interactivo de entregables
    document.querySelectorAll('.cards[data-entregables]').forEach(wrap => {
      const sec = wrap.closest('section');
      const cards = [...wrap.querySelectorAll('.card')];
      const prog = sec.querySelector('.taller-progreso');
      const updateProg = () => {
        const done = cards.filter(c => c.classList.contains('entregable-ok')).length;
        if (prog) prog.textContent = 'Entregables completados en el aula: ' + done + ' de ' + cards.length;
      };
      cards.forEach(c => {
        c.setAttribute('role', 'button');
        c.setAttribute('tabindex', '0');
        c.setAttribute('aria-pressed', 'false');
        c.insertAdjacentHTML('beforeend', '<span class="entregable-estado"><i class="fa-regular fa-square"></i> Pendiente (clic para marcar)</span>');
        const toggle = () => {
          const on = c.classList.toggle('entregable-ok');
          c.setAttribute('aria-pressed', String(on));
          c.querySelector('.entregable-estado').innerHTML = on
            ? '<i class="fa-solid fa-square-check"></i> Listo'
            : '<i class="fa-regular fa-square"></i> Pendiente (clic para marcar)';
          updateProg();
        };
        c.addEventListener('click', toggle);
        c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      });
      updateProg();
    });

    // Diaps. 11, 22, 39 y 40: Temporizador 5:00 sincronizado + prompt copiable + auditor en vivo (diap. 22)
    document.querySelectorAll('[data-fases]').forEach(host => {
      const sec = host.closest('section');
      const cards = [...sec.querySelectorAll('.cards .card')];
      const durs = host.dataset.fases.split(',').map(Number);
      const total = durs.reduce((a, b) => a + b, 0);
      const promptTxt = host.dataset.prompt || '';
      let elapsed = 0, iv = null;

      host.classList.add('timer-bar');
      host.innerHTML = '<div class="timer-reloj" aria-live="off">05:00</div>' +
        '<div class="timer-info"><div class="timer-fase" aria-live="polite">Listo para iniciar (5 min totales)</div>' +
        '<div class="timer-pista"><b></b></div></div>' +
        '<div class="timer-btns">' +
        btn('<i class="fa-solid fa-play"></i> Iniciar', 'data-t="toggle" aria-pressed="false"') +
        btn('Reiniciar', 'data-t="reset"') +
        (promptTxt ? btn('<i class="fa-regular fa-copy"></i> Copiar prompt', 'data-t="copy"') : '') +
        '</div>';

      const reloj = host.querySelector('.timer-reloj');
      const faseEl = host.querySelector('.timer-fase');
      const pista = host.querySelector('.timer-pista b');
      const tog = host.querySelector('[data-t="toggle"]');

      function currentPhase(el) {
        let acc = 0;
        for (let i = 0; i < durs.length; i++) {
          acc += durs[i];
          if (el < acc) return i;
        }
        return durs.length - 1;
      }

      function fmt(s) {
        const m = Math.floor(s / 60), r = s % 60;
        return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
      }

      function render() {
        const rem = Math.max(0, total - elapsed);
        reloj.textContent = fmt(rem);
        pista.style.width = Math.min(100, (elapsed / total) * 100) + '%';
        if (elapsed === 0) {
          cards.forEach(c => c.classList.remove('fase-activa'));
          faseEl.textContent = 'Listo para iniciar (5 min totales)';
        } else if (rem === 0) {
          cards.forEach(c => c.classList.remove('fase-activa'));
          faseEl.textContent = '¡Tiempo cumplido! Momento de compartir hallazgos.';
        } else {
          const p = currentPhase(elapsed);
          cards.forEach((c, i) => c.classList.toggle('fase-activa', i === p));
          const titulo = cards[p] && cards[p].querySelector('h3') ? cards[p].querySelector('h3').textContent : 'Paso ' + (p + 1);
          faseEl.textContent = 'Fase ' + (p + 1) + '/' + durs.length + ': ' + titulo;
        }
      }

      function stop() {
        clearInterval(iv); iv = null;
        tog.setAttribute('aria-pressed', 'false');
        tog.innerHTML = '<i class="fa-solid fa-play"></i> ' + (elapsed > 0 && elapsed < total ? 'Reanudar' : 'Iniciar');
      }

      tog.addEventListener('click', () => {
        if (iv) return stop();
        if (elapsed >= total) elapsed = 0;
        tog.setAttribute('aria-pressed', 'true');
        tog.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar';
        render();
        iv = setInterval(() => {
          if (!slideHas(host)) return stop();
          elapsed++;
          render();
          if (elapsed >= total) stop();
        }, 1000);
      });
      host.querySelector('[data-t="reset"]').addEventListener('click', () => { stop(); elapsed = 0; render(); });
      const copyBtn = host.querySelector('[data-t="copy"]');
      if (copyBtn) copyBtn.addEventListener('click', () => copyText(promptTxt, copyBtn));
      Reveal.on('slidechanged', () => { if (iv && !slideHas(host)) stop(); });
      render();
    });

    // Diap. 22: Auditor en vivo de las 5 preguntas para la pareja voluntaria
    document.querySelectorAll('[data-audit-vivo]').forEach(box => {
      const NAMES = ['1. Exactitud', '2. Atribución', '3. Actualidad', '4. Alcance', '5. Adecuación'];
      const states = [true, true, true, true, true];
      box.innerHTML = '<strong>Auditar caso en vivo:</strong><div class="audit-filtros">' +
        NAMES.map((n, i) => btn('✓ ' + n, 'class="ok" data-af="' + i + '"')).join('') +
        '</div><span class="audit-badge v-apta" aria-live="polite">Verificada y apta</span>';
      const badge = box.querySelector('.audit-badge');
      const update = () => {
        const fails = states.filter(s => !s).length;
        if (fails === 0) {
          badge.className = 'audit-badge v-apta';
          badge.textContent = '✓ Verificada y apta (5/5)';
        } else if (fails === 1 && !states[3]) {
          badge.className = 'audit-badge v-ajuste';
          badge.textContent = '⚠ Requiere ajuste (falta alcance)';
        } else {
          badge.className = 'audit-badge v-rechazada';
          badge.textContent = '✗ Rechazada (' + fails + ' fallo' + (fails > 1 ? 's' : '') + ')';
        }
      };
      box.querySelectorAll('[data-af]').forEach(b => b.addEventListener('click', () => {
        const i = +b.dataset.af;
        states[i] = !states[i];
        b.className = states[i] ? 'ok' : 'mal';
        b.textContent = (states[i] ? '✓ ' : '✗ ') + NAMES[i];
        update();
      }));
      update();
    });
  }

  // Protección global de foco y atajos dentro de .slides
  document.addEventListener('pointerup', e => {
    const b = e.target.closest('.slides button');
    if (b) setTimeout(() => b.blur(), 0);
  });
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('.slides input, .slides textarea, .slides select')) {
      e.stopImmediatePropagation();
    }
  }, true);

  initWidgets();
  initExtras();

  const scenes = { libro, embudo, matriz, clusters, ciclo };
  window.ANYTHING_CONFIG = [{
    className: 'escena3d',
    defaults: {},
    initialize: box => document.fonts.load('700 64px Outfit').finally(() => scenes[box.dataset.escena](box))
  }];
})();
