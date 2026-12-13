// Decorative drawing only. No canvas pixels or device capabilities are read.
export function initMotion() {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#signal");
  const toggle = document.querySelector("#motion-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  let ctx,
    visible = false,
    paused = false,
    busy = false,
    frame = 0,
    previous = 0,
    elapsed = 0;
  const enabled = () =>
    !paused && !reduced.matches && !busy && !document.hidden;
  const reveals = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (
          !enabled() ||
          target.matches(":focus-within,:target") ||
          target.getBoundingClientRect().top < 0
        )
          continue;
        const anim = target.animate(
          [
            { opacity: 0, transform: "translateY(18px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 600, easing: "cubic-bezier(.2,.68,.25,1)" },
        );
        reveals.add(anim);
        anim.onfinish = anim.oncancel = () => reveals.delete(anim);
      }
    },
    { rootMargin: "0px 0px -4% 0px" },
  );
  document
    .querySelectorAll("main>.block,main>.closing")
    .forEach((section) => observer.observe(section));

  // A moving bundle of contour lines converges at the mountain pass.
  // Draw only the lower strip, at a maximum of 24 fps and 1440 px wide.
  function paint(t) {
    const w = canvas.width,
      h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const lanes = w < 700 ? 8 : 14;
    for (let i = 0; i < lanes; i++) {
      const depth = i / lanes,
        offset = depth - 0.5;
      const y = (x) => {
        const d = x - 0.49;
        const sweep = Math.sin(10 * d + t * 0.42 + depth * 1.6);
        return (
          h *
          (0.57 +
            0.25 * Math.max(0, -d * 2) -
            0.25 * Math.abs(d) +
            offset * (0.12 + 0.82 * Math.abs(d)) +
            0.08 * sweep +
            0.065 * Math.cos(17 * d - t * 0.56 + depth * 2.7))
        );
      };
      ctx.beginPath();
      for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, y(x / w));
      ctx.strokeStyle =
        i % 3 === 0 ? "rgba(135,107,255,.31)" : "rgba(66,206,255,.26)";
      ctx.lineWidth = i % 4 === 0 ? 1.15 : 0.65;
      ctx.stroke();
      const pos = ((t * (0.046 + 0.025 * (i % 4)) + i * 0.439) % 1.2) - 0.1;
      const dir = i % 2 ? -1 : 1;
      const x = dir === 1 ? pos : 1 - pos;
      const tail = dir * 0.07;
      const glow = ctx.createLinearGradient((x - tail) * w, 0, x * w, 0);
      glow.addColorStop(0, "rgba(64,110,255,0)");
      glow.addColorStop(0.76, i % 3 === 0 ? "#a68aff" : "#38c4ff");
      glow.addColorStop(1, "#ddffff");
      ctx.strokeStyle = glow;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      for (let j = 0; j <= 16; j++) {
        const p = x - tail * (1 - j / 16);
        ctx.lineTo(p * w, y(p));
      }
      ctx.stroke();
      const dot = ctx.createRadialGradient(x * w, y(x), 0, x * w, y(x), 8);
      dot.addColorStop(0, "#ebffff");
      dot.addColorStop(0.22, "#40deffbd");
      dot.addColorStop(1, "#3985ff00");
      ctx.fillStyle = dot;
      ctx.fillRect(x * w - 10, y(x) - 10, 20, 20);
    }
  }
  function loop(now) {
    if (now - previous >= 1000 / 24) {
      elapsed += previous ? Math.min(100, now - previous) : 0;
      previous = now;
      paint(elapsed / 1000);
    }
    frame = requestAnimationFrame(loop);
  }
  function update() {
    if (frame) cancelAnimationFrame(frame);
    frame = previous = 0;
    const on = enabled();
    toggle.hidden = reduced.matches;
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "Resume motion" : "Pause motion";
    document.body.classList.toggle("still", !on || !visible);
    if (!on) for (const effect of reveals) effect.cancel();
    canvas.hidden = !on || !visible;
    if (canvas.hidden) return;
    ctx ||= canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = Math.min(1440, hero.clientWidth);
    canvas.height = Math.round(
      (canvas.width * canvas.clientHeight) / Math.max(1, canvas.clientWidth),
    );
    frame = requestAnimationFrame(loop);
  }
  toggle.onclick = () => {
    paused = !paused;
    update();
  };
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("resize", update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(hero);
  document.addEventListener("measurement", (event) => {
    busy = event.detail;
    update();
  });
  update();
}
