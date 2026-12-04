(() => {
  const chapter = document.getElementById('space-limits');
  if (!chapter) return;
  // A reader citation must still return to the exact note, even when its paper fold starts closed.
  function revealCitation() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target || !chapter.contains(target)) return;
    const fold = target.closest('.specimen-fold');
    if (!fold || fold.open) return;
    fold.open = true;
    requestAnimationFrame(() => target.scrollIntoView({block: 'start', behavior: 'instant'}));
  }
  revealCitation();
  addEventListener('hashchange', revealCitation);
  addEventListener('pageshow', revealCitation);
})();
