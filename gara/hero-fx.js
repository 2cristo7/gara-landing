/* ============================================================================
   hero-fx.js — Vida en la sección Inicio:
   1) residuos (carbonos-α) flotando muy sutiles de fondo;
   2) una secuencia FASTA que se «teclea» y, al completarse, se «pliega» hacia
      la proteína conductora (un pulso que baja por el centro del hero).
   Capture-safe y respeta prefers-reduced-motion.
   ============================================================================ */
(function () {
  "use strict";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function init() {
    const hero = document.querySelector(".hero");
    if (!hero) return;

    const fx = document.createElement("div");
    fx.className = "hero__fx";
    fx.setAttribute("aria-hidden", "true");
    const flow = hero.querySelector(".flow-layer");
    if (flow && flow.nextSibling) hero.insertBefore(fx, flow.nextSibling);
    else hero.insertBefore(fx, hero.firstChild);

    // 1) partículas de residuos
    if (!REDUCED) {
      const cols = ["#0053d6", "#51c4f0", "#ffd913", "#ff7d45", "#1f9d63"];
      for (let i = 0; i < 16; i++) {
        const d = document.createElement("span");
        d.className = "hero__dot";
        const s = 2 + Math.random() * 4.5, dur = 9 + Math.random() * 10;
        d.style.left = (Math.random() * 100).toFixed(1) + "%";
        d.style.top = (Math.random() * 100).toFixed(1) + "%";
        d.style.width = d.style.height = s.toFixed(1) + "px";
        d.style.background = cols[i % cols.length];
        d.style.setProperty("--tx", ((Math.random() * 2 - 1) * 42).toFixed(0) + "px");
        d.style.setProperty("--ty", ((Math.random() * 2 - 1) * 42).toFixed(0) + "px");
        d.style.animationDuration = dur.toFixed(1) + "s";
        d.style.animationDelay = (-Math.random() * dur).toFixed(1) + "s";
        d.style.opacity = (0.1 + Math.random() * 0.18).toFixed(2);
        fx.appendChild(d);
      }
    }

    // 2) FASTA tecleándose — la cabecera permanece SIEMPRE visible; sólo el
    //    cuerpo de la secuencia se regenera/resetea de vez en cuando.
    const header = ">Sequence_1   ";
    const bodies = [
      "MTEITAAMVKELRESTGAGMMDCKNALSETNGDLELAIENMRKSGAIKAAKK",
      "MKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQAPILSRVGDGTQDNLSGAEK",
      "GSHMASMTGGQQMGRGSEFMVKELRESTGAGMMDCKNALSETNGDLELAIEN"
    ];
    const fasta = document.createElement("div");
    fasta.className = "hero__fasta mono";
    fasta.setAttribute("aria-hidden", "true");
    fx.appendChild(fasta);

    if (REDUCED) { fasta.textContent = header + bodies[0]; return; }

    let bi = 0, n = 0, mode = "type"; // type → hold → delete → (siguiente cuerpo)
    function tick() {
      const body = bodies[bi];
      fasta.textContent = header + body.slice(0, n);
      if (mode === "type") {
        if (n < body.length) { n++; setTimeout(tick, 24 + Math.random() * 26); }
        else { mode = "hold"; setTimeout(tick, 4200); }
      } else if (mode === "hold") {
        mode = "delete"; setTimeout(tick, 300);
      } else { // delete (nunca por debajo de la cabecera)
        if (n > 0) { n--; setTimeout(tick, 12 + Math.random() * 10); }
        else { bi = (bi + 1) % bodies.length; mode = "type"; setTimeout(tick, 500); }
      }
    }
    tick();
  }

  if (document.readyState !== "loading") init();
  else addEventListener("DOMContentLoaded", init);
})();
