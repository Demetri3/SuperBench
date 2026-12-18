// Draw the wire mesh once per size. Only transforms and the light traces move.
// No canvas readback, hardware inspection, or animation loop during timing.
const ns = "http://www.w3.org/2000/svg";
function makeLayer(hero, index) {
  const layer = document.createElement("div");
  layer.className = "terrain terrain-" + index;
  layer.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  const traces = document.createElementNS(ns, "svg");
  traces.setAttribute("preserveAspectRatio", "none");
  layer.append(canvas, traces);
  hero.prepend(layer);
  return { canvas, traces, index };
}

function paintLayer({ canvas, traces, index }, random) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return;
  const small = width < 800;
  const scale = Math.min(2, 2560 / width);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  traces.replaceChildren();
  traces.setAttribute("viewBox", "0 0 " + width + " " + height);
  const h = (height - 24) / 1.2;
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  for (const [pos, color] of [
    [0, "#249aff"],
    [0.19, "#1deafa"],
    [0.46, "#227bff"],
    [0.7, "#406bff"],
    [0.9, "#9962ff"],
    [1, "#3a9cff"],
  ])
    gradient.addColorStop(pos, color);

  function ridge(x, z) {
    const u = x - 0.5;
    return (
      height -
      24 -
      h *
        (0.23 +
          0.42 * (2 * u) ** 2 +
          0.106 * Math.sin(9 * x + z * 3 + index * 3) +
          0.105 * Math.sin(16 * x + 1.4 + z * 4 + index * 3.3) +
          0.05 * Math.cos(24 * x - z * 3) -
          0.45 * z +
          0.14 * index)
    );
  }

  const lines = small ? 24 : 42;
  const cols = Math.ceil(width / 7);
  const mesh = [];
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = gradient;
  for (let i = 0; i <= lines; i++) {
    const z = i / lines;
    const row = [];
    ctx.beginPath();
    for (let j = 0; j <= cols; j++) {
      const x = (width * j) / cols,
        y = ridge(j / cols, z);
      row.push([x, y]);
      ctx.lineTo(x, y);
      if (random() < 0.065) {
        ctx.globalAlpha = 0.3 + random() * 0.65;
        ctx.fillStyle = x < width * 0.5 ? "#85f3ff" : "#bdbdff";
        const r = random() * 1.6 + 0.4;
        ctx.fillRect(x, y, r, r);
      }
    }
    mesh.push(row);
    ctx.globalAlpha = (index ? 0.3 : 0.5) * (1 - z * 0.88);
    ctx.lineWidth = i === 0 ? 1.25 : 0.65;
    ctx.stroke();
    if (
      i === 0 ||
      i === Math.round(lines * 0.28) ||
      i === Math.round(lines * 0.55)
    ) {
      // The streaks follow the exact contours, including after resizing.
      const path = document.createElementNS(ns, "path");
      path.setAttribute(
        "d",
        "M" + row.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L"),
      );
      path.setAttribute("pathLength", "100");
      traces.append(path);
    }
  }
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let j = 1; j < cols; j++) {
    ctx.moveTo(...mesh[0][j]);
    for (let i = 1; i < mesh.length; i++) ctx.lineTo(...mesh[i][j]);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (let i = 0; i <= 20; i++) {
    const x = i / 20,
      y = ridge(x, 0.05),
      r = h * 0.37;
    const glow = ctx.createRadialGradient(x * width, y, 0, x * width, y, r);
    glow.addColorStop(
      0,
      x < 0.36 ? "#0089ec18" : x < 0.71 ? "#1043ca18" : "#5427e418",
    );
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(x * width - r, y - r, 2 * r, 2 * r);
  }
}

function revealSections(enabled) {
  const active = new Set();
  if (!Element.prototype.animate || !window.IntersectionObserver)
    return () => {};
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        // Visible by default, including on deep links and keyboard navigation.
        if (
          !enabled() ||
          boundingClientRect.top < 0 ||
          target.closest(":target") ||
          target.matches(":focus-within")
        )
          continue;
        const stagger = target.matches(".group, .steps li")
          ? Array.from(target.parentElement.children).indexOf(target) * 70
          : 0;
        const effect = target.animate(
          [
            { opacity: 0.12, transform: "translateY(22px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: 560,
            delay: stagger,
            fill: "backwards",
            easing: "cubic-bezier(.2,.72,.22,1)",
          },
        );
        active.add(effect);
        effect.onfinish = effect.oncancel = () => active.delete(effect);
      }
    },
    { rootMargin: "0px 0px -4% 0px" },
  );
  document
    .querySelectorAll(
      ".block > .eyebrow, .block > .row, .block > h2, .block > p, .group, .steps li, .filters, .specs, .assist-panel, #empty-results, .faq > div, .closing > div",
    )
    .forEach((el) => observer.observe(el));
  return () => {
    for (const effect of active) effect.cancel();
  };
}

export function initMotion() {
  const hero = document.querySelector(".hero");
  const stars = document.getElementById("signal");
  const button = document.getElementById("motion-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const layers = [makeLayer(hero, 1), makeLayer(hero, 0)];
  let paused = false,
    busy = false,
    visible = true,
    width,
    height;
  const enabled = () =>
    !paused && !busy && !reduced.matches && !document.hidden;
  const cancelReveals = revealSections(enabled);

  function resize() {
    if (busy || !visible || document.hidden) return;
    if (stars.clientWidth === width && stars.clientHeight === height) return;
    width = stars.clientWidth;
    height = stars.clientHeight;
    if (!width || !height) return;
    let seed = 167;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ctx = stars.getContext("2d");
    if (ctx) {
      stars.width = width;
      stars.height = height;
      for (let i = 0; i < width * 0.34; i++) {
        ctx.fillStyle = "rgba(128,194,255," + (0.1 + random() * 0.44) + ")";
        ctx.fillRect(random() * width, random() * height, 1, 1);
      }
    }
    hero.style.setProperty(
      "--ridge-height",
      (width < 751 ? 130 : Math.min(height * 0.38, 330)) * 1.2 + 24 + "px",
    );
    layers.forEach((layer) => paintLayer(layer, random));
  }

  function sync() {
    const on = enabled();
    document.documentElement.classList.toggle("motion-off", !on);
    hero.classList.toggle("motion-idle", !visible);
    if (!on) cancelReveals();
    button.hidden = reduced.matches;
    button.setAttribute("aria-pressed", String(paused));
    button.setAttribute(
      "aria-label",
      paused ? "Resume animation" : "Pause animation",
    );
    button
      .querySelector("use")
      .setAttribute("href", "./icons.svg#" + (paused ? "Play" : "Pause"));
    resize();
  }
  button.onclick = () => {
    paused = !paused;
    sync();
  };
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("measurement", (event) => {
    busy = event.detail;
    sync();
  });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(hero);
  else window.addEventListener("resize", resize);
  if (window.IntersectionObserver)
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(hero);
  sync();
}
