(() => {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const selector = '.game-plate img, .topic-photo img, .cover-art img, .hero-art img, .welcome-print__paper img, .cast-cover figure img';
  for (const img of document.querySelectorAll(selector)) {
    if (img.closest('a, button, summary')) continue;
    const figure = img.closest('figure');
    const caption = figure?.querySelector('figcaption');
    const label = caption?.querySelector('strong')?.textContent
      || caption?.textContent.match(/《[^》]+》/)?.[0] || img.alt || '游戏映像';
    const link = document.createElement('a');
    link.href = img.src;
    link.className = 'game-image-link';
    link.dataset.imageTitle = label;
    link.setAttribute('aria-label', '查看大图：' + label);
    link.setAttribute('aria-haspopup', 'dialog');
    img.before(link);
    link.append(img);
    const badge = document.createElement('span');
    badge.className = 'game-image-badge';
    badge.textContent = '放大';
    badge.setAttribute('aria-hidden', 'true');
    link.append(badge);
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'game-image-viewer';
  dialog.setAttribute('aria-labelledby', 'game-image-title');
  dialog.innerHTML = `<div class="game-image-frame">
    <div class="game-image-toolbar"><h2 id="game-image-title"></h2>
      <button type="button" class="game-image-close" autofocus aria-label="关闭大图">×</button></div>
    <div class="game-image-stage" tabindex="0" aria-label="图片查看区域"><img alt=""></div>
    <div class="game-image-tools"><button type="button" class="game-image-size" aria-pressed="false">原始尺寸</button>
      <a class="game-image-source" target="_blank" rel="noopener">在新标签页打开</a></div></div>`;
  const stage = dialog.querySelector('.game-image-stage');
  const image = stage.querySelector('img');
  const size = dialog.querySelector('.game-image-size');
  let trigger;
  let startedOnBackdrop = false;
  function setActualSize(actual) {
    stage.classList.toggle('actual-size', actual);
    size.setAttribute('aria-pressed', String(actual));
    size.textContent = actual ? '适合屏幕' : '原始尺寸';
    stage.scrollTo(0, 0);
  }
  size.addEventListener('click', () => setActualSize(!stage.classList.contains('actual-size')));
  dialog.querySelector('.game-image-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('pointerdown', event => { startedOnBackdrop = event.target === dialog; });
  dialog.addEventListener('click', event => { if (event.target === dialog && startedOnBackdrop) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('game-image-viewing');
    image.removeAttribute('src');
    trigger?.focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a.game-image-link');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const label = link.dataset.imageTitle || '游戏映像';
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.querySelector('h2').textContent = label;
    dialog.querySelector('.game-image-source').href = link.href;
    image.alt = link.querySelector('img')?.alt || label;
    image.src = link.href;
    try {
      dialog.showModal();
    } catch {
      return; // The link can still navigate directly to the file.
    }
    event.preventDefault();
    trigger = link;
    startedOnBackdrop = false;
    setActualSize(false);
    document.documentElement.classList.add('game-image-viewing');
  });
})();
