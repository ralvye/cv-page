export const MAX_LIVES = 3

export const TYPES = {
  commit: { label: 'Commit', hint: 'Déjalo llegar: +10 · si lo aplastas: −20', color: '#3FBF6F', click: -20, arrive: 10, hits: 1, speed: 1 },
  bug: { label: 'Bug', hint: 'Aplástalo: +50 · si llega a producción: −1 vida', color: '#E5484D', click: 50, hits: 1, speed: 1, damage: true },
  critical: { label: 'Bug crítico', hint: 'Dos golpes: +150 · es más rápido', color: '#8A6CC8', click: 150, hits: 2, speed: 1.35, damage: true },
  hotfix: { label: 'Hotfix', hint: 'Tócalo: +100 y recuperas una vida', color: '#E0BC62', click: 100, hits: 1, speed: 1.5 },
}
