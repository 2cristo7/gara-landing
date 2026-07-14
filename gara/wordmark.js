/* ============================================================================
   wordmark.js — Logotipo "GARA" con la TIPOGRAFÍA REAL Space Grotesk (SemiBold)
   rellena con el arcoíris del logo (azul → cian → verde → amarillo → naranja →
   rojo). Letras exactas y normales; se mide con getBBox para encuadrar perfecto
   y alinear a la izquierda. Capture-safe (estado base visible).
   API:  window.GaraWordmark.build(hostEl, { animate:true|false })
   ============================================================================ */
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const STOPS = [
    ["0%", "#1463e0"], ["24%", "#34bdf0"], ["46%", "#45c06a"],
    ["66%", "#ffd11a"], ["85%", "#ff8a3d"], ["100%", "#ee3a2a"],
  ];
  let uid = 0;

  function build(host, opts) {
    opts = opts || {};
    host.innerHTML = "";
    const id = "wm" + (uid++);

    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "wm-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "GARA");

    const defs = document.createElementNS(SVG, "defs");
    const grad = document.createElementNS(SVG, "linearGradient");
    grad.setAttribute("id", id);
    grad.setAttribute("gradientUnits", "userSpaceOnUse");
    grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0");
    grad.setAttribute("x2", "300"); grad.setAttribute("y2", "0");
    STOPS.forEach(([o, c]) => {
      const s = document.createElementNS(SVG, "stop");
      s.setAttribute("offset", o); s.setAttribute("stop-color", c);
      grad.appendChild(s);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);

    function mkText(cls) {
      const t = document.createElementNS(SVG, "text");
      t.setAttribute("x", "0"); t.setAttribute("y", "0");
      t.setAttribute("font-family", '"Space Grotesk", system-ui, sans-serif');
      t.setAttribute("font-weight", "600");
      t.setAttribute("font-size", "100");
      t.setAttribute("letter-spacing", "-2");
      t.setAttribute("fill", "url(#" + id + ")");
      t.textContent = "GARA";
      if (cls) t.setAttribute("class", cls);
      return t;
    }
    const halo = mkText("wm-halo");
    const main = mkText("wm-stroke");
    svg.appendChild(halo);
    svg.appendChild(main);
    host.appendChild(svg);

    // Encuadre perfecto: medir y ajustar viewBox + gradiente a la palabra real.
    function fit() {
      let bb;
      try { bb = main.getBBox(); } catch (e) { return; }
      if (!bb || !bb.width) return;
      svg.setAttribute("viewBox", bb.x.toFixed(1) + " " + bb.y.toFixed(1) + " " + bb.width.toFixed(1) + " " + bb.height.toFixed(1));
      grad.setAttribute("x1", bb.x.toFixed(1));
      grad.setAttribute("x2", (bb.x + bb.width).toFixed(1));
    }
    fit();
    // re-medir cuando la fuente termine de cargar (métricas correctas)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fit);
      try { document.fonts.load('600 100px "Space Grotesk"').then(fit); } catch (e) {}
    }
    setTimeout(fit, 300);

    if (opts.animate && main.animate) {
      // barrido izquierda→derecha (fill:'none' → vuelve al estado visible: capture-safe)
      main.animate(
        [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
        { duration: 1000, easing: "cubic-bezier(.4,.6,.2,1)", fill: "none" }
      );
      halo.style.opacity = 0;
      halo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: 500, fill: "forwards" });
      setTimeout(() => { halo.style.opacity = ""; }, 1500);
    }
    return svg;
  }

  window.GaraWordmark = { build };
})();
