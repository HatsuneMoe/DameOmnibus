(() => {
  const stops = new Map([
    ['fei-sakura-view', { label: '回手记 · 水车和荷叶', path: 'gallery.html' }],
    ['fei-sakura-quiet', { label: '回手记 · 照片拍完以后', path: 'reader.html' }],
    ['fei-doodles', { label: '回手记 · 把记得的事画下来', path: 'characters/fei.html' }],
  ]);
  const citations = new Map([
    ['note-b90de1a9010b', 'fei-sakura-quiet'],
    ['note-cf504b896020', 'fei-sakura-quiet'],
    ['note-d8b6be7dbc19', 'fei-doodles'],
  ]);
  const detailsFor = (key, prefix = '') => {
    const stop = stops.get(key);
    if (!stop) return null;
    const query = new URLSearchParams({journalReturn: key});
    return { label: stop.label, href: prefix + 'index.html?' + query + '#' + key };
  };
  window.overfieldJournalBookmark = Object.freeze({
    forCitation: origin => detailsFor(citations.get(origin)),
  });

  const url = new URL(location.href);
  const returned = url.searchParams.get('journalReturn');
  const main = document.querySelector('main');
  if (main?.classList.contains('wrap') && stops.has(returned) && location.hash === '#' + returned) {
    const anchor = document.getElementById(returned);
    if (!anchor?.hasAttribute('data-journal-place')) return;
    // This branch also restores an explicitly opened evidence fold on return.
    if (returned === 'fei-sakura-quiet') document.getElementById('fei-sakura-sources').open = true;
    const land = () => {
      anchor.focus({preventScroll: true});
      anchor.scrollIntoView({block: 'start', behavior: 'instant'});
    };
    requestAnimationFrame(land);
    return;
  }
  const key = url.searchParams.get('journal');
  const stop = stops.get(key);
  if (!main || !stop || !location.pathname.endsWith('/' + stop.path) || stop.path === 'reader.html') return;
  const item = detailsFor(key, stop.path.startsWith('characters/') ? '../' : '');
  const nav = document.createElement('nav');
  nav.className = 'journal-bookmark-row';
  nav.setAttribute('aria-label', '返回手记');
  const link = document.createElement('a');
  link.className = 'journal-bookmark';
  link.href = item.href;
  link.textContent = '‹ ' + item.label;
  nav.append(link);
  const target = document.getElementById(stop.path === 'gallery.html' ? 'poster-098' : 'editor-note');
  if (target) target.prepend(nav);
  else main.prepend(nav);
})();