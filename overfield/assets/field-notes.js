'use strict';

const stack = document.querySelector('[data-note-stack]');
if (stack) {
  const cards = [...stack.querySelectorAll('[data-note-card]')];
  const tabs = [...stack.querySelectorAll('[data-stack-tab]')];
  const grip = stack.querySelector('[data-note-grip]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  stack.dataset.enhanced = '';
  let active = 0;
  let gesture = null;
  let fromSwipe = false;

  function resolveTarget() {
    try {
      return document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return null;
    }
  }

  function showCard() {
    const target = resolveTarget();
    const selected = cards.indexOf(target?.closest('[data-note-card]'));
    const next = selected < 0 ? 0 : selected;
    const card = cards[next];
    const focusMoved = cards.some(item => item !== card && item.contains(document.activeElement));
    const wasHidden = card.hidden;
    const direction = Math.sign(next - active);
    active = next;
    stack.dataset.position = String(next + 1);
    for (const [i, item] of cards.entries()) item.hidden = i !== next;
    for (const [i, tab] of tabs.entries()) {
      if (i === next) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    }

    if (focusMoved) card.querySelector('[data-note-heading]').focus({preventScroll: true});
    if (wasHidden && selected >= 0 && target) {
      (target === card ? stack : target).scrollIntoView({block: 'start'});
    }
    if (fromSwipe && direction && !reducedMotion.matches) {
      card.animate([{transform: 'translateX(' + direction * 23 + 'px)', opacity: .8}, {transform: 'none', opacity: 1}], {duration: 180, easing: 'ease-out'});
    }
    fromSwipe = false;
  }

  stack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('a, button, input, textarea, select, summary, [contenteditable]')) return;
    const inGrip = grip.contains(event.target);
    const onCard = event.target.closest('[data-note-card]');
    if (!inGrip && !onCard) return;
    if (event.pointerType === 'mouse' && !inGrip && event.target.closest('p, figcaption, blockquote, li, dd')) return;
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, surface: cards[active], horizontal: false};
    if (event.pointerType === 'mouse') event.preventDefault();
  });

  addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.abs(y) > 12 && Math.abs(y) >= Math.abs(x)) { gesture = null; return; }
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(y) * 1.3) return;
      gesture.horizontal = true;
      if (event.pointerType === 'mouse') stack.setPointerCapture(event.pointerId);
      stack.dataset.dragging = '';
    }
    if (!reducedMotion.matches) {
      const atEdge = (active === 0 && x > 0) || (active === cards.length - 1 && x < 0);
      gesture.surface.style.setProperty('--pull', Math.max(-25, Math.min(25, x * (atEdge ? .1 : .27))) + 'px');
    }
  });

  function finish(event) {
    if (gesture?.id !== event.pointerId) return;
    const {horizontal, surface, x, y} = gesture;
    const dx = event.clientX - x, dy = event.clientY - y;
    gesture = null;
    delete stack.dataset.dragging;
    surface.style.removeProperty('--pull');
    if (stack.hasPointerCapture(event.pointerId)) stack.releasePointerCapture(event.pointerId);
    if (event.type !== 'pointerup' || !horizontal || Math.abs(dx) < 52 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    const next = active + (dx < 0 ? 1 : -1);
    if (!tabs[next]) return;
    fromSwipe = true;
    location.hash = tabs[next].hash;
  }

  stack.addEventListener('dragstart', event => {
    if (gesture) event.preventDefault();
  });
  addEventListener('pointerup', finish);
  addEventListener('pointercancel', finish);
  stack.addEventListener('lostpointercapture', event => {
    if (event.target === stack) finish(event);
  });
  addEventListener('hashchange', showCard);
  addEventListener('pageshow', showCard);
  showCard();
}
