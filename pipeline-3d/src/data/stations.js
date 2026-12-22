import { PURPLE, YELLOW } from './palette.js'

export const stations = [
  { id: 'build', name: 'BUILD', color: '#5B9BD5', position: [-3.9, 0, 6.5] },
  { id: 'test', name: 'TEST', color: PURPLE, position: [-1.95, 0, 1.95] },
  { id: 'deploy', name: 'DEPLOY', color: '#5FAF78', position: [0, 0, -2.6] },
  { id: 'production', name: 'PRODUCTION', color: YELLOW, labelColor: '#14202E', position: [1.95, 0, -7.15] },
]
