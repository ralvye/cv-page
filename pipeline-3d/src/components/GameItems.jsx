import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { stations } from '../data/stations.js'
import { PURPLE, YELLOW } from '../data/palette.js'
import { MAX_LIVES, TYPES } from '../data/rules.js'

const POINTS = stations.map((station) => new Vector3(...station.position))
const SEGMENTS = POINTS.length - 1
const CLEARANCE = 1.4
const POOL = 18
const LEVEL_SECONDS = 20

function pointAlongLine(progress, target) {
  const scaled = MathUtils.clamp(progress, 0, 1) * SEGMENTS
  const index = Math.min(Math.floor(scaled), SEGMENTS - 1)
  return target.lerpVectors(POINTS[index], POINTS[index + 1], scaled - index)
}

function pickKind(level) {
  const roll = Math.random()
  if (roll < 0.05) return 'hotfix'
  if (level > 1 && roll < 0.05 + Math.min(0.2, level * 0.04)) return 'critical'
  return roll < 0.55 ? 'bug' : 'commit'
}

function Legs({ color }) {
  return [-0.18, 0, 0.18].map((z) => (
    <mesh key={z} position={[0, -0.12, z]}>
      <boxGeometry args={[0.72, 0.04, 0.04]} />
      <meshStandardMaterial color={color} />
    </mesh>
  ))
}

// Cada casilla contiene las cuatro formas; solo se muestra la del tipo activo.
function Shapes({ shapes }) {
  return (
    <>
      <group ref={(node) => (shapes.commit = node)}>
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.42, 0.42]} />
          <meshStandardMaterial color="#3FBF6F" roughness={0.4} />
        </mesh>
      </group>
      <group ref={(node) => (shapes.bug = node)}>
        <mesh castShadow scale={[1, 0.8, 1.2]}>
          <icosahedronGeometry args={[0.28, 1]} />
          <meshStandardMaterial color="#E5484D" emissive="#E5484D" emissiveIntensity={0.3} flatShading />
        </mesh>
        <Legs color="#5A1518" />
      </group>
      <group ref={(node) => (shapes.critical = node)}>
        <mesh castShadow>
          <dodecahedronGeometry args={[0.42]} />
          <meshStandardMaterial color={PURPLE} emissive="#B000A0" emissiveIntensity={0.55} flatShading />
        </mesh>
        <Legs color="#2A0E3A" />
      </group>
      <group ref={(node) => (shapes.hotfix = node)}>
        <mesh castShadow>
          <octahedronGeometry args={[0.38]} />
          <meshStandardMaterial color={YELLOW} emissive={YELLOW} emissiveIntensity={0.8} metalness={0.5} />
        </mesh>
      </group>
    </>
  )
}

export default function GameItems({ arrivals, status, onUpdate, onPop, onOver }) {
  const nodes = useRef(Array.from({ length: POOL }, () => ({ group: null, shapes: {} })))
  const game = useRef(null)
  const items = useRef(Array.from({ length: POOL }, () => ({ active: false })))

  function fresh() {
    items.current.forEach((item) => (item.active = false))
    return {
      score: 0,
      lives: MAX_LIVES,
      combo: 0,
      level: 1,
      time: 0,
      spawnIn: 0.4,
      over: false,
      tally: {},
    }
  }

  function publish() {
    const { score, lives, combo, level } = game.current
    onUpdate({ score, lives, level, multiplier: multiplier(combo) })
  }

  const multiplier = (combo) => Math.min(5, 1 + Math.floor(combo / 5))

  function squash(event, i) {
    const item = items.current[i]
    const state = game.current
    if (status !== 'playing' || !item.active || !item.visible || !state || state.over) return
    event.stopPropagation()
    item.hits -= 1
    if (item.hits > 0) return
    item.active = false

    const type = TYPES[item.kind]
    let points = type.click
    if (points > 0) {
      state.combo += 1
      points *= multiplier(state.combo)
      state.tally[item.kind] = (state.tally[item.kind] ?? 0) + 1
      if (item.kind === 'hotfix') state.lives = Math.min(MAX_LIVES, state.lives + 1)
    } else {
      state.combo = 0
    }
    state.score = Math.max(0, state.score + points)
    onPop(event.nativeEvent.clientX, event.nativeEvent.clientY, points)
    publish()
  }

  function arrive(item) {
    const state = game.current
    item.active = false
    if (status !== 'playing') return
    const type = TYPES[item.kind]
    if (item.kind === 'commit') {
      state.score += type.arrive
      state.tally.deployed = (state.tally.deployed ?? 0) + 1
    } else if (type.damage) {
      state.lives -= 1
      state.combo = 0
    }
    publish()
    if (state.lives <= 0) {
      state.over = true
      onOver({ score: state.score, level: state.level, tally: state.tally })
    }
  }

  const lastStatus = useRef(null)

  useFrame((frame, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const now = frame.clock.elapsedTime
    if (lastStatus.current !== status) {
      if (status !== 'over') game.current = fresh()
      lastStatus.current = status
      publish()
    }
    const state = game.current
    const playing = status === 'playing' && !state.over

    if (playing) {
      state.time += delta
      const level = 1 + Math.floor(state.time / LEVEL_SECONDS)
      if (level !== state.level) {
        state.level = level
        publish()
      }
    }

    if (status !== 'over') {
      state.spawnIn -= delta
      if (state.spawnIn <= 0) {
        const item = items.current.find((candidate) => !candidate.active)
        if (item) {
          // En la pantalla de inicio solo pasan commits, como demostración
          const kind = playing ? pickKind(state.level) : 'commit'
          Object.assign(item, { active: true, kind, progress: 0, hits: TYPES[kind].hits, station: -1 })
        }
        state.spawnIn = Math.max(0.55, 1.5 - (state.level - 1) * 0.12)
      }
    }

    const speed = Math.min(0.14, 0.065 * (1 + (state.level - 1) * 0.12))
    items.current.forEach((item, i) => {
      const { group, shapes } = nodes.current[i]
      if (item.active && status !== 'over') {
        item.progress += delta * speed * TYPES[item.kind].speed
        const reached = Math.floor(item.progress * SEGMENTS)
        if (reached > item.station && reached < POINTS.length) {
          item.station = reached
          arrivals.current[reached] = now
        }
        if (item.progress >= 1) arrive(item)
      }
      if (!item.active) {
        item.visible = false
        group.visible = false
        return
      }
      pointAlongLine(item.progress, group.position)
      // Dentro de una estación el elemento está siendo procesado y no se puede tocar
      item.visible = POINTS.every((point) => point.distanceTo(group.position) >= CLEARANCE)
      group.visible = item.visible
      group.position.y = 0.45 + Math.abs(Math.sin(now * 7 + i)) * 0.07
      group.rotation.y = now * 1.5 + i
      group.scale.setScalar(item.hits < TYPES[item.kind].hits ? 0.75 : 1)
      for (const [kind, shape] of Object.entries(shapes)) shape.visible = kind === item.kind
    })
  })

  return nodes.current.map((node, i) => (
    <group key={i} ref={(element) => (node.group = element)} visible={false} onPointerDown={(e) => squash(e, i)}>
      <Shapes shapes={node.shapes} />
      {/* Zona de clic más grande que la figura */}
      <mesh>
        <sphereGeometry args={[0.7, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  ))
}
