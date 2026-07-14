/* ============================================================================
   main.js — scroll por secciones, nav de progreso, reveals, topbar, tweaks.
   Basado en eventos de scroll + getBoundingClientRect (robusto en cualquier
   entorno; IntersectionObserver no es fiable dentro de iframes escalados).
   Respeta prefers-reduced-motion.
   ============================================================================ */
(function () {
  "use strict";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sections = Array.from(document.querySelectorAll(".panel"));

  /* ---------- 1. Nav de progreso ---------- */
  const nav = document.querySelector(".progress-nav");
  // arcoíris del logo: rojo (arriba) → naranja → amarillo → verde → cian → azul (abajo)
  const RAINBOW = [[238,62,37], [247,148,30], [255,217,19], [31,157,99], [81,196,240], [37,99,235]];
  function navColor(t) {
    t = Math.max(0, Math.min(1, t)) * (RAINBOW.length - 1);
    const i = Math.floor(t), f = t - i, a = RAINBOW[i], b = RAINBOW[Math.min(RAINBOW.length - 1, i + 1)];
    return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`;
  }
  sections.forEach((s, i) => {
    const b = document.createElement("button");
    b.setAttribute("data-label", s.dataset.label || ("0" + (i + 1)).slice(-2));
    b.setAttribute("aria-label", "Ir a " + (s.dataset.label || s.dataset.flow));
    b.style.setProperty("--dot", navColor(i / Math.max(1, sections.length - 1)));
    b.addEventListener("click", () => {
      if (window.__deckGo) window.__deckGo(i);
      else s.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    });
    nav.appendChild(b);
  });
  const dots = Array.from(nav.children);
  let activeIdx = -1;
  function setActive(i) {
    if (i === activeIdx) return;
    activeIdx = i;
    dots.forEach((d, j) => d.classList.toggle("active", i === j));
  }

  /* ---------- 2. Elementos animables ---------- */
  const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
  const counters = Array.from(document.querySelectorAll("[data-count]")).map(el => {
    const target = parseFloat(el.dataset.count), dec = el.dataset.dec ? parseInt(el.dataset.dec) : 0;
    el.textContent = target.toFixed(dec) + (el.dataset.suffix || ""); // fallback visible si el tiempo se congela
    return { el, done: false };
  });
  const sectionState = sections.map(() => false); // ¿activa para el conductor?

  /* ---------- 3. Reveals escalonados (transición CSS, no WAAPI) ---------- */
  const topbar = document.querySelector(".topbar");
  // El motor deck sólo se activa si hay sitio y no se pide reducir movimiento.
  const DECK = !REDUCED && window.innerHeight >= 500;

  const revealedSections = new WeakSet();
  function revealSection(sec, animate) {
    if (revealedSections.has(sec)) return;
    revealedSections.add(sec);
    // Sólo animamos cuando el reloj está vivo (tras interacción del usuario).
    // El estado base es visible, así que sin animación el contenido se ve igual.
    if (DECK && animate && !REDUCED) {
      sec.querySelectorAll("[data-reveal]").forEach((el) => {
        if (!el.animate) return;
        const d = el.dataset.delay != null ? parseInt(el.dataset.delay) : 0;
        const anim = el.animate(
          [{ opacity: 0, transform: "translateY(26px)" }, { opacity: 1, transform: "none" }],
          { duration: 850, delay: d * 90, easing: "cubic-bezier(.16,1,.3,1)", fill: "none" }
        );
        // garantía: si el reloj se congela (captura/segundo plano), cancela la
        // animación tras su duración → el elemento vuelve al estado base VISIBLE.
        setTimeout(() => { try { if (anim.playState !== "finished") anim.cancel(); } catch (e) {} }, 850 + d * 90 + 400);
      });
    }
    sec.querySelectorAll("[data-count]").forEach(runCounter);
  }

  function runCounter(el) {
    if (el.__counted) return; el.__counted = true;
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    const dec = el.dataset.dec ? parseInt(el.dataset.dec) : 0;
    const final = target.toFixed(dec) + suffix;
    if (REDUCED) { el.textContent = final; return; }
    const t0 = performance.now(), dur = 1300;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = (target * e).toFixed(dec) + suffix;
      if (k < 1) requestAnimationFrame(step); else el.textContent = final;
    })(performance.now());
  }

  /* ---------- 4. Conductor: activa la sección actual y sus vecinas ---------- */
  function updateFlow(i) {
    if (!window.__conductor) return;
    sections.forEach((s, j) => {
      (Math.abs(j - i) <= 1)
        ? window.__conductor.activate(s)
        : window.__conductor.deactivate(s);
    });
  }

  /* ============================================================================
     5. MOTOR DECK — una sección por pantalla; la rueda / flechas / swipe saltan
        a la siguiente con un desplazamiento eased propio (sin snap nativo).
     ========================================================================== */
  let current = 0;
  let animating = false;
  let gestureLock = 0;

  function nearestIndex() {
    const mid = window.scrollY + window.innerHeight / 2;
    let best = 0, bd = Infinity;
    sections.forEach((s, i) => {
      const c = s.offsetTop + s.offsetHeight / 2;
      const d = Math.abs(c - mid);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function scrollAnim(targetY, dur, done) {
    const startY = window.scrollY;
    const dist = targetY - startY;
    if (Math.abs(dist) < 2) { window.scrollTo(0, targetY); done && done(); return; }
    const t0 = performance.now();
    animating = true;
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      window.scrollTo(0, targetY); animating = false; done && done();
    };
    (function frame() {
      if (finished) return;
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic
      window.scrollTo(0, startY + dist * e);
      if (k < 1) requestAnimationFrame(frame);
      else finish();
    })();
    setTimeout(finish, dur + 300); // garantía si rAF está throttleado (captura)
  }

  function goTo(i, instant) {
    i = Math.max(0, Math.min(sections.length - 1, i));
    current = i;
    setActive(i);
    revealSection(sections[i], true);
    updateFlow(i);
    if (window.__conductor && window.__conductor.enter) window.__conductor.enter(sections[i]);
    const y = sections[i].offsetTop;
    if (instant || REDUCED) window.scrollTo(0, y);
    else scrollAnim(y, 720);
    if (history.replaceState) { try { history.replaceState(null, "", "#" + sections[i].id); } catch (e) {} }
  }
  window.__deckGo = goTo;

  /* rueda — estricto: cada gesto salta una sección completa (sin scroll interno) */
  addEventListener("wheel", (e) => {
    if (!DECK) return;
    e.preventDefault();
    const now = performance.now();
    if (animating || now < gestureLock) return;
    if (Math.abs(e.deltaY) < 4) return;
    const next = current + (e.deltaY > 0 ? 1 : -1);
    if (next < 0 || next >= sections.length) return;
    gestureLock = now + 820;
    goTo(next);
  }, { passive: false });

  /* táctil — estricto: un swipe = una sección */
  let touchY = null;
  addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!DECK || touchY == null) return;
    e.preventDefault();
    if (animating) return;
    const dy = touchY - e.touches[0].clientY;        // >0 = swipe hacia arriba (avanzar)
    if (Math.abs(dy) > 36) {
      const next = current + (dy > 0 ? 1 : -1);
      touchY = null;
      if (next >= 0 && next < sections.length) goTo(next);
    }
  }, { passive: false });
  addEventListener("touchend", () => { touchY = null; }, { passive: true });

  /* teclado (flechas / AvPág / espacio / inicio / fin) — estricto */
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || (e.target.closest && e.target.closest("#tweaks"))) return;
    const now = performance.now();
    if (now < gestureLock) { if (e.key.indexOf("Arrow") === 0 || e.key === "PageDown" || e.key === "PageUp" || e.key === " ") e.preventDefault(); return; }
    const step = (dir) => { gestureLock = now + 820; goTo(current + dir); };
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) { e.preventDefault(); step(-1); }
    else if (e.key === "Home") { e.preventDefault(); gestureLock = now + 820; goTo(0); }
    else if (e.key === "End") { e.preventDefault(); gestureLock = now + 820; goTo(sections.length - 1); }
  });

  /* topbar + sincronización si el usuario arrastra la barra de scroll */
  let st = false;
  addEventListener("scroll", () => {
    if (st) return; st = true;
    requestAnimationFrame(() => {
      st = false;
      topbar.classList.toggle("scrolled", window.scrollY > 40);
      if (!animating) {
        const i = nearestIndex();
        if (i !== current) { current = i; setActive(i); revealSection(sections[i], true); updateFlow(i); }
      }
    });
  }, { passive: true });

  /* realinear a la sección actual tras un resize real */
  let lw = innerWidth, rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const widthChange = innerWidth !== lw; lw = innerWidth;
      if (DECK && !animating) window.scrollTo(0, sections[current].offsetTop);
    }, 200);
  });

  /* ---------- vídeos: bucle, silenciados, como gif ---------- */
  document.querySelectorAll(".video-slot video").forEach((v) => {
    const src = v.dataset.src;
    if (!src) return;
    v.muted = true; v.loop = true; v.playsInline = true;
    v.addEventListener("loadeddata", () => { v.classList.add("ready"); if (!REDUCED) v.play().catch(() => {}); });
    v.addEventListener("canplay", () => { if (!REDUCED) v.play().catch(() => {}); });
    v.src = src;
    v.load();
  });

  /* ---------- arranque ---------- */
  function init() {
    if (DECK) {
      document.documentElement.classList.add("deck-on"); // desactiva snap nativo
      let start = 0;
      if (location.hash) {
        const t = sections.findIndex((s) => "#" + s.id === location.hash);
        if (t >= 0) start = t;
      } else { start = nearestIndex(); }
      current = start;
      setActive(start);
      window.scrollTo(0, sections[start].offsetTop);
      revealSection(sections[start], false); // 1ª sección: instantánea y visible (segura para captura)
      updateFlow(start);
    } else {
      sections.forEach((s) => revealSection(s, false));
      updateFlow(nearestIndex());
    }
    topbar.classList.toggle("scrolled", window.scrollY > 40);
  }

  init();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => updateFlow(current));
  addEventListener("load", () => updateFlow(current));

  /* ============================================================================
     4. TWEAKS (vanilla, protocolo del host)
     ========================================================================== */
  const STORE = "gara-tweaks";
  const DEFAULTS = { type: "grotesk" };
  let state = Object.assign({}, DEFAULTS);
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (e) {}

  const TYPE_OPTS = [
    { id: "grotesk", t1: "Técnica", t2: "Space Grotesk · Inter Tight" },
    { id: "editorial", t1: "Editorial", t2: "Newsreader · Inter Tight" },
    { id: "hanken", t1: "Geométrica", t2: "Hanken Grotesk" },
  ];

  function apply() {
    if (state.type === "grotesk") document.documentElement.removeAttribute("data-type");
    else document.documentElement.setAttribute("data-type", state.type);
    panel.querySelectorAll(".tk-opt").forEach(o => o.classList.toggle("sel", o.dataset.val === state.type));
    if (window.__conductor) setTimeout(() => window.__conductor.rebuild && window.__conductor.rebuild(), 60);
  }
  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
    try { window.parent.postMessage({ type: "__edit_mode_set_keys", edits: state }, "*"); } catch (e) {}
  }

  const panel = document.createElement("div");
  panel.id = "tweaks";
  panel.innerHTML =
    '<div class="tk-head"><b>Tweaks</b><button class="tk-close" aria-label="Cerrar">✕</button></div>' +
    '<div class="tk-body">' +
      '<div class="tk-label">Tipografía</div>' +
      '<div class="tk-seg">' +
      TYPE_OPTS.map(o => `<button class="tk-opt" data-val="${o.id}"><span class="t1">${o.t1}</span><span class="t2">${o.t2}</span></button>`).join("") +
      '</div>' +
    '</div>';
  document.body.appendChild(panel);

  panel.querySelectorAll(".tk-opt").forEach(o => o.addEventListener("click", () => {
    state.type = o.dataset.val; apply(); persist();
  }));
  panel.querySelector(".tk-close").addEventListener("click", () => {
    panel.classList.remove("open");
    try { window.parent.postMessage({ type: "__edit_mode_dismissed" }, "*"); } catch (e) {}
  });

  addEventListener("message", (e) => {
    const t = e && e.data && e.data.type;
    if (t === "__activate_edit_mode") panel.classList.add("open");
    else if (t === "__deactivate_edit_mode") panel.classList.remove("open");
  });
  try { window.parent.postMessage({ type: "__edit_mode_available" }, "*"); } catch (e) {}

  apply();
})();
