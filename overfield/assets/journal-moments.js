'use strict';

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('journal-moment-played');
      observer.unobserve(entry.target);
    }
  }, {threshold: .2});
  document.querySelectorAll('[data-journal-moment]').forEach(element => observer.observe(element));
}
