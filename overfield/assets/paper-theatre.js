'use strict';

for (const scene of document.querySelectorAll('.paper-theatre')) {
  const stage = scene.querySelector('.paper-stage');
  const pin = scene.querySelector('.paper-pin');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  const clamp = n => Math.min(1, Math.max(0, n));
  function draw() {
    frame = 0;
    if (motion.matches || pin.getAttribute('aria-pressed') === 'true') {
      stage.style.removeProperty('--fold');
      return;
    }
    const {top, bottom} = stage.getBoundingClientRect();
    const h = window.innerHeight;
    const travel = Math.min(h * .29, 240);
    // Open on approach, hold in the reading zone, then refold at the edge.
    const entry = h - Math.min(bottom - top, h * .58) - h * .06;
    const progress = Math.min(clamp((entry - top) / Math.min(h * .18, 145)), clamp((bottom - h * .035) / travel));
    const eased = progress * progress * (3 - 2 * progress);
    stage.style.setProperty('--fold', (77 * (1 - eased)).toFixed(2) + 'deg');
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function toggleMotion() {
    pin.hidden = motion.matches;
    queue();
  }
  pin.addEventListener('click', () => {
    const pinned = pin.getAttribute('aria-pressed') !== 'true';
    pin.setAttribute('aria-pressed', String(pinned));
    queue();
  });
  window.addEventListener('scroll', queue, {passive:true});
  window.addEventListener('resize', queue);
  motion.addEventListener('change', toggleMotion);
  // A lazy image above this scene can move it without a scroll event.
  window.addEventListener('load', queue, {capture:true});
  toggleMotion();
}
