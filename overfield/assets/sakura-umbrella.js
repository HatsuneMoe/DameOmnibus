(() => {
  const panel = document.querySelector('#sakura-umbrella');
  if (!panel) return;
  const fei = panel.querySelector('.sup-fei');
  const buttons = [...panel.querySelectorAll('[data-jump]')];
  const canopies = [...panel.querySelectorAll('[data-canopy]')];
  const status = panel.querySelector('.sup-status');
  const reset = panel.querySelector('.sup-reset');
  const stops = [[48,236], [123,173], [229,127], [337,76]];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let step = 0, frame = 0, moving = false;
  const place = (x, y) => fei.setAttribute('transform', 'translate(' + x + ' '+ y + ')');
  function sync() {
    buttons.forEach((b,i) => {
      b.setAttribute('aria-disabled', String(moving || i !== step));
      if (i === step - 1) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
    });
    status.textContent = ['从石阶出发，先跳第一把。','第一把到了，试试更高那把。','再跳一次，就到高处了。','到顶啦！现在能往下看了。'][step];
  }
  function restart() {
    cancelAnimationFrame(frame);
    moving = false;
    step = 0;
    canopies.forEach(g => g.classList.remove('is-landed'));
    place(...stops[0]);
    sync();
  }
  buttons.forEach((b,i) => {
    b.hidden = false;
    b.addEventListener('click', e => {
      if (moving || i !== step) return;
      const from = stops[step], to = stops[step+1], start = performance.now();
      moving = true;
      sync();
      function finish() {
        place(...to); step++; moving = false;
        if (!reduced.matches) canopies[i].classList.add('is-landed');
        sync();
        if (e.detail === 0 && document.activeElement === b) (buttons[step] || reset).focus({preventScroll:true});
      }
      if (reduced.matches) return finish();
      function jump(now) {
        if (reduced.matches || now - start >= 430) return finish();
        const t = Math.max(0,(now-start)/430);
        place(from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t-31*4*t*(1-t));
        frame = requestAnimationFrame(jump);
      }
      frame = requestAnimationFrame(jump);
    });
  });
  reset.hidden = false;
  reset.addEventListener('click', restart);
  panel.addEventListener('toggle', () => { if (!panel.open && moving) restart(); });
  sync();
})();