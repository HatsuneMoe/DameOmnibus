'use strict';

const leaves = [...document.querySelectorAll('[data-rise-leaf]')];
if (leaves.length) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  function paint() {
    const height = window.innerHeight;
    const edge = Math.min(74, height * .095);
    const spans = leaves.map(leaf => leaf.getBoundingClientRect());
    for (const [i, leaf] of leaves.entries()) {
      const {top, bottom, height: size} = spans[i];
      const visible = Math.max(0, Math.min(bottom, height - edge) - Math.max(top, edge));
      const fraction = visible / Math.max(1, Math.min(size, height - 2 * edge));
      // Separate open and close thresholds: a slight nudge near an edge
      // should not make the text repeatedly change state.
      const limit = leaf.classList.contains('is-folded') ? .59 : .40;
      const fold = !motion.matches && !leaf.matches(':focus-within') && fraction < limit;
      leaf.classList.toggle('is-folded', fold);
    }
  }
  function queue() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  }

  paint();
  requestAnimationFrame(() => {
    for (const leaf of leaves) leaf.classList.add('is-ready');
    queue();
  });
  addEventListener('scroll', queue, {passive:true});
  addEventListener('resize', queue);
  addEventListener('pageshow', queue);
  addEventListener('load', queue, {capture:true});
  document.addEventListener('focusin', queue);
  document.addEventListener('focusout', queue);
  motion.addEventListener('change', queue);
}
