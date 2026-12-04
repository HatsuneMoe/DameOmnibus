'use strict';

function openStoryFoldForHash() {
  if (!location.hash) return;
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); }
  catch { return; }
  const target = document.getElementById(id);
  if (target?.matches('details.walk-souvenir')) {
    target.open = true;
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
    return;
  }
  if (!target?.closest('.story-spoiler, .chapter-dossier')) return;
  let changed = false;
  for (let el = target.parentElement; el; el = el.parentElement) {
    if (el.tagName === 'DETAILS' && !el.open) {
      el.open = true;
      changed = true;
    }
  }
  if (changed) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
}
openStoryFoldForHash();
window.addEventListener('hashchange', openStoryFoldForHash);
