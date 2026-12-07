'use strict';

const paths = JSON.parse(document.getElementById('source-data').textContent);
const castIndex = JSON.parse(document.getElementById('character-index').textContent);
const scenePlates = JSON.parse(document.getElementById('plate-data').textContent);
const el = id => document.getElementById(id);
const file = el('file');
const find = el('find');
const compact = matchMedia('(max-width: 760px)');
const cache = new Map();
const pending = new Map();
let offlineLoad;
let navigationVersion = 0;
const storageKey = 'overfield.reader.v2.';
let sections = [];
let active = -1;
let activeFile = '';
let term = '';
let catalogOpen = !compact.matches;
let shelfOpen = false;
const shelfToggle = el('readerShelfToggle');
const shelfPanel = el('readerShelfPanel');
function updateShelf() {
  shelfToggle.hidden = !compact.matches;
  shelfToggle.setAttribute('aria-expanded', String(shelfOpen));
  shelfPanel.hidden = compact.matches && !shelfOpen;
}
function setShelf(open) {
  shelfOpen = open;
  catalogOpen = open || !compact.matches;
  updateShelf();
  updateDirectory();
}
let scrollOnNavigate = false;

function recall(key) {
  try { return localStorage.getItem(storageKey + key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(storageKey + key, value); } catch { /* Optional in private and offline contexts. */ }
}
function make(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value != null) node.textContent = value;
  return node;
}
function offlineTexts() {
  if (!offlineLoad) {
    offlineLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/offline-texts.js';
      script.onload = () => resolve(window.overfieldOfflineTexts);
      script.onerror = () => {
        offlineLoad = null;
        script.remove();
        reject(new Error('离线文本载入失败'));
      };
      document.head.append(script);
    });
  }
  return offlineLoad;
}
function readQuestGroups(key) {
  const data = window.overfieldQuestIndex;
  const groups = data?.books?.[key]?.groups;
  return data?.schema === 1 && Array.isArray(groups) ? groups : [];
}
function attachQuestGroups(parts, groups) {
  const byScene = new Map();
  for (const group of groups) {
    if (!Number.isInteger(group?.id) || !Array.isArray(group.scenes)) continue;
    const groupTitle = (typeof group.title === 'string' && group.title.trim()) || '任务 ' + group.id;
    let title = groupTitle;
    for (const step of group.scenes) {
      if (typeof step?.id !== 'string' || byScene.has(step.id)) continue;
      const nextTitle = typeof step.title === 'string' && step.title.trim();
      if (nextTitle) title = nextTitle;
      const objective = Number.isInteger(step.stepId) && typeof step.objective === 'string' ? step.objective.trim() : '';
      byScene.set(step.id, {groupId: group.id, groupTitle, title, objective});
    }
  }
  for (const s of parts) {
    const quest = byScene.get(s.id);
    if (!quest) continue;
    s.quest = quest;
    s.text += '\n' + [...new Set([quest.groupTitle, quest.title, quest.objective].filter(Boolean))].join('\n');
  }
}
async function readSections(key) {
  const questGroups = readQuestGroups(key);
  let text;
  if (location.protocol === 'file:') {
    text = (await offlineTexts())[key];
  } else {
    const response = await fetch(paths[key]);
    if (!response.ok) throw new Error('文本载入失败');
    text = await response.text();
  }
  const parts = parse(key, text);
  attachQuestGroups(parts, questGroups);
  cache.set(key, parts);
  return parts;
}
function parse(key, text) {
  const collected = paths[key].includes('收集文本/');
  const header = collected ? /^【(.+)】\s+(\d+)\s*$/ : /^【(.+)】\s*$/;
  const parts = [];
  for (const line of text.split(/\r\n|\r|\n/)) {
    const match = header.exec(line);
    if (match) parts.push({title: match[1], id: match[2] || match[1], lines: []});
    else {
      if (!parts.length && !line.trim()) continue;
      if (!parts.length) parts.push({title:'卷首', id:'卷首', lines:[]});
      parts[parts.length-1].lines.push(line);
    }
  }
  const dialogue = paths[key].includes('分章对白/');
  const seen = new Set();
  for (const s of parts) {
    s.duplicate = seen.has(s.title);
    seen.add(s.title);
    s.text = [s.title, s.id, ...s.lines].join('\n');
    s.caption = s.title;
    s.dialogue = dialogue;
  }
  return parts;
}
function citationOrigin(params) {
  const id = params.get('from');
  return /^(?:note-f11-hello|fei-(?:album|inline)-(?:hello|camera|company)|walk-03-postcard|walk-0[0-4]|walk-crossing|story-archive|(?:note|story)-[a-f0-9]{12}(?:-2)?|cast-[a-z0-9]+(?:-[a-z0-9]+-[1-9]\d*)?-[a-f0-9]{12})$/.test(id) ? id : null;
}
function citationAlbum(params) {
  const id = params.get('album');
  return /^poster-\d{3}$/.test(id) ? id : null;
}
function withOrigin(hash) {
  const params = new URLSearchParams(location.hash.slice(1));
  const album = citationAlbum(params);
  const origin = citationOrigin(params);
  if (album) return hash + '&album=' + album + (params.get('albumResume') === '1' ? '&albumResume=1' : '');
  return origin ? hash + '&from=' + origin : hash;
}
function hashFor(key, index) {
  const parts = cache.get(key);
  const item = parts[index];
  const params = new URLSearchParams({file:key, scene:item.title});
  if (item.duplicate) params.set('entry', String(index+1));
  return params.toString();
}
function indexFrom(params) {
  const hinted = Number(params.get('entry')) - 1;
  const title = params.get('scene');
  if (sections[hinted]?.title === title) return hinted;
  return Math.max(0, sections.findIndex(p => p.title === title));
}
function withHighlight(target, text) {
  if (!term) { target.textContent = text; return; }
  const lower = text.toLocaleLowerCase();
  const needle = term.toLocaleLowerCase();
  let start = 0;
  let pos = lower.indexOf(needle);
  while (pos !== -1) {
    target.append(text.slice(start, pos), make('mark', '', text.slice(pos, pos + term.length)));
    start = pos + term.length;
    pos = lower.indexOf(needle,start);
  }
  target.append(text.slice(start));
}
function navigate(key, index, scroll = true) {
  const hash = withOrigin(hashFor(key,index));
  scrollOnNavigate = scroll;
  if (location.hash.slice(1) === hash) loadLocation();
  else location.hash = hash;
}
function updateDirectory() {
  el('directory').hidden = !catalogOpen || !!term;
  el('results').hidden = !catalogOpen || !term;
  const toggle = el('catalogToggle');
  toggle.firstChild.textContent = term ? '匹配条目 ' : '篇内目录 ';
  toggle.setAttribute('aria-expanded', String(catalogOpen));
  toggle.setAttribute('aria-controls', term ? 'results' : 'directory');
}
function renderCatalog() {
  const items = document.createDocumentFragment();
  let lastGroup, lastTitle;
  sections.forEach((s,i) => {
    const li = make('li');
    if (s.quest) {
      const {groupId, groupTitle, title} = s.quest;
      if (groupId !== lastGroup) {
        const groupLabel = make('span', 'quest-group-label', groupTitle);
        groupLabel.setAttribute('role', 'heading');
        groupLabel.setAttribute('aria-level', '3');
        li.append(groupLabel);
      }
      if (title !== groupTitle && (title !== lastTitle || groupId !== lastGroup)) {
        li.append(make('span', 'quest-step-title', title));
      }
      lastGroup = groupId;
      lastTitle = title;
    } else {
      lastGroup = lastTitle = undefined;
    }
    const link = make('a');
    link.href = '#' + withOrigin(hashFor(activeFile,i));
    // Text excerpts aren't titles. Preserve the scene ID if the task name is unknown.
    const caption = s.quest?.objective
      || (s.quest ? '场景记录 · ' + s.id : s.caption);
    link.append(make('span','num',String(i+1).padStart(2,'0')),make('span','peek',caption));
    link.title = caption;
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); navigate(activeFile,i);
    });
    li.append(link); items.append(li);
  });
  el('catalog').replaceChildren(items);
  el('catalogCount').textContent = sections.length+' 节';
}
function profileHeader(lines, target, writeLine) {
  const height = lines.findIndex(line => /^\d{2,3}\s*cm$/i.test(line));
  if (height < 3 || height > 10) return lines;
  const card = make('div','profile-header');
  const title = make('strong');
  writeLine(title,lines[0]);
  card.append(title);
  const facts = make('div','facts');
  for (const line of lines.slice(1,height+1)) {
    const fact = make('span');
    writeLine(fact,line);
    facts.append(fact);
  }
  card.append(facts); target.append(card);
  return lines.slice(height+1);
}
function appendAvatar(target, person) {
  const file = castIndex.avatars[person];
  if (!file) return;
  const img = make('img', 'speaker-avatar');
  img.src = 'assets/' + file;
  img.alt = '';
  img.width = img.height = 32;
  img.loading = 'lazy';
  target.append(img);
}
function makePlate(plate, open) {
  const details = make('details', 'reader-plate');
  details.dataset.art = plate.id;
  details.open = open;
  const summary = make('summary');
  const preview = make('img', 'plate-preview');
  preview.src = 'assets/' + (plate.src || plate.id + '.webp');
  preview.width = plate.width;
  preview.height = plate.height;
  preview.alt = '';
  preview.loading = 'lazy';
  const label = make('span', 'plate-label');
  const kind = plate.kind || '映像';
  label.append(make('strong', '', plate.title), make('span', 'plate-expand', '展开' + kind), make('span', 'plate-collapse', '收起' + kind));
  summary.append(preview, label);
  const full = preview.cloneNode();
  full.className = 'plate-full';
  full.alt = plate.alt;
  const zoom = make('a', 'game-image-link');
  zoom.href = full.src;
  zoom.dataset.imageTitle = plate.title;
  if (plate.officialTitle && plate.officialCaption) {
    zoom.dataset.imageTitle = plate.officialTitle;
    zoom.dataset.imageOfficial = plate.officialCaption;
  }
  if (plate.alt) zoom.dataset.imageEditorial = plate.alt;
  zoom.setAttribute('aria-label', '查看大图：' + plate.title);
  if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
    zoom.setAttribute('aria-haspopup', 'dialog');
  }
  const badge = make('span', 'game-image-badge', '查看大图');
  badge.setAttribute('aria-hidden', 'true');
  zoom.append(full, badge);
  details.append(summary, zoom);
  if (plate.context) details.append(make('p', 'plate-context', plate.context));
  return details;
}
function makeArchiveArt(section) {
  const art = window.overfieldArchiveArt?.[activeFile]?.[section.id];
  if (!art || art.title !== section.title) return null;
  const figure = make('figure', 'archive-figure');
  const zoom = make('a', 'game-image-link');
  zoom.href = 'assets/' + art.src;
  zoom.dataset.imageTitle = art.title;
  zoom.dataset.imageEditorial = '客户端的条目配图';
  zoom.setAttribute('aria-label', '查看大图：' + art.title);
  if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
    zoom.setAttribute('aria-haspopup', 'dialog');
  }
  const image = make('img');
  image.src = zoom.href;
  image.width = art.width;
  image.height = art.height;
  image.alt = art.alt;
  image.decoding = 'async';
  const badge = make('span', 'game-image-badge', '查看大图');
  badge.setAttribute('aria-hidden', 'true');
  zoom.append(image, badge);
  figure.append(zoom, make('figcaption', '', '游戏原图'));
  return figure;
}
function makeArchiveVoice(section, inline) {
  const src = window.overfieldArchiveVoices?.[activeFile]?.[section.id];
  if (!src) return null;
  const note = make('aside', 'voice-note reader-voice');
  const label = activeFile === '录音' ? '原声录音' : '拾取语音';
  if (!inline) {
    const title = make('div', 'reader-voice-label');
    const mark = make('span', 'voice-postcard-icon', '♫');
    mark.setAttribute('aria-hidden', 'true');
    title.append(mark, make('strong', '', label));
    note.append(title);
  }
  const player = make('audio');
  player.controls = true;
  player.preload = 'none';
  player.src = 'assets/' + src;
  player.setAttribute('aria-label', section.title + ' · ' + label);
  note.append(player);
  return note;
}
function showContent(requestedArt) {
  const s = sections[active];
  const body = el('content');
  const plates = scenePlates[activeFile]?.[s.title] || [];
  const openIds = new Set([...body.querySelectorAll('.reader-plate[open]')].map(node => node.dataset.art));
  let requestedLine;
  const frag = document.createDocumentFragment();
  const originalArt = makeArchiveArt(s);
  if (originalArt) frag.append(originalArt);
  const playbackHeading = '拾取或播放时的语音';
  const voice = makeArchiveVoice(s, s.lines.some(line => line.trim() === playbackHeading));
  let lastSpeaker = '';
  let group;
  const names = new Set();
  const nonempty = s.lines.filter(line => line.trim());
  const params = new URLSearchParams(location.hash.slice(1));
  const quote = params.get('file') === activeFile && params.get('scene') === s.title
    ? params.get('quote') : null;
  const prefix = quote?.trimStart();
  const matches = prefix ? nonempty.filter(line => line.trimStart().startsWith(prefix)) : [];
  const citedLine = matches.length === 1 ? matches[0] : null;
  function writeLine(node, sourceLine, displayText = sourceLine) {
    withHighlight(node, displayText);
    if (sourceLine === citedLine) {
      node.classList.add('cited-line');
      requestedLine = node;
    }
  }
  const lines = activeFile === '角色档案' ? profileHeader(nonempty,frag,writeLine) : nonempty;
  const sceneSpeakers = castIndex.scenes[activeFile]?.[s.title] || {};
  let inPlayback = false;
  let playback = null;
  let placedVoice = false;
  function closePlayback() {
    if (playback && !placedVoice) {
      playback.append(voice);
      placedVoice = true;
    }
    playback = null;
    inPlayback = false;
    group = null;
    lastSpeaker = '';
  }
  if (voice && !lines.includes(playbackHeading)) frag.append(voice);
  for (const line of lines) {
    if (line === playbackHeading) {
      inPlayback = true;
      if (voice && !placedVoice && !playback) {
        playback = make('section', 'reader-playback');
        const heading = make('h3', 'reader-playback-heading');
        writeLine(heading, line);
        heading.id = 'reader-playback-heading';
        playback.setAttribute('aria-labelledby', heading.id);
        playback.append(heading);
        frag.append(playback);
        group = null;
        lastSpeaker = '';
        continue;
      }
    }
    if (inPlayback && /^─{3,}$/.test(line.trim())) closePlayback();
    const target = playback || frag;
    const speech = /^([^：]{1,24})：(.*)$/.exec(line);
    let p;
    if (speech && (s.dialogue || inPlayback || sceneSpeakers[speech[1]])) {
      const [,speaker,words] = speech;
      if (speaker !== lastSpeaker || !group) {
        group = make('div','speech');
        // Keep names that are intentionally withheld in the dialogue anonymous.
        const anonymous = activeFile === 'C03' && speaker === '神秘少女';
        const person = anonymous ? null : (sceneSpeakers[speaker] || (inPlayback ? castIndex.playback[speaker]
          : castIndex.books[activeFile]?.[speaker] || castIndex.voices[speaker]));
        const tag = make(person ? 'a' : 'span', 'speaker');
        if (person) {
          tag.href = 'characters/' + person + '.html';
          tag.setAttribute('aria-label', '查看' + speaker + '的人物条目');
          appendAvatar(tag, person);
        }
        tag.dataset.tone = String([...speaker].reduce((sum,c) => sum+c.codePointAt(0),0)%3);
        const name = make('span');
        withHighlight(name,speaker);
        tag.append(name);
        const block = make('div','spoken');
        group.append(tag,block); target.append(group);
        lastSpeaker = speaker; names.add(speaker);
      }
      p = make('p'); writeLine(p,line,words);
      group.lastChild.append(p);
    } else {
      group = null; lastSpeaker = '';
      if (/^─{3,}$/.test(line.trim())) { target.append(make('hr')); continue; }
      p = make('p',line.startsWith('Home/') ? 'source-path' : 'prose');
      writeLine(p,line); target.append(p);
    }
    const plate = plates.find(item => item.line === line);
    if (plate) {
      const selected = plate.id === requestedArt;
      const panel = makePlate(plate, requestedArt ? selected : openIds.has(plate.id));
      target.append(panel);
      group = null;
      if (selected && !citedLine) requestedLine = panel.querySelector('summary');
    }
  }
  closePlayback();
  body.querySelector('.reader-voice audio')?.pause();
  body.replaceChildren(frag);
  body.classList.toggle('archive-text',!s.dialogue);
  const visibleTitle = s.quest?.objective
    || (s.dialogue ? ([...names].slice(0,4).join(' · ') || '场景记录') : s.title);
  const person = activeFile === '角色档案' && castIndex.profiles[s.title];
  const dossierLink = el('openPerson');
  dossierLink.hidden = !person;
  if (person) {
    dossierLink.href = 'characters/' + person + '.html';
    dossierLink.textContent = '查看' + s.title + '的人物关系 ›';
  }
  el('passageTitle').replaceChildren();
  if (person) appendAvatar(el('passageTitle'), person);
  const heading = make('span');
  withHighlight(heading,visibleTitle);
  el('passageTitle').append(heading);
  let task = el('questContext');
  if (s.quest) {
    if (!task) {
      task = make('p', 'quest-context');
      task.id = 'questContext';
      el('passageTitle').before(task);
    }
    const {groupTitle, title, objective} = s.quest;
    const trail = title === groupTitle ? title : groupTitle + ' / ' + title;
    task.replaceChildren();
    withHighlight(task, trail + (objective ? '' : ' · 未匹配任务目标'));
  } else {
    task?.remove();
  }
  el('sectionTitle').replaceChildren();
  withHighlight(el('sectionTitle'),s.id);
  return requestedLine;
}
function updateResults() {
  const box = el('results');
  box.replaceChildren(); updateDirectory();
  if (!term) { el('status').textContent=''; return; }
  let count=0;
  const needle=term.toLocaleLowerCase();
  for (const [i,s] of sections.entries()) {
    const idx=s.text.toLocaleLowerCase().indexOf(needle);
    if (idx<0) continue;
    ++count;
    const btn=make('button');
    btn.type='button';
    btn.append(make('strong','', '第 '+(i+1)+' 节 · '+(s.quest?.objective || (s.dialogue?s.title:s.caption))));
    const snippet=make('span');
    withHighlight(snippet,s.text.slice(Math.max(0,idx-15),idx+term.length+32).replace(/\s+/g,' '));
    btn.append(snippet);
    btn.onclick=()=>navigate(activeFile,i);
    box.append(btn);
  }
  el('status').textContent='匹配 '+count+' 个条目';
  if (!count) box.append('本篇没有匹配的条目。');
}
function clearSearch() {
  find.value=''; term=''; updateResults();
}
function showLoadNotice(message, retry) {
  const notice = el('loadNotice');
  notice.hidden = !message;
  notice.firstElementChild.textContent = message;
  el('retry').hidden = !retry;
  document.querySelector('.volume').hidden = !!message;
  document.querySelector('.library').classList.toggle('loading', !!message);
  find.disabled = !!message;
}
function updateCitation(params, kind) {
  const origin = citationOrigin(params);
  const album = citationAlbum(params);
  el('citationBar').hidden = !(origin || album || params.has('quote') || params.has('art'));
  el('citationPlace').textContent = kind + ' · 第 ' + (active + 1) + ' 节';
  const back = el('citationReturn');
  back.hidden = !(album || origin);
  back.classList.remove('journal-bookmark');
  back.classList.toggle('citation-postcard', !album && origin === 'walk-03-postcard');
  if (album) {
    back.href = 'gallery.html' + (params.get('albumResume') === '1' ? '?resume=' : '#') + album;
    back.textContent = '回映像册 · 这幅映像';
    return;
  }
  if (origin === 'walk-03-postcard') {
    back.href = 'story-notes.html#walk-03-postcard';
    back.textContent = '回剧情手记 · 咖啡馆明信片';
    return;
  }
  if (origin) {
    const journalBookmark = window.overfieldJournalBookmark?.forCitation(origin);
    if (journalBookmark) {
      back.href = journalBookmark.href;
      back.textContent = journalBookmark.label;
      back.classList.add('journal-bookmark');
      return;
    }
    if (origin.startsWith('fei-inline-')) {
      back.href = 'index.html#' + origin;
      back.textContent = '回手记里的相册 · 这一页';
      return;
    }
    if (origin.startsWith('fei-album-')) {
      back.href = 'fei-album.html#' + origin.slice('fei-album-'.length);
      back.textContent = '回菲的相册 · 这一页';
      return;
    }
    if (origin.startsWith('cast-')) {
      const page = origin.slice(5, origin.lastIndexOf('-'));
      back.href = 'characters/' + page + '.html#' + origin;
      back.textContent = '返回人物出处';
      return;
    }
    if (origin === 'walk-crossing' || origin === 'story-archive') {
      back.href = 'story.html#' + origin;
      back.textContent = '回无剧透导读';
      return;
    }
    const walk = /^walk-0([0-4])$/.exec(origin);
    if (walk) {
      const n = '0' + walk[1];
      back.href = 'story.html#walk-' + n;
      back.textContent = '回到散步地图 · 第 ' + n + ' 站';
      return;
    }
    const story = origin.startsWith('story-');
    back.href = (story ? 'story-notes.html#' : 'index.html#') + origin;
    back.textContent = story ? '返回剧情手记' : '返回手记出处';
  }
}
let pagePin;
try { pagePin = JSON.parse(recall('pagePin') || 'null'); } catch { pagePin = null; }
function validPin(pin) {
  if (typeof pin?.hash !== 'string' || typeof pin.label !== 'string') return false;
  const params = new URLSearchParams(pin.hash);
  return Object.hasOwn(paths, params.get('file')) && !!params.get('scene');
}
if (!validPin(pagePin)) pagePin = null;
function pinKey(hash) {
  const p = new URLSearchParams(hash);
  return JSON.stringify([p.get('file'), p.get('scene'), p.get('entry')]);
}
function updateRibbon() {
  if (active < 0) return;
  const ribbon = el('readerRibbon');
  const button = el('pinScene');
  const jump = el('jumpToPin');
  const here = !!pagePin && pinKey(pagePin.hash) === pinKey(hashFor(activeFile, active));
  ribbon.hidden = false;
  button.toggleAttribute('data-pinned', here);
  button.querySelector('span').textContent = here ? '取下这枚书签' : '夹在这一节';
  const pinnedQuote = pagePin && new URLSearchParams(pagePin.hash).get('quote');
  const currentQuote = new URLSearchParams(location.hash.slice(1)).get('quote');
  const exactHere = here && (!pinnedQuote || (currentQuote === pinnedQuote && !!el('content').querySelector('.cited-line')));
  jump.hidden = !pagePin || exactHere;
  if (pagePin) {
    jump.href = '#' + pagePin.hash;
    jump.textContent = here && pinnedQuote ? '翻到书签那句' : '翻回：' + pagePin.label;
    jump.title = pagePin.label;
  }
  el('ribbonNote').textContent = exactHere ? '书签夹在这里。' : here ? '这一节还有一句书签。' : pagePin ? '再夹一处会替换它。' : '只留一枚，下次还在。';
}
el('pinScene').addEventListener('click', () => {
  if (active < 0) return;
  const button = el('pinScene');
  if (button.hasAttribute('data-pinned')) {
    pagePin = null;
  } else {
    const params = new URLSearchParams(hashFor(activeFile, active));
    const current = new URLSearchParams(location.hash.slice(1));
    if (current.get('quote') && el('content').querySelector('.cited-line')) {
      params.set('quote', current.get('quote'));
    }
    const heading = el('passageTitle').textContent.trim();
    pagePin = { hash: params.toString(), label: el('volumeTitle').textContent + ' · ' + (heading || '第 ' + (active + 1) + ' 节') };
  }
  save('pagePin', JSON.stringify(pagePin));
  updateRibbon();
  button.classList.remove('ribbon-bounce');
  if (pagePin && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void button.offsetWidth;
    button.classList.add('ribbon-bounce');
  }
});
el('jumpToPin').addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  scrollOnNavigate = true;
});

async function loadLocation() {
  const version = ++navigationVersion;
  let params = new URLSearchParams(location.hash.slice(1));
  if (!location.hash) params = new URLSearchParams(recall('place') || '');
  const key = Object.hasOwn(paths, params.get('file')) ? params.get('file') : 'C00';
  file.value = key;
  if (!cache.has(key)) {
    showLoadNotice('正在载入' + file.selectedOptions[0].textContent + '…', false);
    if (!pending.has(key)) {
      pending.set(key, readSections(key).finally(() => pending.delete(key)));
    }
    try {
      await pending.get(key);
    } catch {
      if (version === navigationVersion) showLoadNotice('这一篇未能载入，请重试。', true);
      return;
    }
    if (version !== navigationVersion) return;
  }
  showLoadNotice('', false);
  const switched = key !== activeFile;
  activeFile = key;
  sections = cache.get(key);
  active=indexFrom(params);
  const origin = citationAlbum(params) || citationOrigin(params) || '';
  if (switched) clearSearch();
  if (switched || el('catalog').dataset.origin !== origin) {
    renderCatalog();
    el('catalog').dataset.origin = origin;
  }
  const total=sections.length;
  for(const a of el('catalog').querySelectorAll('[aria-current]')) a.removeAttribute('aria-current');
  const chosen=el('catalog').children[active].querySelector('a');
  chosen.setAttribute('aria-current','location');
  const directory=el('directory');
  if (!directory.hidden) directory.scrollTop += chosen.getBoundingClientRect().top-directory.getBoundingClientRect().top-directory.clientHeight*.32;
  const label=file.selectedOptions[0].textContent.split(' · ');
  el('volumeKind').textContent=label.length>1?label[0]:'文库选读';
  el('volumeTitle').textContent=label[1] || label[0];
  el('readerShelfVolume').textContent=label[1] || label[0];
  el('ordinal').textContent='第 '+(active+1)+' / '+total+' 节';
  el('progress').max=total; el('progress').value=active+1;
  el('prev').disabled=active===0;
  el('next').disabled=active===total-1;
  el('raw').href=paths[key];
  updateCitation(params, label[0]);
  const requestedLine = showContent(params.get('art'));
  save('place',hashFor(key,active));
  updateRibbon();
  if (requestedLine) {
    if (compact.matches) setShelf(false);
    requestedLine.tabIndex = -1;
    requestedLine.focus({preventScroll:true});
    requestedLine.scrollIntoView({block:'start'});
  } else if (scrollOnNavigate || params.has('quote')) {
    if (compact.matches) setShelf(false);
    el('page').focus({preventScroll:true});
    const match=term && (el('content').querySelector('mark') || el('page').querySelector('mark'));
    if (match) match.scrollIntoView({block:'center'});
    else el('page').scrollIntoView({block:'start'});
  }
  scrollOnNavigate=false;
}

file.onchange = () => {
  scrollOnNavigate = false;
  location.hash = withOrigin(new URLSearchParams({file:file.value}).toString());
};
el('retry').onclick = loadLocation;
find.oninput=()=>{term=find.value.trim();catalogOpen=!!term || !compact.matches;updateResults();showContent();};
find.onfocus=()=>{if(term){catalogOpen=true;updateDirectory();}};
el('catalogToggle').onclick=()=>{
  catalogOpen=!catalogOpen;
  updateDirectory();
};
shelfToggle.onclick=()=>setShelf(!shelfOpen);
shelfPanel.addEventListener('keydown',event=>{
  if (event.key !== 'Escape' || !compact.matches || !shelfOpen) return;
  event.preventDefault();
  setShelf(false);
  shelfToggle.focus();
});
compact.addEventListener('change',()=>{
  const hadShelfFocus=shelfPanel.contains(document.activeElement);
  setShelf(compact.matches && hadShelfFocus);
});
updateShelf();
document.querySelector('.reader-skip').onclick=event=>{
  event.preventDefault();
  el('page').focus();
};
el('prev').onclick=()=>navigate(activeFile,active-1);
el('next').onclick=()=>navigate(activeFile,active+1);
el('back').onclick=e=>{e.preventDefault();window.scrollTo(0,0);};
let fontSize=Math.min(24,Math.max(16,Number(recall('size'))||18));
function applyType() {
  document.documentElement.style.setProperty('--read-size',fontSize+'px');
  el('smaller').disabled=fontSize<=16; el('larger').disabled=fontSize>=24;
}
for(const [id,step] of [['smaller',-2],['larger',2]]) {
  el(id).onclick=()=>{fontSize+=step;save('size',String(fontSize));applyType();};
}
function applyTheme(night) {
  document.body.classList.toggle('night',night);
  el('theme').setAttribute('aria-pressed',String(night));
  el('theme').textContent=night?'日间':'夜读';
}
el('theme').onclick=()=>{
  const night=!document.body.classList.contains('night');
  applyTheme(night);save('night',night?'1':'0');
};
applyType();applyTheme(recall('night')==='1');
window.addEventListener('hashchange',loadLocation);
loadLocation();
