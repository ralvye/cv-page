import { useCallback, useEffect, useRef, useState } from 'react'
import ExperienceScene from './components/ExperienceScene.jsx'
import { MAX_LIVES, TYPES } from './data/rules.js'

const BEST_KEY = 'pipeline-defender-record'

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

function Stat({ label, children }) {
  return (
    <div className="glass-panel min-w-[80px] px-3 py-1.5 text-center">
      <p className="text-[10px] font-bold uppercase tracking-widest text-navy/60">{label}</p>
      <p className="text-xl font-black tabular-nums text-navy">{children}</p>
    </div>
  )
}

function Overlay({ children }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-auto bg-navy/45 p-4 backdrop-blur-sm">
      <div className="glass-panel w-[min(440px,100%)] p-6 text-center">{children}</div>
    </div>
  )
}

function PlayButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 rounded-full bg-navy px-8 py-3 text-sm font-black uppercase tracking-widest text-white hover:bg-build-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-build"
    >
      {children}
    </button>
  )
}

export default function App() {
  const [status, setStatus] = useState('ready')
  const [hud, setHud] = useState({ score: 0, lives: MAX_LIVES, level: 1, multiplier: 1 })
  const [result, setResult] = useState(null)
  const [pops, setPops] = useState([])
  const [best, setBest] = useState(readBest)
  const popId = useRef(0)
  const bestRef = useRef(best)

  useEffect(() => {
    bestRef.current = best
  }, [best])

  const handlePop = useCallback((x, y, points) => {
    const id = ++popId.current
    setPops((list) => [...list.slice(-6), { id, x, y, points }])
  }, [])

  const handleOver = useCallback((summary) => {
    const record = summary.score > bestRef.current
    if (record) {
      setBest(summary.score)
      try {
        localStorage.setItem(BEST_KEY, String(summary.score))
      } catch {
        // sin almacenamiento: el récord dura solo esta sesión
      }
    }
    setResult({ ...summary, record })
    setStatus('over')
  }, [])

  return (
    <div className="relative h-full w-full select-none">
      <ExperienceScene status={status} onUpdate={setHud} onPop={handlePop} onOver={handleOver} />

      <a href="../" className="glass-panel absolute left-3 top-3 z-40 px-3 py-1.5 text-xs font-bold text-navy">
        ← Volver
      </a>

      {status !== 'ready' && (
        <div className="pointer-events-none absolute left-1/2 top-14 z-10 flex -translate-x-1/2 gap-2 md:top-3">
          <Stat label="Puntos">{hud.score}</Stat>
          <Stat label="Vidas">
            <span aria-label={`${hud.lives} vidas`} className="text-[#d93a3f]">
              {'♥'.repeat(hud.lives)}
              <span className="text-navy/20">{'♥'.repeat(MAX_LIVES - hud.lives)}</span>
            </span>
          </Stat>
          <Stat label="Nivel">{hud.level}</Stat>
          <Stat label="Récord">{Math.max(best, hud.score)}</Stat>
        </div>
      )}
      {status === 'playing' && hud.multiplier > 1 && (
        <p className="pointer-events-none absolute left-1/2 top-32 z-10 -translate-x-1/2 whitespace-nowrap text-xl font-black text-navy md:top-20">
          Combo x{hud.multiplier}
        </p>
      )}

      {pops.map((pop) => (
        <span
          key={pop.id}
          className={`pop ${pop.points < 0 ? 'text-[#c01f26]' : 'text-navy'}`}
          style={{ left: pop.x, top: pop.y }}
          onAnimationEnd={() => setPops((list) => list.filter((p) => p.id !== pop.id))}
        >
          {pop.points > 0 ? `+${pop.points}` : pop.points}
        </span>
      ))}

      {status === 'ready' && (
        <Overlay>
          <h1 className="text-3xl font-black uppercase text-navy">Pipeline Defender</h1>
          <p className="mt-1 text-sm text-navy/70">Que ningún bug llegue a producción.</p>
          <ul className="mt-4 space-y-2 text-left text-xs text-navy/80">
            {Object.entries(TYPES).map(([id, type]) => (
              <li key={id} className="flex items-center gap-3">
                <span className="h-4 w-4 shrink-0 rounded" style={{ backgroundColor: type.color }} />
                <span>
                  <b className="text-navy">{type.label}.</b> {type.hint}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-navy/60">Encadena aciertos para multiplicar (hasta x5). Récord: {best}</p>
          <PlayButton onClick={() => setStatus('playing')}>Jugar</PlayButton>
        </Overlay>
      )}

      {status === 'over' && result && (
        <Overlay>
          <h2 className="text-2xl font-black text-navy">Producción caída</h2>
          <p className="mt-2 text-5xl font-black text-build-deep">{result.score}</p>
          <p className="text-sm text-navy/70">{result.record ? '🏆 Nuevo récord' : `Récord: ${best}`}</p>
          <ul className="mt-3 text-sm text-navy/80">
            <li>Nivel alcanzado: {result.level}</li>
            <li>Commits desplegados: {result.tally.deployed ?? 0}</li>
            <li>Bugs aplastados: {(result.tally.bug ?? 0) + (result.tally.critical ?? 0)}</li>
            <li>Hotfixes: {result.tally.hotfix ?? 0}</li>
          </ul>
          <PlayButton onClick={() => setStatus('playing')}>Jugar de nuevo</PlayButton>
        </Overlay>
      )}
    </div>
  )
}
