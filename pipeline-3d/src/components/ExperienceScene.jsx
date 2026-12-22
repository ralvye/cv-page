import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Grid, Lightformer, OrthographicCamera, RoundedBox } from '@react-three/drei'
import { CANVAS } from '../data/palette.js'
import { stations } from '../data/stations.js'
import { createGrainTexture } from '../utils/grainTexture.js'
import FactoryDecor from './FactoryDecor.jsx'
import GameItems from './GameItems.jsx'
import Inspectors from './Inspectors.jsx'
import PipelineStations from './PipelineStations.jsx'

const PLATFORM_ROTATION = Math.PI / 4
const LANDSCAPE_VIEW = { position: [12, 12, 12], target: [-1, 0.8, -0.3] }
const PORTRAIT_VIEW = { position: [-2.8, 16.8, 3.9], target: [-0.5, 0.8, -1.5] }
const DESIGN_WIDTH = 20
const DESIGN_HEIGHT = 11

function FitCamera() {
  const size = useThree((state) => state.size)
  // En vertical la cámara mira a lo largo de la cinta, para que las figuras se vean grandes
  const portrait = size.width < size.height
  const zoom = portrait
    ? Math.min(size.width / 8, size.height / 22)
    : Math.max(12, Math.min(size.width / DESIGN_WIDTH, size.height / DESIGN_HEIGHT))

  // La cámara es fija: arrastrar no debe mover el tablero mientras se juega
  const view = portrait ? PORTRAIT_VIEW : LANDSCAPE_VIEW

  return (
    <OrthographicCamera
      key={portrait ? 'portrait' : 'landscape'}
      makeDefault
      position={view.position}
      onUpdate={(camera) => camera.lookAt(...view.target)}
      near={0.1}
      far={200}
      zoom={zoom}
    />
  )
}

function Platform() {
  const gl = useThree((state) => state.gl)
  const { map: grain, bumpMap } = useMemo(
    () => createGrainTexture([10, 6], gl.capabilities.getMaxAnisotropy()),
    [gl],
  )
  useEffect(() => () => {
    grain.dispose()
    bumpMap.dispose()
  }, [grain, bumpMap])

  return (
    <group rotation={[0, PLATFORM_ROTATION, 0]}>
      <RoundedBox args={[30, 0.5, 18]} radius={0.2} smoothness={4} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial color="#5E9CC4" roughness={0.8} />
      </RoundedBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[30, 18]} />
        <meshStandardMaterial color="#A9C9DE" roughness={0.9} map={grain} bumpMap={bumpMap} bumpScale={1.5} />
      </mesh>
      <Grid
        args={[30, 18]}
        cellSize={1.5}
        cellThickness={0.5}
        cellColor="#A9CDE3"
        sectionSize={6}
        sectionThickness={0.8}
        sectionColor="#8DBBD9"
        fadeDistance={40}
        fadeStrength={1}
        position={[0, 0.02, 0]}
      />
    </group>
  )
}

export default function ExperienceScene({ status, onUpdate, onPop, onOver }) {
  const arrivals = useRef(stations.map(() => -Infinity))

  return (
    <Canvas
      orthographic
      flat
      shadows="percentage"
      dpr={[1, 2]}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={[CANVAS]} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={['#FFFFFF', '#5E9CC4', 0.9]} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={1.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={50}
      />

      <Suspense fallback={null}>
        <Environment environmentIntensity={0.5}>
          <Lightformer form="rect" intensity={1.5} position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
          <Lightformer form="rect" intensity={0.6} color={CANVAS} position={[-10, 4, 8]} scale={[12, 6, 1]} />
        </Environment>
        <Platform />
        <PipelineStations arrivals={arrivals} />
        <GameItems arrivals={arrivals} status={status} onUpdate={onUpdate} onPop={onPop} onOver={onOver} />
        <FactoryDecor />
        <Inspectors />
        <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={30} blur={2.5} far={6} color="#2B5C86" />
      </Suspense>

      <FitCamera />
    </Canvas>
  )
}
