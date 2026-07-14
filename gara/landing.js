/* ============================================================================
   GARA — Landing interactions. Vanilla, sin dependencias.
   Todo es mejora progresiva: si algo falla, el contenido sigue visible.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------------------------------------------------------------------------
     1 · Scroll reveals (IntersectionObserver, una sola vez)
     ---------------------------------------------------------------------- */
  (function reveals() {
    var els = document.querySelectorAll("[data-reveal]");
    if (!els.length) return;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }

    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });

    els.forEach(function (el) { io.observe(el); });
  })();

  /* -------------------------------------------------------------------------
     2 · Header: estado "scrolled" (rAF, sin thrashing)
     ---------------------------------------------------------------------- */
  (function header() {
    var head = document.querySelector(".site-header");
    if (!head) return;
    var ticking = false;
    function update() { head.classList.toggle("is-scrolled", window.scrollY > 8); ticking = false; }
    function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
  })();

  /* -------------------------------------------------------------------------
     3 · Navegación móvil (accesible: aria-expanded, Esc, click fuera)
     ---------------------------------------------------------------------- */
  (function mobileNav() {
    var toggle = document.querySelector(".nav-toggle");
    var menu = document.getElementById("mobile-nav");
    if (!toggle || !menu) return;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      if (open) { menu.hidden = false; }
      else { menu.hidden = true; }
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false); toggle.focus();
      }
    });

    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") !== "true") return;
      if (!menu.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });

    // Al ensanchar a escritorio, cierra el panel para no dejar estado colgado.
    window.matchMedia("(min-width: 861px)").addEventListener("change", function (e) {
      if (e.matches) setOpen(false);
    });
  })();

  /* -------------------------------------------------------------------------
     3b · Pausa las animaciones ambientales del hero cuando sale de la vista
     ---------------------------------------------------------------------- */
  (function heroAmbient() {
    var hero = document.querySelector(".hero");
    if (!hero || reduceMotion || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { hero.classList.toggle("is-paused", !entry.isIntersecting); });
    }, { threshold: 0 });
    io.observe(hero);
  })();

  /* -------------------------------------------------------------------------
     4 · Vídeo del hero: carga y reproduce solo cuando está a la vista
     ---------------------------------------------------------------------- */
  (function heroVideo() {
    var video = document.querySelector(".video-slot video[data-src]");
    var badgeDot = document.querySelector(".hero__badge-dot");
    if (!video) return;

    if (reduceMotion) return; // deja el póster fijo; sin auto-reproducción

    function setBadgePaused(paused) {
      if (badgeDot) badgeDot.style.animationPlayState = paused ? "paused" : "running";
    }

    function load() {
      if (video.src) return;
      video.src = video.getAttribute("data-src");
      video.addEventListener("loadeddata", function () { video.classList.add("is-ready"); }, { once: true });
    }

    if (!("IntersectionObserver" in window)) { load(); video.play().catch(function () {}); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { load(); video.play().catch(function () {}); setBadgePaused(false); }
        else { if (!video.paused) video.pause(); setBadgePaused(true); }
      });
    }, { threshold: 0.25 });
    io.observe(video);
  })();

  /* -------------------------------------------------------------------------
     5 · Tarjeta de estado del trabajo — máquina de estados fiel al producto.
     RESOLVING → SUBMITTING → QUEUED → RUNNING → COMPLETED (y reinicia).
     Se pausa cuando no está a la vista (no quema ciclos en segundo plano).
     ---------------------------------------------------------------------- */
  (function statusCard() {
    var card = document.getElementById("sd-card");
    if (!card) return;

    var dot = document.getElementById("sd-dot");
    var label = document.getElementById("sd-label");
    var fill = document.getElementById("sd-fill");
    var track = document.getElementById("sd-track");
    var hint = document.getElementById("sd-hint");
    var det = document.getElementById("sd-detail");

    var STATES = [
      { label: "Buscando",   color: "#60a5fa", progress: 25,  active: true,  running: false, hint: "Buscando en caché local y biblioteca AlphaFold DB…", detail: null },
      { label: "Enviando",   color: "#fbbf24", progress: 33,  active: true,  running: false, hint: "Enviando trabajo al clúster CESGA…", detail: null },
      { label: "En cola",    color: "#fbbf24", progress: 50,  active: true,  running: false, hint: "Trabajo en cola, esperando recursos CESGA…", detail: "Inicio estimado en 4 min" },
      { label: "Ejecutando", color: "#e31e24", progress: 75,  active: true,  running: true,  hint: "Predicción del complejo ejecutándose en CESGA…", detail: "Ejecutando: 00:03:42" },
      { label: "Completado", color: "#22c55e", progress: 100, active: false, running: false, hint: "Predicción completada. La estructura ya está disponible.", detail: null }
    ];
    var DUR = [2000, 1800, 2400, 4300];
    var HOLD = 2200;

    var timer = null;
    var running = false;

    function render(i) {
      var s = STATES[i];
      card.classList.add("sd-swap");
      setTimeout(function () {
        card.style.setProperty("--sd-color", s.color);
        dot.className = "status-card__dot" + (s.active ? " active" : "");
        fill.style.width = s.progress + "%";
        fill.style.background = s.color;
        fill.classList.toggle("running", s.running);
        track.setAttribute("aria-valuenow", s.progress);
        label.textContent = s.label;
        hint.textContent = s.hint;
        if (s.detail) { det.textContent = s.detail; det.hidden = false; } else { det.hidden = true; }
        card.classList.toggle("is-completed", s.label === "Completado");
        card.classList.remove("sd-swap");
      }, 120);
    }

    function schedule(i) {
      clearTimeout(timer);
      if (i < STATES.length - 1) {
        timer = setTimeout(function () { render(i + 1); schedule(i + 1); }, DUR[i]);
      } else {
        timer = setTimeout(function () { render(0); schedule(0); }, HOLD);
      }
    }

    function start() { if (running) return; running = true; card.classList.remove("is-paused"); render(0); schedule(0); }
    function stop() { running = false; clearTimeout(timer); card.classList.add("is-paused"); }

    // Sin animación de ciclo si el usuario prefiere movimiento reducido:
    // mostramos un estado representativo y estático.
    if (reduceMotion) { render(3); return; }

    if (!("IntersectionObserver" in window)) { start(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) start(); else stop(); });
    }, { threshold: 0.35 });
    io.observe(card);
  })();

  /* -------------------------------------------------------------------------
     6 · Diálogo de contacto — abre un formulario que envía el correo a
     pablo.pardo.cotos@rai.usc.es vía FormSubmit (sin backend propio).
     ---------------------------------------------------------------------- */
  (function contact() {
    var dlg = document.getElementById("contact-dialog");
    if (!dlg) return;
    var form = document.getElementById("contact-form");
    var statusEl = document.getElementById("contact-status");
    var submitBtn = form.querySelector(".contact__submit");
    var honey = form.querySelector('[name="_honey"]');
    var openers = document.querySelectorAll("[data-open-contact]");
    var lastFocus = null;
    var ENDPOINT = "https://formsubmit.co/ajax/pablo.pardo.cotos@rai.usc.es";

    function open() {
      lastFocus = document.activeElement;
      // cierra el menú móvil si estuviese abierto
      var toggle = document.querySelector(".nav-toggle");
      if (toggle && toggle.getAttribute("aria-expanded") === "true") toggle.click();
      statusEl.textContent = ""; statusEl.className = "contact__status";
      if (typeof dlg.showModal === "function") dlg.showModal();
      else dlg.setAttribute("open", "");
    }
    function close() { if (dlg.open) dlg.close(); }

    openers.forEach(function (b) { b.addEventListener("click", open); });
    dlg.querySelectorAll("[data-close-contact]").forEach(function (b) { b.addEventListener("click", close); });
    // clic en el backdrop (fuera del panel) cierra
    dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
    // al cerrarse (incluye Esc), devuelve el foco al disparador
    dlg.addEventListener("close", function () { if (lastFocus && lastFocus.focus) lastFocus.focus(); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (honey && honey.value) return;               // trampa antispam
      if (!form.checkValidity()) { form.reportValidity(); return; }

      var original = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Enviando…";
      statusEl.className = "contact__status";
      statusEl.textContent = "Enviando tu solicitud…";

      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Accept": "application/json" },
        body: new FormData(form)
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (res.ok && res.d && (res.d.success === true || res.d.success === "true")) {
            form.reset();
            statusEl.className = "contact__status is-ok";
            statusEl.textContent = "¡Gracias! Hemos recibido tu solicitud. Te responderemos pronto.";
          } else { throw new Error("fail"); }
        })
        .catch(function () {
          statusEl.className = "contact__status is-err";
          statusEl.innerHTML = 'No se pudo enviar. Escríbenos a <a href="mailto:pablo.pardo.cotos@rai.usc.es">pablo.pardo.cotos@rai.usc.es</a>.';
        })
        .then(function () { submitBtn.disabled = false; submitBtn.textContent = original; });
    });
  })();
})();
