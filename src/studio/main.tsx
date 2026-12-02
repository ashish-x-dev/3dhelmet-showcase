/**
 * Dev-only product studio (not part of the site build): renders the real helmet
 * model on a transparent background for product images. Driven by
 * scripts/render-products.mjs through window.__shoot().
 */
import { Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { Studio } from '../three/Experience'
import { Helmet, type HelmetHandle } from '../three/Helmet'
import type { FinishId } from '../three/rig'

export type Shot = {
  finish: FinishId
  rx?: number
  ry?: number
  s?: number
  x?: number
  y?: number
  explode?: number
  reveal?: string[]
  only?: string[]
  shadow?: boolean
}
type Pending = Shot & { resolve: (url: string) => void }

function Take({ shot }: { shot: Pending }) {
  const helmet = useRef<HelmetHandle>(null)
  const frames = useRef(0)
  const { gl } = useThree()
  useFrame(() => {
    helmet.current?.update(10, shot.finish, shot.explode ?? 0)
    if (++frames.current === 12) shot.resolve(gl.domElement.toDataURL('image/png'))
  })
  const s = shot.s ?? 2.4
  return (
    <>
      <group position={[shot.x ?? 0, shot.y ?? 0, 0]} rotation={[shot.rx ?? 0.08, shot.ry ?? -0.62, 0]} scale={s}>
        <Helmet ref={helmet} initialFinish={shot.finish} reveal={shot.reveal} only={shot.only} />
      </group>
      {shot.shadow !== false && <ContactShadows position={[shot.x ?? 0, (shot.y ?? 0) - 0.36 * s, 0]} scale={4 * s} blur={2.6} far={1.2 * s} opacity={0.45} resolution={1024} />}
    </>
  )
}

function App() {
  const [shot, setShot] = useState<Pending | null>(null)
  useEffect(() => {
    ;(window as unknown as { __shoot: (s: Shot) => Promise<string> }).__shoot = (s) =>
      new Promise((resolve) => setShot({ ...s, resolve }))
  }, [])
  return (
    <Canvas
      dpr={1}
      gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true, toneMapping: THREE.AgXToneMapping }}
      camera={{ fov: 20, position: [0, 0, 11], near: 0.5, far: 60 }}
      onCreated={({ scene }) => (scene.background = null)}
    >
      <Studio />
      <directionalLight position={[3, 5, 4]} intensity={1.8} />
      <Suspense fallback={null}>{shot && <Take key={JSON.stringify({ ...shot, resolve: 0 })} shot={shot} />}</Suspense>
    </Canvas>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
