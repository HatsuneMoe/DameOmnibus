'use strict';

function openStoryFoldForHash() {
  if (!location.hash) return;
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); }
  catch { return; }
  const target = document.getElementById(id);
  if (!target?.closest('.story-spoiler, .chapter-dossier, .walk-extra, .rhythm-extra')) return;
  let changed = false;
  for (let el = target; el; el = el.parentElement) {
    if (el.tagName === 'DETAILS' && !el.open) {
      el.open = true;
      changed = true;
    }
  }
  if (changed) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
}
openStoryFoldForHash();
window.addEventListener('hashchange', openStoryFoldForHash);
