'use strict';
const sources = JSON.parse(document.querySelector('#source-data').textContent);
const byId = id => document.getElementById(id);
const file = byId('file');
const scene = byId('scene');
const find = byId('find');
const results = byId('results');
const cache = new Map();
let sections = [];

function parseFile(key) {
  if (cache.has(key)) return cache.get(key);
  const lines = sources[key].text.split(/\r\n|\r|\n/);
  const collected = sources[key].path.includes('收集文本/');
  const header = collected ? /^【(.+)】\s+\d+\s*$/ : /^【(.+)】\s*$/;
  const parts = [];
  let current;
  for (const line of lines) {
    const match = header.exec(line);
    if (match) {
      current = { title: match[1], lines: [line] };
      parts.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim()) {
      current = { title: '卷首', lines: [line] };
      parts.push(current);
    }
  }
  const parsed = parts.map(p => ({title:p.title, text:p.lines.join('\n').trimEnd()}));
  cache.set(key, parsed);
  return parsed;
}

function display() {
  const i = scene.selectedIndex;
  const section = sections[i];
  byId('sectionTitle').textContent = section.title;
  byId('content').textContent = section.text;
  byId('prev').disabled = i === 0;
  byId('next').disabled = i === sections.length - 1;
  byId('raw').href = sources[file.value].path;
  byId('raw').textContent = '原始 TXT ↗';
  byId('status').textContent = sources[file.value].name + ' · ' + (i + 1) + ' / ' + sections.length;
}

function cleanSearch() {
  find.value = '';
  results.replaceChildren();
  results.hidden = true;
}

function loadLocation() {
  const params = new URLSearchParams(location.hash.slice(1));
  const key = params.get('file');
  file.value = Object.hasOwn(sources, key) ? key : 'C00';
  sections = parseFile(file.value);
  scene.replaceChildren(...sections.map((section,i) => new Option(section.title,String(i))));
  const wanted = params.get('scene');
  scene.selectedIndex = Math.max(0, sections.findIndex(s => s.title === wanted));
  cleanSearch();
  display();
}

function navigate(key, title) {
  const hash = new URLSearchParams({file:key});
  if (title) hash.set('scene',title);
  if (location.hash.slice(1) === hash.toString()) loadLocation();
  else location.hash = hash.toString();
}

file.addEventListener('change', () => navigate(file.value));
scene.addEventListener('change', () => navigate(file.value, sections[scene.selectedIndex].title));
for (const [id, step] of [['prev',-1],['next',1]]) {
  byId(id).addEventListener('click', () => {
    navigate(file.value, sections[scene.selectedIndex + step].title);
    byId('page').scrollIntoView();
  });
}
find.addEventListener('input', () => {
  const term = find.value.trim().toLocaleLowerCase();
  results.replaceChildren();
  results.hidden = !term;
  if (!term) { display(); return; }
  const items = document.createDocumentFragment();
  let count = 0;
  sections.forEach((s) => {
    const index = s.text.toLocaleLowerCase().indexOf(term);
    if (index < 0) return;
    count++;
    const btn = document.createElement('button');
    btn.type = 'button';
    const heading = document.createElement('strong');
    heading.textContent = s.title;
    const preview = document.createElement('span');
    preview.textContent = s.text.slice(Math.max(0,index-18),index+term.length+35).replace(/\s+/g,' ');
    btn.append(heading, preview);
    btn.addEventListener('click', () => {
      navigate(file.value,s.title);
      byId('page').scrollIntoView();
    });
    items.append(btn);
  });
  byId('status').textContent = '匹配 ' + count + ' 个条目';
  if (count) results.append(items);
  else results.textContent = '本文件没有匹配条目。可缩短关键词，或切换文件。';
});
byId('back').addEventListener('click', event => {
  event.preventDefault();
  window.scrollTo(0,0);
});
window.addEventListener('hashchange',loadLocation);
loadLocation();
