'use strict';

const menu = document.getElementById('readingMenu');
const slot = document.getElementById('menuSlot');
const overview = document.querySelector('.overview');
const currentTopic = document.getElementById('currentTopic');
const mobile = matchMedia('(max-width: 650px)');
const headings = [...document.querySelectorAll('#first-day h2, .reading h2, .reading h3')];
let frame = 0;

function updateTopic() {
  frame = 0;
  if (!mobile.matches) return;
  // A section link leaves room for the sticky menu and the section’s top padding.
  const boundary = menu.querySelector('summary').offsetHeight + 84;
  const heading = headings.findLast(item => item.getClientRects().length && item.getBoundingClientRect().top <= boundary);
  const title = heading?.textContent || '';
  if (currentTopic.textContent !== title) currentTopic.textContent = title;
}
function queueUpdate() {
  if (mobile.matches && !frame) frame = requestAnimationFrame(updateTopic);
}
function positionMenu() {
  if (mobile.matches) overview.before(menu);
  else slot.append(menu);
  menu.open = !mobile.matches;
  updateTopic();
}
menu.addEventListener('click', event => {
  if (mobile.matches && event.target.closest('a')) menu.open = false;
});
mobile.addEventListener('change', positionMenu);
window.addEventListener('scroll', queueUpdate, {passive:true});
window.addEventListener('pageshow', queueUpdate);
window.addEventListener('hashchange', queueUpdate);
positionMenu();
