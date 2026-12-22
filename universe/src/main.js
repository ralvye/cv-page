import './style.css';
import { createSpace } from './space.js';
import { sections } from './sections.js';

const $ = (selector) => document.querySelector(selector);
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAST = sections.length - 1;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function link({ label, href }, className = '') {
  const external = href.startsWith('http');
  return el('a', { href, className, textContent: label, ...(external && { target: '_blank', rel: 'noopener' }) });
}

function icon({ icon: stroke, logo }) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  if (logo) svg.classList.add('filled');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', logo ?? stroke);
  svg.append(path);
  return svg;
}

function curvedTitle(title, subtitle) {
  const wrap = el('div', { className: 'arc', ariaHidden: 'true' });
  wrap.innerHTML = `
    <svg viewBox="0 0 600 240">
      <path id="arc-title" d="M 60 236 A 240 205 0 0 1 540 236" />
      <path id="arc-sub" d="M 92 240 A 208 172 0 0 1 508 240" />
      <text><textPath href="#arc-title" startOffset="50%"></textPath></text>
      <text class="sub"><textPath href="#arc-sub" startOffset="50%"></textPath></text>
    </svg>`;
  const [main, sub] = wrap.querySelectorAll('textPath');
  main.textContent = `04. ${title}`;
  sub.textContent = subtitle;
  return wrap;
}

function exploreButton(index, props) {
  const button = el('button', { type: 'button', ...props });
  button.addEventListener('click', () => openPanel(index));
  return button;
}

function buildScene(section, index) {
  const heading = el(
    'h2',
    {},
    el('span', { className: 'num', textContent: `0${index + 1}.` }),
    ' ',
    el('span', { textContent: section.title }),
  );
  const content = el('div', { className: 'content' });

  if (index === 3) {
    heading.className = 'sr';
    content.append(
      heading,
      curvedTitle(section.title, section.subtitle),
      exploreButton(index, { className: 'hole', ariaLabel: 'Explorar proyectos' }),
    );
  } else {
    content.append(heading);
    if (section.card) {
      const lines = section.card.map((textContent) => el('span', { textContent }));
      const card = exploreButton(index, { className: 'card' });
      card.append(...lines);
      content.append(card);
    }
    if (section.subtitle) content.append(el('p', { textContent: section.subtitle }));
    if (section.tiles) {
      const tiles = section.tiles.map((tile) => {
        const node = tile.href
          ? link(tile, 'tile')
          : exploreButton(index, { className: 'tile', textContent: tile.label });
        node.prepend(icon(tile));
        return node;
      });
      content.append(el('div', { className: 'tiles' }, ...tiles));
    }
    if (section.cta) content.append(link(section.cta, 'cta'));
    if (!section.card) content.append(exploreButton(index, { className: 'explore', textContent: 'Ver detalle' }));
  }
  return el('section', { className: `scene scene-${index}` }, content);
}

function openPanel(index) {
  const section = sections[index];
  $('#panel-title').textContent = section.title.replace('\n', ' ');
  $('#panel-body').replaceChildren(
    ...section.blocks.map((block, i) =>
      el(
        'article',
        {},
        block.heading && block.heading !== section.blocks[i - 1]?.heading && el('h3', { textContent: block.heading }),
        block.meta && el('small', { textContent: block.meta }),
        block.text && el('p', { textContent: block.text }),
        block.items && el('ul', {}, ...block.items.map((textContent) => el('li', { textContent }))),
        block.links && el('p', { className: 'links' }, ...block.links.map((l) => link(l))),
      ),
    ),
  );
  document.documentElement.classList.add('locked');
  $('#panel').showModal();
}

const panel = $('#panel');
$('#close').addEventListener('click', () => panel.close());
panel.addEventListener('click', (e) => e.target === panel && panel.close());
panel.addEventListener('close', () => document.documentElement.classList.remove('locked'));

const scenes = sections.map(buildScene);
$('#scenes').append(...scenes);

const scrollRatio = () => scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
const target = () => clamp(scrollRatio() * LAST, 0, LAST);

function goTo(index) {
  const top = (clamp(index, 0, LAST) / LAST) * (document.documentElement.scrollHeight - innerHeight);
  scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
}
const step = (delta) => goTo(Math.round(target()) + delta);

const nav = $('#nav');
const menu = $('#menu');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));

function navigate(event, index) {
  event.preventDefault();
  setMenu(false);
  goTo(index);
}
const navLinks = sections.map((s, i) => {
  const a = el('a', { href: `#${i}`, textContent: s.nav });
  a.addEventListener('click', (e) => navigate(e, i));
  return a;
});
nav.append(...navLinks);
$('.logo').addEventListener('click', (e) => navigate(e, 0));

document.querySelectorAll('[data-step]').forEach((button) =>
  button.addEventListener('click', () => step(Number(button.dataset.step))),
);
$('#fab').addEventListener('click', () => (Math.round(target()) === LAST ? goTo(0) : step(1)));
$('#track').addEventListener('click', (e) => {
  const box = e.currentTarget.getBoundingClientRect();
  goTo(Math.round(((e.clientY - box.top) / box.height) * LAST));
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setMenu(false);
  const delta = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!delta || panel.open) return;
  e.preventDefault();
  step(delta);
});

let space = null;
try {
  space = createSpace($('#space'));
} catch (error) {
  console.warn('WebGL no disponible', error);
}
const resize = () => space?.resize(innerWidth, innerHeight);
addEventListener('resize', resize);
resize();

let progress = target();
let previous = performance.now();

function frame(now) {
  const dt = Math.min(Math.max((now - previous) / 1000, 0.001), 0.05);
  previous = now;
  const before = progress;
  progress += (target() - progress) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 5));
  const speed = Math.abs(progress - before) / dt;

  scenes.forEach((scene, i) => {
    const t = progress - i;
    const opacity = clamp(1 - (Math.abs(t) - 0.12) / 0.33);
    scene.style.opacity = opacity;
    scene.style.visibility = opacity ? 'visible' : 'hidden';
    scene.inert = opacity < 0.5;
    const scale = reducedMotion ? 1 : t > 0 ? 1 + t * t * 6 : 1 + t * 0.7;
    scene.firstElementChild.style.transform = `scale(${scale})`;
  });

  // Oscurece el paso por el horizonte de eventos hacia el contacto
  $('#veil').style.opacity = clamp((1 - Math.abs(progress - 3.6) / 0.3) * 1.3);

  const active = Math.round(progress);
  navLinks.forEach((a, i) => a.toggleAttribute('aria-current', i === active));
  $('#thumb').style.height = `${(progress / LAST) * 100}%`;
  $('#percent').textContent = `${Math.round((progress / LAST) * 100)}%`;
  $('#fab').classList.toggle('up', active === LAST);
  $('#mouse').classList.toggle('hidden', active === LAST);

  space?.render(progress, reducedMotion ? 0 : now / 1000, reducedMotion ? 0 : speed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
