'use strict';

const foldouts = [...document.querySelectorAll('[data-rise-leaf]')];
const foldoutMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (foldouts.length && !foldoutMotion.matches && 'IntersectionObserver' in window) {
  function raise(leaf) {
    if (!leaf.classList.contains('is-folded')) return;
    observer.unobserve(leaf);
    leaf.classList.add('is-rising');
    leaf.classList.remove('is-folded');
  }
  // Measure the untransformed wrapper, not the paper itself. At least a quarter
  // of the leaf must be visible above the bottom margin before it can move.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.intersectionRatio >= .28) raise(entry.target);
  }, {rootMargin:'0px 0px -13% 0px',threshold:.28});
  for (const leaf of foldouts) {
    leaf.classList.add('is-folded');
    leaf.addEventListener('focusin', () => raise(leaf), {once:true});
    observer.observe(leaf);
  }
  foldoutMotion.addEventListener('change', () => {
    if (foldoutMotion.matches) foldouts.forEach(raise);
  });
}
