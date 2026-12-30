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
  const button = document.getElementById("motion-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = false,
    busy = false,
    visible = true;
  const enabled = () =>
    !paused && !busy && !reduced.matches && !document.hidden;
  const cancelReveals = revealSections(enabled);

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
  if (window.IntersectionObserver)
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(hero);
  sync();
}
