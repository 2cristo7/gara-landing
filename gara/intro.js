/* ============================================================================
   intro.js — Construye el wordmark GARA en el hero y muestra una portada
   animada (~2s) que dibuja el logotipo y se desvanece para revelar el hero.
   Capture-safe: la portada se auto-retira por setTimeout y es saltable.
   ============================================================================ */
(function () {
  "use strict";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function init() {
    const heroHost = document.querySelector(".hero h1.wordmark");
    if (heroHost && window.GaraWordmark) {
      window.GaraWordmark.build(heroHost, { animate: false });
    }
    if (REDUCED) return;
    try { if (sessionStorage.getItem("gara-intro")) return; sessionStorage.setItem("gara-intro", "1"); } catch (e) {}
    if (!window.GaraWordmark) return;

    const ov = document.createElement("div");
    ov.className = "intro";
    const box = document.createElement("div");
    box.className = "intro__mark";
    const cap = document.createElement("div");
    cap.className = "intro__cap mono";
    cap.textContent = "Predicción y análisis de complejos moleculares";
    ov.appendChild(box);
    ov.appendChild(cap);
    document.body.appendChild(ov);
    window.GaraWordmark.build(box, { animate: true });

    let done = false;
    const close = () => {
      if (done) return; done = true;
      ov.classList.add("intro--out");
      setTimeout(() => { if (ov.parentNode) ov.remove(); }, 750);
    };
    setTimeout(close, 2200);
    ov.addEventListener("click", close);
    window.addEventListener("keydown", close, { once: true });
    window.addEventListener("wheel", close, { once: true, passive: true });
    window.addEventListener("touchstart", close, { once: true, passive: true });
  }

  if (document.readyState !== "loading") init();
  else addEventListener("DOMContentLoaded", init);
})();
