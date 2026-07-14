/* ============================================================================
   conductor.js — La cinta-proteína conductora.
   Cada .panel tiene una capa <svg class="flow-layer">. Dibujamos un backbone
   bezier que ENTRA por edge:top y SALE por edge:bottom (opcionalmente atraviesa
   la figura focal de la sección). Al apilarse los paneles, los segmentos forman
   una sola cadena continua. Coloreada con el arcoíris pLDDT (AlphaFold).
   Sin dependencias externas. Respeta prefers-reduced-motion.
   ============================================================================ */
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Paradas de color pLDDT (azul muy alta → naranja muy baja)
  const STOPS = [
    [0.00, [0, 83, 214]],    // very high  #0053d6
    [0.42, [81, 196, 240]],  // high       #51c4f0
    [0.70, [255, 217, 19]],  // low        #ffd913
    [1.00, [255, 125, 69]],  // very low   #ff7d45
  ];
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sampleColor(t) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < STOPS.length; i++) {
      if (t <= STOPS[i][0]) {
        const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i];
        const k = (t - t0) / (t1 - t0 || 1);
        return `rgb(${Math.round(lerp(c0[0], c1[0], k))},${Math.round(lerp(c0[1], c1[1], k))},${Math.round(lerp(c0[2], c1[2], k))})`;
      }
    }
    return "rgb(255,125,69)";
  }

  // Mapa de flujo por sección. `node` = selector de la figura focal a atravesar.
  // through: entra por arriba hacia node.top, sale de node.bottom hacia abajo.
  const FLOWS = {
    inicio:      { lines: [{ from: "top", to: "bottom", curve: .5 }] },
    estructura:  { lines: through(".js-node") },
    barrera:     { lines: through(".js-node") },
    oportunidad: { lines: [{ from: "top", to: { sel: ".js-node", side: "top" }, curve: .35 },
                           { from: { sel: ".js-node", side: "bottom" }, to: "bottom", curve: .5 }] },
    origen:      { lines: [{ from: "top", to: "bottom", curve: .5 }] },
    flujo:       { lines: through(".js-node") },
    modelos:     { lines: through(".js-node") },
    visor:       { lines: through(".js-node") },
    confianza:   { lines: through(".js-node") },
    comparacion: { lines: through(".js-node") },
    vision:      { lines: [{ from: "top", to: "bottom", curve: .42 }] },
    equipo:      { lines: [{ from: "top", to: "bottom", curve: .5, opacity: .5 }] },
  };
  function through(sel) {
    return [
      { from: "top", to: { sel, side: "top" }, curve: .4 },
      { from: { sel, side: "bottom" }, to: "bottom", curve: .5 },
    ];
  }

  function tangent(ref, isFrom) {
    if (ref === "top" || ref === "bottom") return { x: 0, y: 1 };
    if (ref.side === "left") return isFrom ? { x: -1, y: 0 } : { x: 1, y: 0 };
    if (ref.side === "right") return isFrom ? { x: 1, y: 0 } : { x: -1, y: 0 };
    if (ref.side === "top") return isFrom ? { x: 0, y: -1 } : { x: 0, y: 1 };
    return isFrom ? { x: 0, y: 1 } : { x: 0, y: -1 };
  }

  class Flow {
    constructor(section) {
      this.section = section;
      this.svg = section.querySelector(".flow-layer");
      this.defs = (FLOWS[section.dataset.flow] || { lines: [{ from: "top", to: "bottom", curve: .5 }] }).lines;
      this.id = section.dataset.flow;
      this.paths = [];     // {path, glow, beads:[{el,phase,len}]}
      this.drawn = false;
      this.active = false;
    }

    point(ref, w, h) {
      if (ref === "top") return { x: w / 2, y: -6 };
      if (ref === "bottom") return { x: w / 2, y: h + 6 };
      const el = this.section.querySelector(ref.sel);
      if (!el) return { x: w / 2, y: ref.side === "top" ? -6 : h + 6 };
      const r = el.getBoundingClientRect();
      const s = this.section.getBoundingClientRect();
      let x, y;
      if (ref.side === "left" || ref.side === "right") {
        x = (ref.side === "left" ? r.left : r.right) - s.left + (ref.dx || 0);
        y = r.top - s.top + r.height / 2 + (ref.dy || 0);
      } else {
        x = r.left - s.left + r.width / 2 + (ref.dx || 0);
        y = (ref.side === "top" ? r.top - s.top : r.bottom - s.top) + (ref.dy || 0);
      }
      return { x, y };
    }

    bezier(p1, t1, p2, t2, curve) {
      const kv = (p2.y - p1.y) * curve;
      const kh = Math.min(120, Math.max(40, Math.abs(kv) * .6));
      const k1 = t1.x !== 0 ? kh : kv;
      const k2 = t2.x !== 0 ? kh : kv;
      const c1 = { x: p1.x + t1.x * k1, y: p1.y + t1.y * k1 };
      const c2 = { x: p2.x - t2.x * k2, y: p2.y - t2.y * k2 };
      return `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
    }

    build() {
      this.destroy();
      const w = this.section.clientWidth, h = this.section.clientHeight;
      this.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      this.svg.setAttribute("preserveAspectRatio", "none");

      for (const def of this.defs) {
        const p1 = this.point(def.from, w, h);
        const p2 = this.point(def.to, w, h);
        const d = this.bezier(p1, tangent(def.from, true), p2, tangent(def.to, false), def.curve ?? .5);

        // centerline invisible: guía para muestrear la hélice y mover los residuos
        const center = mk(d, "none", 0, "coil-center");
        this.svg.appendChild(center);
        const len = center.getTotalLength();

        const g = document.createElementNS(SVG, "g");
        g.setAttribute("class", "coil");
        this.baseOpacity = def.opacity != null ? def.opacity : 1;
        if (def.opacity != null) g.style.opacity = def.opacity;
        this.buildHelix(g, center, len, w, def.opacity != null ? def.opacity : 1);
        this.svg.appendChild(g);

        const beads = this.spawnBeads(center, len, def.opacity != null ? def.opacity : 1);
        this.paths.push({ g, center, len, beads });
      }
    }

    // Dibuja la cinta enrollada (hélice alfa): muestra de puntos con offset
    // perpendicular cos(θ); dos pasadas (atrás tenue / delante vivo) para dar
    // sensación 3D de cinta que gira. Coloreada con el arcoíris pLDDT.
    buildHelix(g, center, len, w, op) {
      const amp = Math.min(22, Math.max(12, w * 0.016));
      const pitch = 50;                       // px de avance por vuelta
      const step = Math.max(6, len / 130);
      const pts = [];
      for (let s = 0; s <= len; s += step) {
        const P = center.getPointAtLength(s);
        const Q = center.getPointAtLength(Math.min(len, s + 1.5));
        let tx = Q.x - P.x, ty = Q.y - P.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;              // normal
        const th = (s / pitch) * Math.PI * 2;
        const off = Math.cos(th) * amp;
        pts.push({ x: P.x + nx * off, y: P.y + ny * off, depth: Math.sin(th), s });
      }
      [false, true].forEach(front => {        // primero atrás, luego delante (encima)
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const isFront = (a.depth + b.depth) / 2 >= 0;
          if (isFront !== front) continue;
          const col = sampleColor(a.s / len);
          const seg = mk(`M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`, col, isFront ? 7 : 5.5, "coil-seg");
          seg.style.opacity = (isFront ? 0.96 : 0.32) * op;
          g.appendChild(seg);
        }
      });
    }

    spawnBeads(center, len, op) {
      const n = Math.max(2, Math.min(7, Math.round(len / 240)));
      const beads = [];
      for (let i = 0; i < n; i++) {
        const c = document.createElementNS(SVG, "circle");
        c.setAttribute("r", 3.4);
        c.setAttribute("class", "residue");
        c.style.opacity = op;
        const phase = i / n;
        const pt = center.getPointAtLength(len * phase);
        c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
        const col = sampleColor(phase);
        c.setAttribute("fill", col); c.style.color = col;
        this.svg.appendChild(c);
        beads.push({ el: c, phase, path: center, len });
      }
      return beads;
    }

    // Entrada: barrido vertical (efecto "trazado") con WAAPI fill:'none' → vuelve
    // al estado base visible (seguro si la captura congela el tiempo).
    draw() {
      if (this.drawn || REDUCED) return;
      this.drawn = true;
      this.paths.forEach(({ g }, i) => {
        if (!g.animate) return;
        g.animate(
          [{ opacity: 0, clipPath: "inset(0 0 100% 0)" }, { opacity: this.baseOpacity, clipPath: "inset(0 0 0% 0)" }],
          { duration: 1200, delay: i * 160, easing: "cubic-bezier(.3,.7,.2,1)", fill: "none" }
        );
      });
    }

    destroy() { if (this.svg) this.svg.innerHTML = ""; this.paths = []; }
  }

  function mk(d, stroke, w, cls) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d); p.setAttribute("fill", "none");
    p.setAttribute("stroke", stroke); p.setAttribute("stroke-width", w);
    p.setAttribute("stroke-linecap", "round"); p.setAttribute("class", cls);
    return p;
  }

  // ---- bootstrap ----
  const flows = [];
  function buildAll() { flows.forEach(f => f.build()); }

  function init() {
    document.querySelectorAll(".panel[data-flow]").forEach(sec => {
      if (sec.querySelector(".flow-layer")) flows.push(new Flow(sec));
    });
    buildAll();

    // animación de beads (un solo RAF para las secciones activas)
    if (!REDUCED) {
      let last = performance.now();
      function tick(now) {
        const dt = (now - last) / 1000; last = now;
        flows.forEach(f => {
          if (!f.active || !f.drawn) return;
          f.paths.forEach(p => {
            p.beads.forEach(b => {
              b.phase = (b.phase + dt * 0.045) % 1;
              const pt = b.path.getPointAtLength(b.len * b.phase);
              b.el.setAttribute("cx", pt.x); b.el.setAttribute("cy", pt.y);
              const col = sampleColor(b.phase);
              b.el.setAttribute("fill", col); b.el.style.color = col;
            });
          });
        });
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    // expongo hooks para main.js (reveal observer)
    window.__conductor = {
      activate(section) { const f = flows.find(x => x.section === section); if (f) { f.active = true; f.draw(); } },
      deactivate(section) { const f = flows.find(x => x.section === section); if (f) f.active = false; },
      // re-dibuja (pliega) la hélice de una sección cada vez que se entra en ella
      enter(section) {
        const f = flows.find(x => x.section === section);
        if (!f) return;
        f.active = true;
        if (REDUCED) { f.draw(); return; }
        f.paths.forEach(({ g }, i) => {
          if (!g || !g.animate) return;
          g.animate(
            [{ opacity: 0, clipPath: "inset(0 0 100% 0)" }, { opacity: f.baseOpacity != null ? f.baseOpacity : 1, clipPath: "inset(0 0 0% 0)" }],
            { duration: 1150, delay: i * 150, easing: "cubic-bezier(.32,.72,.2,1)", fill: "none" }
          );
        });
        f.drawn = true;
      },
      rebuild() { flows.forEach(f => { f.drawn = true; }); buildAll(); },
    };

    // activar de inmediato las secciones ya visibles (sin esperar a un scroll)
    flows.forEach(f => {
      const r = f.section.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) { f.active = true; f.draw(); }
    });
    dispatchEvent(new Event("scroll"));
  }

  // resize: ignora micro-cambios de altura (barra de direcciones móvil)
  let lw = innerWidth, lh = innerHeight, rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (innerWidth === lw && Math.abs(innerHeight - lh) < 170) return;
      lw = innerWidth; lh = innerHeight;
      flows.forEach(f => { f.drawn = true; }); // tras resize, mantener dibujado
      buildAll();
    }, 220);
  });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(init);
  else addEventListener("load", init);
})();
