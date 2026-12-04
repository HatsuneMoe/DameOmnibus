(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('[data-journal-lamp]').forEach((lamp) => {
    const stage = lamp.querySelector('[data-lamp-stage]');
    const button = lamp.querySelector('[data-lamp-toggle]');
    if (!stage || !button) return;
    const hint = lamp.querySelector('.journal-lamp__hint');
    const clamp = (n) => Math.max(0, Math.min(100, n));
    let bright = reduced.matches;
    let drag = null;
    let found = false;
    function update() {
      lamp.classList.toggle('lamp-lit', bright);
      button.setAttribute('aria-pressed', String(bright));
      if (hint) hint.textContent = bright ? '整张影像已亮起。' : found ? '水面把树影和大门收进了倒影。' : '拖动提灯，找一找水里的倒影。';
    }
    function aim(e) {
      const box = stage.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = clamp((e.clientX - box.left) * 100 / box.width);
      const y = clamp((e.clientY - box.top) * 100 / box.height);
      stage.style.setProperty('--lamp-x', x + '%');
      stage.style.setProperty('--lamp-y', y + '%');
      // A lower part of the illustration visibly contains the reflected foreground.
      if (!found && x > 19 && x < 81 && y > 69 && y < 95) {
        found = true;
        lamp.dataset.lampFound = '';
        update();
      }
    }
    function stop(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const {id} = drag;
      drag = null;
      lamp.classList.remove('lamp-dragging');
      if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    }
    stage.addEventListener('pointerdown', (e) => {
      if (bright || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, active:e.pointerType === 'mouse'};
      if (drag.active) {
        stage.setPointerCapture(e.pointerId);
        lamp.classList.add('lamp-dragging');
        aim(e);
      }
    });
    stage.addEventListener('pointermove', (e) => {
      if (bright || !e.isPrimary) return;
      if (e.pointerType === 'mouse') {
        aim(e);
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.active) {
        const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
        // Give a vertical phone swipe to the page rather than trapping the user.
        if (dy > 8 && dy > dx) { stop(e); return; }
        if (dx < 7) return;
        drag.active = true;
        stage.setPointerCapture(e.pointerId);
        lamp.classList.add('lamp-dragging');
      }
      aim(e);
    }, {passive:true});
    stage.addEventListener('pointerup', (e) => {
      if (drag && drag.id === e.pointerId && !drag.active && !bright && Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 8) aim(e);
      stop(e);
    });
    ['pointercancel','lostpointercapture'].forEach((eventName) => stage.addEventListener(eventName, stop));
    button.addEventListener('click', () => { bright = !bright; update(); });
    reduced.addEventListener('change', () => { bright = reduced.matches; update(); });
    lamp.classList.add('lamp-ready');
    button.hidden = false;
    update();
  });
})();
