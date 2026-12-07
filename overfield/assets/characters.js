'use strict';

document.addEventListener('play', event => {
  if (!event.target.matches?.('.voice-note audio')) return;
  for (const player of document.querySelectorAll('.voice-note audio')) {
    if (player !== event.target) player.pause();
  }
}, true);

// Citations may return into a collapsed source list, including on a file:// URL.
function revealCitation() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target || !target.id.startsWith('cast-')) return;
  const list = target.closest('details');
  if (list) list.open = true;
  target.focus({preventScroll: true});
  target.scrollIntoView({block: 'center'});
}

function initializeDirectory() {
  const directory = document.getElementById('directory');
  if (!directory) return;
  const search = document.getElementById('cast-query');
  const clear = document.getElementById('clear-query');
  const status = document.getElementById('search-status');
  const groups = [...directory.querySelectorAll('.cast-group')];
  const cards = [...directory.querySelectorAll('[data-search]')];
  const groupLinks = [...directory.querySelectorAll('.group-nav a')];
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s·.]/g, '');

  function filter() {
    const value = normalize(search.value);
    const exact = value ? cards.filter(card => card.dataset.names.split('|').some(name => normalize(name) === value)) : [];
    let count = 0;
    for (const card of cards) {
      card.hidden = exact.length ? !exact.includes(card) : !normalize(card.dataset.search).includes(value);
      if (!card.hidden) count++;
    }
    for (const [i, group] of groups.entries()) {
      const visible = group.querySelectorAll('li:not([hidden])').length;
      group.hidden = visible === 0;
      group.querySelector('h2 small').textContent = visible + ' 人';
      groupLinks[i].hidden = group.hidden;
    }
    clear.hidden = !value;
    status.hidden = !value;
    status.textContent = count ? '找到 ' + count + ' 位人物' : '没有找到这个名字。可以试试角色的简称或清除搜索。';
  }
  directory.querySelector('.cast-search').hidden = false;
  search.addEventListener('input', filter);
  clear.addEventListener('click', () => { search.value = ''; filter(); search.focus(); });
  filter();

  const graph = JSON.parse(document.getElementById('map-data').textContent);
  const select = document.getElementById('map-person');
  const chart = document.getElementById('map-chart');
  const map = document.getElementById('cast-map');
  const params = new URLSearchParams(location.search);
  const stop = params.get('walk');
  const fromClues = params.get('clue') === '1';
  const walkBack = map.querySelector('.walk-map-back');
  if (walkBack && /^0[0-4]$/.test(stop)) {
    walkBack.href = 'story.html#walk-' + stop + (fromClues ? '-clues' : '');
    walkBack.textContent = fromClues ? '回页边签 · 更多线索 ↩' : '回菲的页边签 · 主线 ' + stop + ' ↩';
    walkBack.hidden = false;
  }
  const switcher = document.querySelector('.view-switch');
  const mapLink = switcher.querySelector('[data-view="map"]');
  for (const link of directory.querySelectorAll('.story-route')) link.href = '#map-' + link.dataset.map;
  for (const card of cards) {
    const id = card.id.slice(2);
    select.add(new Option(graph.people[id], id));
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  function drawLines() {
    const svg = chart.querySelector('svg');
    if (!svg || map.hidden) return;
    // Use layout boxes: visual transforms during the paper-card animation
    // should not displace the underlying pins.
    function box(node) {
      return {x: node.offsetLeft, y: node.offsetTop, w: node.offsetWidth, h: node.offsetHeight};
    }
    const root = box(chart.querySelector('.map-center'));
    const narrow = matchMedia('(max-width:650px)').matches;
    for (const [i, branch] of [...chart.querySelectorAll('.map-branch')].entries()) {
      const node = box(branch);
      const left = node.x < root.x;
      const x1 = narrow ? root.x + 14 : left ? root.x : root.x + root.w;
      const y1 = narrow ? root.y + root.h : root.y + root.h / 2;
      const x2 = narrow || !left ? node.x : node.x + node.w;
      const y2 = node.y + node.h / 2;
      let path = svg.children[i];
      if (!path) {
        path = document.createElementNS(svgNS, 'path');
        path.classList.add('map-wall-thread');
        path.style.setProperty('--pin', branch.style.getPropertyValue('--pin'));
        path.style.setProperty('--tie-delay', branch.style.getPropertyValue('--tie-delay'));
        if (branch.classList.contains('tentative')) path.setAttribute('stroke-dasharray', '4 4');
        else path.setAttribute('pathLength', '1');
        svg.append(path);
      }
      const bend = (x1 + x2) / 2;
      path.setAttribute('d', narrow
        ? `M${x1} ${y1} V${y2 - 10} Q${x1} ${y2} ${x1 + 10} ${y2} H${x2}`
        : `M${x1} ${y1} C${bend} ${y1 + 12} ${bend} ${y2 - 12} ${x2} ${y2}`);
      path.classList.toggle('map-active-thread', branch.classList.contains('thread-picked'));
      path.classList.toggle('is-picked', branch.classList.contains('thread-picked'));
    }
  }


  function draw(id) {
    function addAvatar(node, person) {
      const asset = graph.avatars?.[person];
      if (!asset) return;
      const image = element('img', 'cast-avatar', '');
      image.src = 'assets/' + asset;
      image.alt = '';
      image.width = image.height = 48;
      node.prepend(image);
    }
    const center = element('a', 'map-center', '');
    center.href = 'characters/' + id + '.html';
    if (/^0[0-4]$/.test(stop)) {
      const mapSource = element('a', 'walk-map-source', '看这条线索的原文 ↗');
      const citations = {
        '00': 'file=C00&scene=Dialog100043_End&from=story-00abcde12340&quote=' + encodeURIComponent('菲：【回溯】是【管理环组】的功能。通过同步观测位'),
        '01': 'file=C01&scene=Dialog101132_Chat&from=story-00abcde12341&quote=' + encodeURIComponent('咲：虽然这一次没有姐姐的消息，但我见到了“夜晚”'),
        "02": "file=C02&scene=Dialog102021_Chat&quote=%E8%AF%97%EF%BC%9A%E6%9E%9C%E7%84%B6%E6%98%AF%E4%BD%A0%EF%BC%8C%E7%8F%82%EF%BC%81&from=walk-02",
        "03": "file=C03&scene=Dialog103011_Chat&quote=%E5%92%B2%EF%BC%9A%E6%9C%80%E8%BF%91%E4%B8%80%E6%AC%A1%E6%8E%A2%E7%B4%A2%E4%B8%AD%EF%BC%8C%E6%88%91%E5%8F%88%E4%B8%80%E6%AC%A1%E5%90%AC%E5%88%B0%E4%BA%86%E3%80%82&from=walk-03",
        "04": "file=C04&scene=Dialog104011_Chat&quote=%E8%8F%B2%EF%BC%9A%E7%B3%9F%E4%BA%86%EF%BC%81%E9%82%A3%E5%BE%97%E8%B5%B6%E5%BF%AB%E5%8E%BB%E6%95%91%E6%8F%B4%EF%BC%81&from=walk-04",
      };
      mapSource.href = 'reader.html#' + (fromClues
        ? citations[stop].replace(/(&from=)[a-z0-9-]+/, '$1walk-' + stop + '-clues')
        : citations[stop]);
      map.querySelector('.walk-map-source')?.remove();
      walkBack.after(mapSource);
    }
    center.append(element('strong', 'map-focus', graph.people[id]), element('small', '', '读人物条目 ›'));
    const portrait = element('span', 'map-portrait', '');
    portrait.setAttribute('aria-hidden', 'true');
    if (graph.avatars?.[id]) addAvatar(portrait, id);
    else portrait.textContent = Array.from(graph.people[id])[0];
    center.prepend(portrait);
    const branches = element('ul', 'map-branches', '');
    const adjacent = new Set();
    let pinned = null, hovered = null, focused = null, shown = null;
    function refreshThread() {
      const next = hovered || focused || pinned;
      if (next === shown) return;
      shown?.classList.remove('thread-picked');
      shown = next;
      shown?.classList.add('thread-picked');
      drawLines();
    }
    for (const [a, b, label, description] of graph.edges) {
      if (a !== id && b !== id) continue;
      const peer = a === id ? b : a;
      adjacent.add(peer);
      const isContact = peer.startsWith('*');
      const tentative = label === '身份待考' || label === '肖像待辨';
      const row = element('li', tentative ? 'map-branch tentative' : 'map-branch', '');
      const destination = element(isContact ? 'strong' : 'a', 'map-peer', isContact ? peer.slice(1) : graph.people[peer]);
      if (!isContact) destination.href = '#map-' + peer;
      addAvatar(destination, peer);
      const evidence = element('a', 'map-evidence', '出处 ›');
      evidence.href = 'characters/' + id + '.html#rel-' + (isContact ? 'contact' : peer);
      evidence.setAttribute('aria-label', '查看“' + label + '”的出处');
      const edge = element('div', 'map-edge', '');
      const tag = element('small', 'map-edge-label', label);
      const thread = element('button', 'map-card-hit', '');
      thread.type = 'button';
      thread.setAttribute('aria-label', '高亮关系：' + (isContact ? peer.slice(1) : graph.people[peer]) + ' · ' + label);
      thread.setAttribute('aria-pressed', 'false');
      row.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        hovered = row;
        refreshThread();
      });
      row.addEventListener('pointerleave', () => {
        if (hovered === row) hovered = null;
        refreshThread();
      });
      thread.addEventListener('focus', () => {
        if (!thread.matches(':focus-visible')) return;
        focused = row;
        refreshThread();
      });
      thread.addEventListener('blur', () => {
        if (focused === row) focused = null;
        refreshThread();
      });
      thread.addEventListener('click', () => {
        pinned?.querySelector('.map-card-hit').setAttribute('aria-pressed', 'false');
        pinned = pinned === row ? null : row;
        thread.setAttribute('aria-pressed', String(pinned === row));
        refreshThread();
      });
      edge.append(tag, evidence);
      row.append(thread, destination, edge, element('p','map-description', description));
      branches.append(row);
    }
    const rows = Math.max(1, Math.ceil(branches.children.length / 2));
    for (const [i, node] of [...branches.children].entries()) {
      node.style.setProperty('--col', i % 2 ? 3 : 1);
      node.style.setProperty('--row', Math.floor(i / 2) + 1);
      const colors = ['#427b8e', '#aa6354', '#49836f', '#956946'];
      node.style.setProperty('--pin', node.classList.contains('tentative') ? '#8d6f9c' : colors[i % colors.length]);
      node.style.setProperty('--tie-delay', (95 + Math.min(i, 7) * 65) + 'ms');
      node.style.setProperty('--pull', i % 2 ? '.85rem' : '-.85rem');
      node.style.setProperty('--tilt', i % 2 ? '4deg' : '-4deg');
    }
    chart.style.setProperty('--rows', rows);
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'map-lines');
    chart.replaceChildren(svg, center, branches);
    chart.classList.add('animating-map');
    const ties = document.getElementById('map-ties');
    const links = [];
    for (const [a, b, label] of graph.edges) {
      if (!adjacent.has(a) || !adjacent.has(b)) continue;
      const link = element('a', '', graph.people[a] + '与' + graph.people[b] + ' · ' + label + ' ›');
      link.href = 'characters/' + a + '.html#rel-' + b;
      links.push(link);
    }
    ties.hidden = links.length === 0;
    ties.replaceChildren(element('h3', '', '图中人物之间'), ...links);
    drawLines();
  }
  if ('ResizeObserver' in window) new ResizeObserver(drawLines).observe(chart);
  else window.addEventListener('resize', drawLines);
  document.fonts?.ready.then(drawLines);
  function view(move = false) {
    const hash = location.hash.slice(1);
    const requestedId = hash.startsWith('map-') ? hash.slice(4) : '';
    const id = Object.hasOwn(graph.aliases || {}, requestedId) ? graph.aliases[requestedId] : requestedId;
    const isMap = Object.hasOwn(graph.people, id);
    directory.hidden = isMap;
    map.hidden = !isMap;
    for (const link of switcher.querySelectorAll('a')) {
      if ((link === mapLink) === isMap) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (isMap) {
      select.value = id;
      mapLink.href = '#map-' + id;
      draw(id);
      if (move) {
        switcher.scrollIntoView({block:'start'});
        select.focus({preventScroll:true});
      }
    } else if (move && hash === 'directory') {
      switcher.scrollIntoView({block:'start'});
      search.focus({preventScroll:true});
    } else if (move && hash === 'cast-story-routes') {
      const heading = directory.querySelector('#cast-story-routes h2');
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:'start'});
    } else if (hash.startsWith('p-')) {
      const target = document.getElementById(hash);
      if (target?.closest('[data-search]')?.hidden) { search.value = ''; filter(); }
      if (target) target.scrollIntoView({block:'center'});
    }
  }
  switcher.hidden = false;
  select.addEventListener('change', () => { location.hash = 'map-' + select.value; });
  window.addEventListener('hashchange', () => view(true));
  view(location.hash.startsWith('#map-'));
}

for (const link of document.querySelectorAll('.interactive-map')) link.hidden = false;
function initializeArtViewer() {
  const dossier = document.querySelector('.dossier');
  if (!dossier || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
  const links = dossier.querySelectorAll('.portrait-link, [data-clue-art], .sheet-detail a[href$=".webp"]');
  if (!links.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'art-viewer';
  dialog.setAttribute('aria-labelledby', 'art-title');
  dialog.innerHTML = `<div class="art-frame"><div class="art-toolbar">
    <h2 id="art-title"></h2><button type="button" class="art-close" autofocus aria-label="关闭大图">×</button>
    </div><div class="art-stage" tabindex="0" aria-label="图片查看区域"><img alt=""></div>
    <div class="art-controls"><button type="button" aria-pressed="false">原始尺寸</button></div></div>`;
  document.body.append(dialog);
  const stage = dialog.querySelector('.art-stage');
  const image = stage.querySelector('img');
  const size = dialog.querySelector('.art-controls button');
  const close = dialog.querySelector('.art-close');
  const title = dialog.querySelector('h2');
  let trigger;

  function setActualSize(actual) {
    stage.classList.toggle('actual-size', actual);
    size.setAttribute('aria-pressed', String(actual));
    stage.scrollTo(0, 0);
  }
  size.addEventListener('click', () => setActualSize(!stage.classList.contains('actual-size')));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('art-viewing');
    trigger?.focus({preventScroll:true});
  });
  for (const link of links) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      const preview = link.querySelector('img') || link.closest('figure').querySelector('img');
      const ratio = preview.naturalWidth / preview.naturalHeight;
      dialog.style.setProperty('--art-ratio', Number.isFinite(ratio) && ratio > 0 ? ratio : 1);
      const person = dossier.querySelector('h1').textContent;
      title.textContent = link.closest('.sheet-detail') ? person + '的小编手记' : preview.alt;
      image.alt = preview.alt;
      image.src = link.href;
      setActualSize(false);
      document.documentElement.classList.add('art-viewing');
      dialog.showModal();
    });
  }
}
initializeArtViewer();
initializeDirectory();
window.addEventListener('hashchange', revealCitation);
window.addEventListener('pageshow', revealCitation);
revealCitation();
