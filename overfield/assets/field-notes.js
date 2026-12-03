'use strict';

const stack = document.querySelector('[data-note-stack]');
if (stack) {
  const cards = [...stack.querySelectorAll('[data-note-card]')];
  stack.dataset.enhanced = '';

  function resolveTarget() {
    try {
      return document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return null;
    }
  }

  function showCard() {
    const target = resolveTarget();
    const selected = target?.closest('[data-note-card]');
    const next = cards.includes(selected) ? selected : cards[0];
    const wasHidden = next.hidden;
    const active = document.activeElement;
    const focusMoved = cards.some(card => card !== next && card.contains(active));
    for (const card of cards) card.hidden = card !== next;

    if (focusMoved) next.querySelector('[data-note-heading]').focus({preventScroll: true});
    if (wasHidden && selected && target) {
      // The browser attempted the fragment jump while the destination was hidden.
      // Restore the native result after exposing the card, including quote backlinks.
      target.scrollIntoView({block: 'start'});
    }
  }

  showCard();
  addEventListener('hashchange', showCard);
  addEventListener('pageshow', showCard);
}
