import { socials, stations } from './content.js';

const station = (label) => stations.find((s) => s.label === label);
const social = (label) => socials.find((s) => s.label === label);

export const sections = [
  {
    nav: 'Perfil',
    side: 'left',
    kicker: 'Origen',
    title: 'Rodrigo Alvear Yévenes',
    role: 'Ingeniero DevOps Senior',
    lead: 'Automatizo el camino del código desde el desarrollo hasta producción, con CI/CD, contenedores y nube.',
    more: 'Conocer mi perfil',
    panelTitle: 'Perfil',
    blocks: [{ text: station('Perfil').lead }],
  },
  {
    nav: 'Experiencia',
    side: 'left',
    kicker: 'Órbitas recorridas',
    title: 'Experiencia laboral',
    lead: 'Del desarrollo de software a DevOps, con foco en la entrega continua para la banca.',
    timeline: [
      ['2021 – hoy', 'DevOps Engineer Senior', 'BCI'],
      ['2019 – 2021', 'DevOps Release Manager', 'VUNIC · BCI'],
      ['2019', 'DevOps Practitioner', 'SENTRA · BCI'],
      ['2018 – 2019', 'Desarrollo de software', 'Everis · CMA CGM'],
    ],
    more: 'Ver trayectoria y formación',
    panelTitle: 'Experiencia y formación',
    blocks: [...station('Experiencia').blocks, ...station('Formación').blocks],
  },
  {
    nav: 'Habilidades',
    side: 'right',
    kicker: 'Constelación técnica',
    title: 'Habilidades y tecnologías',
    lead: 'La constelación traza el recorrido de una entrega: versionar, integrar, empaquetar, orquestar y desplegar.',
    chips: ['Linux', 'Python', 'Java', 'C#', 'Groovy', 'Bitbucket', 'Jira', 'Scrum'],
    more: 'Ver certificaciones e idiomas',
    panelTitle: 'Habilidades, certificaciones e idiomas',
    blocks: ['Dominio tecnológico', 'Certificaciones', 'Idiomas'].flatMap((label) =>
      station(label).blocks.map((block) => ({ heading: station(label).title, ...block })),
    ),
  },
  {
    nav: 'Contacto',
    side: 'left',
    kicker: 'De vuelta a la Tierra',
    title: 'Conversemos',
    lead: 'Estoy en Santiago de Chile. Escríbeme para hablar de DevOps, automatización o gestión de releases.',
    tiles: [
      { label: 'Correo', href: social('Email').href, icon: 'M3 6h18v12H3zM3 7l9 7 9-7' },
      social('GitHub'),
      social('LinkedIn'),
    ],
    cta: { label: 'Enviar un correo', href: social('Email').href },
    more: 'Teléfono y CV en texto',
    panelTitle: 'Contacto',
    blocks: station('Contacto').blocks,
  },
  {
    nav: 'Proyectos',
    side: 'showcase',
    kicker: 'Horizonte de eventos',
    title: 'Proyectos destacados',
    lead: 'Dos juegos 3D hechos con código. Entra y bate tu récord.',
    projects: [
      {
        heading: 'Pista Turbo',
        meta: 'Juego · Three.js',
        text: 'Carrera contrarreloj: junta monedas, gemas y trofeos, rompe cajas y llega a la meta.',
        link: { label: 'Jugar', href: './carreras/' },
      },
      {
        heading: 'Pipeline Defender',
        meta: 'Juego · React Three Fiber',
        text: 'Aplasta los bugs antes de que lleguen a producción y deja pasar los commits.',
        link: { label: 'Jugar', href: './pipeline/' },
      },
    ],
  },
];
