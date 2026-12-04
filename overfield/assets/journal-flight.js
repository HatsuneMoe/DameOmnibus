(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = 'overfield:paper-flight:v1';
  const landing = document.querySelector('[data-flight-landing]');
  const getRoute = url => url.origin + url.pathname + url.search + url.hash;
  const makeURL = url => new URL(url, location.href);
  const svgNS = 'http://www.w3.org/2000/svg';

  function showPlane(points, transition) {
    const scene = document.createElement('div');
    scene.className = 'journal-flight';
    scene.setAttribute('aria-hidden', 'true');
    const plane = document.createElement('span');
    plane.className = 'journal-flight__plane';
    plane.innerHTML = '<svg viewBox="0 0 64 64" focusable="false"><path d="m5 31 54-25-16 51-13-18-9 9 1-13z" fill="#fffaf1" stroke="#315a70" stroke-width="2.7" stroke-linejoin="round"/><path d="m22 35 37-29-29 33m-8-4-1 13" fill="#cde5ed" stroke="#315a70" stroke-width="2.7" stroke-linejoin="round"/><path d="m34 35 21-22-13 38" fill="#f8d5dc"/></svg>';
    const drawing = document.createElementNS(svgNS, 'svg');
    drawing.setAttribute('class', 'journal-flight__trail');
    const trail = document.createElementNS(svgNS, 'path');
    trail.setAttribute('d', points.map(({x, y}, idx) => (idx ? 'L' : 'M') + x + ' ' + y).join(' '));
    trail.setAttribute('pathLength', '1');
    drawing.append(trail);
    scene.append(drawing, plane);
    document.body.append(scene);
    const wobble = (i, last) => Math.sin(i * 2 / last * Math.PI) * 12;
    const frames = points.map(({x, y, angle, scale}, i) => ({
      transform: 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + (angle + wobble(i, points.length - 1)) + 'deg) scale(' + scale + ')'
    }));
    const animation = plane.animate(frames, transition);
    trail.animate([{strokeDashoffset: 1}, {strokeDashoffset: 0}], {...transition, easing:'linear'});
    return {scene, animation};
  }

  if (landing) {
    // Consume even invalid intent so reload/back/direct links cannot replay it.
    let intent;
    try {
      const raw = sessionStorage.getItem(storage);
      if (raw) sessionStorage.removeItem(storage);
      intent = raw ? JSON.parse(raw) : null;
    } catch { return; }
    if (!intent || reduced.matches || !Element.prototype.animate ||
        Date.now() < intent.at || Date.now() - intent.at > 6500 ||
        intent.to !== getRoute(makeURL(location.href)) ||
        !document.referrer || makeURL(document.referrer).pathname !== intent.from ||
        performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const r = landing.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight || location.hash !== '#C00') return;
      const w = document.documentElement.clientWidth;
      const from = {x: w * .9, y: 38, angle: 143, scale: 1.15};
      const to = {x: r.left + r.width / 2, y: r.top + r.height / 2, angle: 36, scale: .43};
      const {scene,animation} = showPlane([from,
        {x: w * .64, y: 86, angle: 148, scale: 1.05},
        {x: Math.max(18, to.x - 30), y: to.y - 35, angle: 117, scale: .77},
        to
      ], {duration: 520, easing:'cubic-bezier(.21,.55,.42,1)', fill:'forwards'});
      const clear = () => scene.remove();
      const interrupt = () => animation.cancel();
      for (const event of ['scroll','resize','pagehide']) window.addEventListener(event,interrupt,{passive:true});
      animation.finished.then(() => {
        landing.classList.add('journal-flight-landed');
        window.setTimeout(() => landing.classList.remove('journal-flight-landed'),2600);
      },()=>{}).finally(() => {
        clear();
        for (const event of ['scroll','resize','pagehide']) window.removeEventListener(event,interrupt);
      });
    }));
    return;
  }

  let launch;
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reduced.matches || !Element.prototype.animate) return;
    const link = event.target.closest('a[data-journal-flight][href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const dest = makeURL(link.href);
    if (dest.origin !== location.origin || dest.pathname !== makeURL('story.html').pathname || dest.hash !== '#C00') return;
    // When storage is unavailable the anchor must behave normally.
    try { sessionStorage.removeItem(storage); } catch { return; }
    event.preventDefault();
    launch?.cancel();
    const origin = location.href;
    const w = document.documentElement.clientWidth;
    const r = link.getBoundingClientRect();
    const start = {x: r.left + r.width * .7, y: r.top + r.height / 2, angle: -18, scale: .7};
    const {scene,animation} = showPlane([start,
      {x: start.x + (w * .96 - start.x) * .28, y: start.y - 39, angle: -13, scale: 1.03},
      {x: w * .91, y: Math.max(14,start.y * .32), angle: -20, scale: .86},
      {x: w + 40, y: -32, angle: -23, scale: .48}
    ], {duration: 440,easing:'cubic-bezier(.45,.02,.78,.44)',fill:'forwards'});
    launch = animation;
    const flyDirect = () => {
      if (animation.playState !== 'idle') animation.finish();
    };
    const cancel = () => animation.cancel();
    const onKey = event => { if (event.key === 'Escape') cancel(); };
    window.addEventListener('pagehide',cancel,{once:true});
    window.addEventListener('resize',flyDirect,{passive:true,once:true});
    window.addEventListener('keydown',onKey);
    animation.finished.then(() => {
      if (location.href !== origin) return;
      try {
        sessionStorage.setItem(storage, JSON.stringify({to:getRoute(dest),from:location.pathname,at:Date.now()}));
      } catch {}
      location.assign(dest.href);
    },()=>{}).finally(() => {
      scene.remove();
      window.removeEventListener('pagehide',cancel);
      window.removeEventListener('resize',flyDirect);
      window.removeEventListener('keydown',onKey);
      if (launch === animation) launch = null;
    });
  });
})();
