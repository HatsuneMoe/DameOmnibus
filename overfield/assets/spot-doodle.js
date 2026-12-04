'use strict';
(() => {
  const game = document.querySelector('.doodle-game');
  const ring = document.querySelector('#f20-rabbit-art .doodle-ring');
  if (!game || !ring) return;
  const hints = {
    cabbage: '找到了！亭子底下还画了几片大叶子。',
    mushroom: '在左边。下面还藏着一朵呢。',
    skewer: '一串彩色丸子，竖在锅旁边。',
  };
  game.hidden = false;
  for (const button of game.querySelectorAll('button[data-spot]')) {
    button.addEventListener('click', () => {
      const pick = button.dataset.spot;
      const on = button.getAttribute('aria-pressed') !== 'true';
      for (const other of game.querySelectorAll('button')) other.setAttribute('aria-pressed', String(on && other === button));
      ring.hidden = true;
      if (on) {
        ring.dataset.spot = pick;
        void ring.parentElement.offsetWidth;
        ring.hidden = false;
      }
      game.querySelector('.doodle-answer').textContent = on ? hints[pick] : '';
    });
  }
})();
