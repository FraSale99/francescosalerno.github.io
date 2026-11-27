'use strict';

document.documentElement.classList.add('js');
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('.navigation');
const header = document.querySelector('.masthead');
const hero = document.querySelector('.hero');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const compact = window.matchMedia('(max-width: 720px)');
menu.hidden = false;

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('expanded', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!header.contains(event.target)) setMenu(false);
});
compact.addEventListener('change', () => setMenu(false));

const sectionLinks = Array.from(nav.querySelectorAll('a[href^="#"]')).map(link => ({
  link, section: document.querySelector(link.hash)
}));
let pendingScroll = false;
function updateScroll() {
  pendingScroll = false;
  if (!hero) return;
  const heroBottom = hero.getBoundingClientRect().bottom;
  const headerLimit = document.querySelector('.nav-wrap').offsetTop + menu.offsetHeight;
  header.classList.toggle('scrolled', heroBottom < Math.max(90, headerLimit));
  if (heroBottom > -60 && !motion.matches) {
    const offset = Math.min(12, Math.max(window.scrollY, 0) * 0.037);
    hero.style.setProperty('--portrait-drift', offset.toFixed(1) + 'px');
  }
  let active;
  for (const item of sectionLinks) {
    if (item.section.getBoundingClientRect().top < Math.max(145, innerHeight * 0.25)) active = item;
  }
  for (const item of sectionLinks) {
    if (item === active) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  }
}
function scheduleScroll() {
  if (pendingScroll) return;
  pendingScroll = true;
  requestAnimationFrame(updateScroll);
}
window.addEventListener('scroll', scheduleScroll, {passive: true});
window.addEventListener('resize', scheduleScroll);
window.addEventListener('pageshow', scheduleScroll);
scheduleScroll();

const filters = document.querySelector('.filters');
const papers = [...document.querySelectorAll('.paper')];
if (filters) filters.hidden = false;
filters?.addEventListener('click', event => {
  const chosen = event.target.closest('button[data-filter]');
  if (!chosen) return;
  const kind = chosen.dataset.filter;
  filters.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button === chosen)));
  let shown = 0;
  for (const paper of papers) {
    paper.hidden = kind !== 'all' && paper.dataset.kind !== kind;
    if (!paper.hidden) shown++;
  }
  document.getElementById('paper-status').textContent = shown + ' papers shown.';
});

document.querySelectorAll('.experiment').forEach(figure => {
  const controls = figure.querySelector('.range-controls');
  const range = controls.querySelector('input');
  const button = controls.querySelector('button');
  const playLabel = button.getAttribute('aria-label');
  let animation;
  function stop() {
    cancelAnimationFrame(animation);
    animation = undefined;
    button.classList.remove('playing');
    button.setAttribute('aria-label', playLabel);
  }
  controls.hidden = false;
  button.addEventListener('click', () => {
    if (animation !== undefined) { stop(); return; }
    const initial = range.valueAsNumber === 100 ? 0 : range.valueAsNumber;
    const start = performance.now();
    button.classList.add('playing');
    button.setAttribute('aria-label', playLabel.replace('Play', 'Pause'));
    function step(now) {
      range.value = String(Math.min(100, Math.round(initial + (now - start) / 42)));
      range.dispatchEvent(new Event('input'));
      if (range.valueAsNumber < 100) animation = requestAnimationFrame(step);
      else stop();
    }
    animation = requestAnimationFrame(step);
  });
  range.addEventListener('pointerdown', stop);
  range.addEventListener('keydown', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { if (!entries[0].isIntersecting) stop(); }).observe(figure);
  }
});
