import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './style.css';
import { createSpace } from './space.js';
import { sections } from './sections.js';

const $ = (selector) => document.querySelector(selector);
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const pad = (n) => String(n).padStart(2, '0');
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

function buildScene(section, index) {
  const parts = [
    el('p', { className: 'kicker', textContent: `${pad(index + 1)} — ${section.kicker}` }),
    el('h2', { textContent: section.title }),
    section.role && el('p', { className: 'role', textContent: section.role }),
    el('p', { className: 'lead', textContent: section.lead }),
    section.timeline &&
      el(
        'ol',
        { className: 'timeline' },
        ...section.timeline.map(([years, role, company]) =>
          el(
            'li',
            {},
            el('time', { textContent: years }),
            el('strong', { textContent: role }),
            el('span', { textContent: company }),
          ),
        ),
      ),
    section.chips && el('ul', { className: 'chips' }, ...section.chips.map((c) => el('li', { textContent: c }))),
    section.tiles &&
      el(
        'div',
        { className: 'tiles' },
        ...section.tiles.map((tile) => {
          const node = link(tile, 'tile');
          node.prepend(icon(tile));
          return node;
        }),
      ),
    section.projects &&
      el(
        'div',
        { className: 'projects' },
        ...section.projects.map((project) =>
          el(
            'article',
            { className: 'project' },
            el('small', { textContent: project.meta }),
            el('h3', { textContent: project.heading }),
            el('p', { textContent: project.text }),
            link(project.link, 'go'),
          ),
        ),
      ),
  ].filter(Boolean);

  const actions = el('div', { className: 'actions' });
  if (section.cta) actions.append(link(section.cta, 'cta'));
  if (section.more) {
    const more = el('button', { type: 'button', className: section.cta ? 'text' : 'cta', textContent: section.more });
    more.addEventListener('click', () => openPanel(index));
    actions.append(more);
  }
  if (actions.childElementCount) parts.push(actions);

  const content = el('div', { className: 'content' }, ...parts);
  // Retardo escalonado de la animación de entrada
  parts.forEach((child, i) => child.style.setProperty('--i', i));
  return el('section', { className: `scene ${section.side}` }, content);
}

function openPanel(index) {
  const section = sections[index];
  $('#panel-title').textContent = section.panelTitle;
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
  // Proyectos es un apartado propio, separado del resto del menú
  const a = el('a', { href: `#${i}`, textContent: s.nav, className: s.projects ? 'apart' : '' });
  a.addEventListener('click', (e) => navigate(e, i));
  return a;
});
nav.append(...navLinks);
$('.logo').addEventListener('click', (e) => navigate(e, 0));

document.querySelectorAll('[data-step]').forEach((button) =>
  button.addEventListener('click', () => step(Number(button.dataset.step))),
);
$('#fab').addEventListener('click', () => goTo(0));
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

let readyAt = 0;
function reveal() {
  if (readyAt) return;
  readyAt = performance.now();
  document.documentElement.classList.add('ready');
}

let space = null;
async function start() {
  // Las etiquetas 3D se dibujan en un canvas y necesitan la fuente ya cargada
  await document.fonts.load("500 44px 'JetBrains Mono Variable'").catch(() => {});
  try {
    space = createSpace($('#space'), reveal);
    space.resize(innerWidth, innerHeight);
  } catch (error) {
    console.warn('WebGL no disponible', error);
    reveal();
  }
}
start();
addEventListener('resize', () => space?.resize(innerWidth, innerHeight));
// Si una textura tarda demasiado, se muestra igualmente la página
setTimeout(reveal, 8000);

let progress = target();
let previous = performance.now();

function frame(now) {
  const dt = Math.min(Math.max((now - previous) / 1000, 0.001), 0.05);
  previous = now;
  const before = progress;
  progress += (target() - progress) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2));
  const speed = Math.abs(progress - before) / dt;

  scenes.forEach((scene, i) => {
    const t = progress - i;
    const opacity = clamp(1 - (Math.abs(t) - 0.14) / 0.3);
    scene.style.opacity = opacity;
    scene.style.visibility = opacity ? 'visible' : 'hidden';
    scene.inert = opacity < 0.5;
    scene.classList.toggle('active', readyAt > 0 && Math.abs(t) < 0.34);
    scene.firstElementChild.style.scale = reducedMotion ? 1 : 1 + t * (t > 0 ? 0.5 : 0.25);
  });

  const active = Math.round(progress);
  navLinks.forEach((a, i) => a.toggleAttribute('aria-current', i === active));
  $('#thumb').style.height = `${(progress / LAST) * 100}%`;
  $('#counter').textContent = `${pad(active + 1)}/${pad(sections.length)}`;
  $('#fab').classList.toggle('show', active === LAST);
  $('#mouse').classList.toggle('hidden', active !== 0);

  const intro = reducedMotion ? 0 : readyAt ? Math.pow(1 - clamp((now - readyAt) / 2600), 3) : 1;
  space?.render(progress, reducedMotion ? 0 : now / 1000, reducedMotion ? 0 : speed, intro);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
