// Cache the landscape and animate only the small moving lights. Nothing is read
// back from the user's canvas. All drawing stops before benchmark timing.
export function initMotion() {
  const hero = document.querySelector(".hero"),
    canvas = document.querySelector("#signal");
  const button = document.getElementById("motion-toggle");
  const ctx = canvas.getContext("2d"),
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!ctx) return;
  let frame,
    paused = false,
    busy = false,
    visible = true,
    last = 0,
    elapsed = 0,
    points = [],
    width,
    height;
  function glow(x, y, r, rgb, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function landscape() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(2, 2400 / width);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    ctx.scale(scale, scale);
    const small = width < 751;
    let seed = 167;
    function rng() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < width * 0.3; i++) {
      const x = rng() * width,
        y = rng() * height;
      ctx.fillStyle = "rgba(128,194,255," + (0.1 + rng() * 0.44) + ")";
      ctx.fillRect(x, y, 1, 1);
    }
    const h = small ? 130 : Math.min(height * 0.38, 330);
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
    function ridge(x, z, layer) {
      const a = layer ? 1 : 0;
      const u = x - 0.5;
      return (
        height -
        h *
          (0.23 +
            0.42 * Math.pow(2 * u, 2) +
            0.106 * Math.sin(9 * x + z * 3 + a * 3) +
            0.105 * Math.sin(16 * x + 1.4 + z * 4 + a * 3.3) +
            0.05 * Math.cos(24 * x - z * 3) -
            0.45 * z +
            0.14 * a)
      );
    }
    ctx.globalCompositeOperation = "lighter";
    points = [];
    for (let layer = 1; layer >= 0; layer--) {
      const lines = small ? 23 : 42;
      const cols = Math.ceil(width / 7);
      const mesh = [];
      for (let i = 0; i <= lines; i++) {
        const z = i / lines;
        const row = [];
        ctx.beginPath();
        for (let j = 0; j <= cols; j++) {
          const u = j / cols,
            x = u * width,
            y = ridge(u, z, layer);
          row.push([x, y]);
          ctx.lineTo(x, y);
          if (rng() < 0.065) {
            const r = rng() * 0.95 + 0.2;
            points.push([x, y, r]);
          }
        }
        mesh.push(row);
        ctx.strokeStyle = gradient;
        ctx.globalAlpha = (layer ? 0.3 : 0.5) * (1 - z * 0.88);
        ctx.lineWidth = i === 0 ? 1.25 : 0.65;
        ctx.stroke();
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
      for (let i = 0; i < 21; i++) {
        const x = i / 20;
        glow(
          x * width,
          ridge(x, 0.05, layer),
          h * 0.37,
          x < 0.36 ? "0,137,236" : x < 0.71 ? "16,67,202" : "84,39,228",
          0.09,
        );
      }
    }
    for (const [x, y, r] of points) {
      ctx.fillStyle = x < width * 0.5 ? "#85f3ff9c" : "#bdbdff9c";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    const fade = ctx.createLinearGradient(0, height - h * 0.5, 0, height);
    fade.addColorStop(0, "#04071000");
    fade.addColorStop(1, "#040710");
    ctx.fillStyle = fade;
    ctx.fillRect(0, height - h * 0.5, width, h * 0.5);
    // Bright points on a separate canvas keep motion independent of the mesh.
  }
  const lights = document.createElement("canvas");
  lights.className = "lights";
  lights.setAttribute("aria-hidden", "true");
  canvas.after(lights);
  const pen = lights.getContext("2d");
  function draw(now) {
    if (now - last > 50) {
      elapsed += last ? Math.min(100, now - last) : 0;
      last = now;
      pen.clearRect(0, 0, width, height);
      for (let i = 0; i < points.length; i += 6) {
        const [x, y, r] = points[i];
        const f = Math.max(0, Math.sin(i * 17 + elapsed * 0.0016)) ** 4;
        pen.globalAlpha = f * 0.85;
        pen.fillStyle = x < width * 0.5 ? "#72eaff" : "#a09bff";
        pen.shadowColor = pen.fillStyle;
        pen.shadowBlur = 7;
        pen.beginPath();
        pen.arc(x, y, r * 1.5, 0, Math.PI * 2);
        pen.fill();
      }
    }
    frame = requestAnimationFrame(draw);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = 0;
    button.hidden = reduced.matches;
    button.setAttribute("aria-pressed", String(paused));
    button.setAttribute(
      "aria-label",
      paused ? "Resume animation" : "Pause animation",
    );
    button
      .querySelector("use")
      .setAttribute("href", "./icons.svg#" + (paused ? "Play" : "Pause"));
    if (!busy && visible && !document.hidden) {
      if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
        landscape();
        lights.width = width;
        lights.height = height;
      }
      if (!paused && !reduced.matches && pen)
        frame = requestAnimationFrame(draw);
    }
  }
  button.onclick = () => {
    paused = !paused;
    update();
  };
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  document.addEventListener("measurement", (event) => {
    busy = event.detail;
    update();
  });
  new ResizeObserver(update).observe(hero);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    update();
  }).observe(hero);
  update();
}
