import { socials, stations } from '../../source/src/content.js';

const station = (label) => stations.find((s) => s.label === label);
const social = (label) => socials.find((s) => s.label === label);

export const sections = [
  {
    nav: 'Perfil',
    title: 'PERFIL & SOBRE MÍ',
    card: ['Rodrigo Alvear Yévenes', 'Ingeniero DevOps Senior'],
    blocks: [{ text: station('Perfil').lead }],
  },
  {
    nav: 'Experiencia',
    title: 'EXPERIENCIA\nLABORAL',
    subtitle: 'Proyectos & Trayectoria',
    blocks: [...station('Experiencia').blocks, ...station('Formación').blocks],
  },
  {
    nav: 'Habilidades',
    title: 'HABILIDADES Y\nTECNOLOGÍAS',
    tiles: [
      { label: 'CI/CD', icon: 'M4 12a8 8 0 0 1 14-5l2 2m0-5v5h-5M20 12a8 8 0 0 1-14 5l-2-2m0 5v-5h5' },
      { label: 'Cloud', icon: 'M7 18a5 5 0 1 1 .8-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z' },
      { label: 'Código', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
    ],
    blocks: ['Dominio tecnológico', 'Certificaciones', 'Idiomas'].flatMap((label) =>
      station(label).blocks.map((block) => ({ heading: station(label).title, ...block })),
    ),
  },
  {
    nav: 'Proyectos',
    title: 'PROYECTOS DESTACADOS',
    subtitle: 'Haz clic para explorar',
    blocks: [
      {
        heading: 'CV en 3D: pista de carreras',
        meta: 'Three.js · Vite',
        text: 'El CV convertido en un juego de conducción: cada icono de la pista abre una sección.',
        links: [{ label: 'Jugar', href: '../' }],
      },
      {
        heading: 'Pipeline CI/CD isométrico',
        meta: 'React · React Three Fiber',
        text: 'Portafolio donde cada etapa del pipeline (Build, Test, Deploy, Production) cuenta una parte de mi trayectoria.',
        links: [{ label: 'Ver código', href: 'https://github.com/ralvye/cv-page/tree/feat-pipeline-3d' }],
      },
      {
        heading: 'Universo CV',
        meta: 'Three.js · GLSL',
        text: 'Este viaje espacial controlado con el scroll, generado por completo con código.',
        links: [{ label: 'Repositorio', href: 'https://github.com/ralvye/cv-page' }],
      },
    ],
  },
  {
    nav: 'Contacto',
    title: 'CONTACTO & REDES',
    subtitle: 'Haz clic para explorar',
    tiles: [
      { label: 'Email', href: social('Email').href, icon: 'M3 6h18v12H3zM3 7l9 7 9-7' },
      social('GitHub'),
      social('LinkedIn'),
      { label: 'Portafolio', href: '../', icon: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18' },
    ],
    cta: { label: '¡Conectemos en el espacio!', href: social('Email').href },
    // cv.html se publica en la raíz del sitio, un nivel más arriba
    blocks: station('Contacto').blocks.map((block) =>
      block.links
        ? { links: block.links.map((l) => (l.href === '/cv.html' ? { ...l, href: '../cv.html' } : l)) }
        : block,
    ),
  },
];
