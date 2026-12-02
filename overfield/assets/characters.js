'use strict';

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
    const bounds = chart.getBoundingClientRect();
    const box = node => {
      const rect = node.getBoundingClientRect();
      return {x: rect.x - bounds.x, y: rect.y - bounds.y, w: rect.width, h: rect.height};
    };
    const root = box(chart.querySelector('.map-center'));
    const paths = [];
    const narrow = matchMedia('(max-width:650px)').matches;
    for (const branch of chart.querySelectorAll('.map-branch')) {
      const node = box(branch);
      const left = node.x < root.x;
      const x1 = narrow ? root.x + 14 : left ? root.x : root.x + root.w;
      const y1 = narrow ? root.y + root.h : root.y + root.h / 2;
      const x2 = narrow || !left ? node.x : node.x + node.w;
      const y2 = node.y + node.h / 2;
      const bend = narrow ? x1 : (x1 + x2) / 2;
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', 'M' + x1 + ' ' + y1 + 'H' + bend + 'V' + y2 + 'H' + x2);
      if (branch.classList.contains('tentative')) path.setAttribute('stroke-dasharray', '4 3');
      paths.push(path);
    }
    svg.replaceChildren(...paths);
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
    center.append(element('strong', 'map-focus', graph.people[id]), element('small', '', '读人物条目 ›'));
    addAvatar(center, id);
    const branches = element('ul', 'map-branches', '');
    const adjacent = new Set();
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
      edge.append(element('small', '', label), evidence);
      row.append(destination, edge, element('p','map-description', description));
      branches.append(row);
    }
    const rows = Math.ceil(adjacent.size / 2);
    for (const [i, node] of [...branches.children].entries()) {
      node.style.setProperty('--col', i % 2 ? 3 : 1);
      node.style.setProperty('--row', Math.floor(i / 2) + 1);
    }
    chart.style.setProperty('--rows', rows);
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'map-lines');
    chart.replaceChildren(svg, center, branches);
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
    const id = hash.startsWith('map-') ? hash.slice(4) : '';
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
    } else if (hash.startsWith('p-')) {
      const target = document.getElementById(hash);
      if (target?.hidden) { search.value = ''; filter(); }
      if (target) target.scrollIntoView({block:'center'});
    }
  }
  switcher.hidden = false;
  select.addEventListener('change', () => { location.hash = 'map-' + select.value; });
  window.addEventListener('hashchange', () => view(true));
  view(location.hash.startsWith('#map-'));
}

for (const link of document.querySelectorAll('.interactive-map')) link.hidden = false;
initializeDirectory();
window.addEventListener('hashchange', revealCitation);
window.addEventListener('pageshow', revealCitation);
revealCitation();
