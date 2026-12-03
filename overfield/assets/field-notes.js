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

  function resolveTarget() {
    try {
      return document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return null;
    }
  }

  function showCard({direction = 0, keepScroll = false} = {}) {
    const target = resolveTarget();
    const selected = cards.indexOf(target?.closest('[data-note-card]'));
    const next = selected < 0 ? 0 : selected;
    const card = cards[next];
    const focusMoved = cards.some(item => item !== card && item.contains(document.activeElement));
    const wasHidden = card.hidden;
    active = next;
    stack.dataset.position = String(next + 1);
    for (const [i, item] of cards.entries()) {
      item.hidden = i !== next;
      item.inert = i !== next;
    }
    for (const [i, tab] of tabs.entries()) {
      if (i === next) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    }

    if (focusMoved) card.querySelector('[data-note-heading]').focus({preventScroll: true});
    if (!keepScroll && wasHidden && selected >= 0 && target) {
      (target === card ? stack : target).scrollIntoView({block: 'start'});
    }
    if (direction && !reducedMotion.matches) {
      for (const animation of card.getAnimations()) animation.cancel();
      card.animate([{transform: 'translateX(' + direction * 23 + 'px)', opacity: .8}, {transform: 'none', opacity: 1}], {duration: 180, easing: 'ease-out'});
    }
  }

  function goTo(hash, direction) {
    if (!hash || hash === location.hash) return;
    // A card turn changes the shareable URL, not the reader's scroll position.
    history.pushState(null, '', hash);
    showCard({direction, keepScroll: true});
  }

  stack.addEventListener('click', event => {
    const link = event.target.closest('[data-stack-tab], .card-turn a');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const next = tabs.findIndex(tab => tab.hash === link.hash);
    if (next < 0) return;
    event.preventDefault();
    const offset = (next - active + cards.length) % cards.length;
    goTo(link.hash, offset === 1 ? 1 : offset ? -1 : 0);
  });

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
      gesture.surface.style.setProperty('--pull', Math.max(-25, Math.min(25, x * .27)) + 'px');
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
    const direction = dx < 0 ? 1 : -1;
    const next = (active + direction + cards.length) % cards.length;
    goTo(tabs[next].hash, direction);
  }

  stack.addEventListener('dragstart', event => {
    if (gesture) event.preventDefault();
  });
  addEventListener('pointerup', finish);
  addEventListener('pointercancel', finish);
  stack.addEventListener('lostpointercapture', event => {
    if (event.target === stack) finish(event);
  });
  addEventListener('hashchange', () => showCard());
  addEventListener('popstate', () => showCard({keepScroll: true}));
  addEventListener('pageshow', () => showCard());
  showCard();
}
