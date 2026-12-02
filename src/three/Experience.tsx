import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor, useProgress } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { easing } from 'maath'
import { visualScroll, triggerPos, prefersReducedMotion } from '../lib/gsap'
import { preloadStore } from '../lib/preload'
import { Helmet, type HelmetHandle } from './Helmet'
import { rig, resolveStops, STOPS, type FinishId, type PartLabel, type Pose } from './rig'

const RESOLVED = resolveStops(STOPS)
const NUM_KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'explode', 'impact', 'glow', 'shadow', 'mx', 'my', 'ms'] as const
const CONTACT = 0.45 // impact progress at which the impactor touches the shell
const LABELS: PartLabel[] = ['visor', 'vents', 'shell', 'chin', 'liner', 'rear']
const ease = (t: number) => t * t * (3 - 2 * t)

/* soft radial sprite used for the back-light and the floor shadow */
function radialTexture(inner: string, outer: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Sample = { pose: Pose; bg: THREE.Color; gc: THREE.Color; finish: FinishId }

/** Interpolate the scroll-keyed poses at the current (smoothed) scroll position. */
function sample(out: Sample, colA: THREE.Color, colB: THREE.Color) {
  const y = visualScroll()
  let prev: (typeof RESOLVED)[number] | null = null
  let prevY = 0
  for (const s of RESOLVED) {
    const sy = triggerPos(s.st, s.p)
    if (sy === null) continue
    if (y <= sy) {
      if (!prev) return write(out, s.full, s.full, 0, colA, colB)
      const t = ease(Math.min(1, Math.max(0, (y - prevY) / Math.max(1, sy - prevY))))
      return write(out, prev.full, s.full, t, colA, colB)
    }
    prev = s
    prevY = sy
  }
  if (prev) write(out, prev.full, prev.full, 0, colA, colB)
}

function write(out: Sample, a: Pose, b: Pose, t: number, colA: THREE.Color, colB: THREE.Color) {
  for (const k of NUM_KEYS) out.pose[k] = a[k] + (b[k] - a[k]) * t
  out.bg.copy(colA.set(a.bg)).lerp(colB.set(b.bg), t)
  out.gc.copy(colA.set(a.gc)).lerp(colB.set(b.gc), t)
  const f = t < 0.5 ? a.finish : b.finish
  out.finish = f === 'user' ? rig.userFinish : f
}

function Rig() {
  const helmet = useRef<HelmetHandle>(null)
  const group = useRef<THREE.Group>(null)
  const glow = useRef<THREE.Mesh>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const impactor = useRef<THREE.Group>(null)
  const waves = useRef<THREE.Mesh[]>([])
  const { scene, camera, size } = useThree()
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const s = useMemo<Sample>(
    () => ({ pose: { ...RESOLVED[0].full }, bg: new THREE.Color(RESOLVED[0].full.bg), gc: new THREE.Color(), finish: 'pearl' }),
    [],
  )
  const tmp = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color(), v: new THREE.Vector3(), first: true }), [])
  const glowTex = useMemo(() => radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), [])
  const shadowTex = useMemo(() => radialTexture('rgba(0,0,0,1)', 'rgba(0,0,0,0)'), [])

  // the stage colour is painted by CSS behind a transparent canvas, so tone
  // mapping never greys out the page whites
  const stageEl = useMemo(() => document.getElementById('stage-bg'), [])
  const lastBg = useRef('')
  useEffect(() => {
    scene.background = null
  }, [scene])

  useFrame((state, dt) => {
    dt = Math.min(dt, 1 / 20)
    sample(s, tmp.a, tmp.b)
    const p = s.pose
    const g = group.current!
    const portrait = size.width < 768 || size.height > size.width * 1.05
    const cam = camera as THREE.PerspectiveCamera
    const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z
    const viewW = viewH * (size.width / size.height)
    const x = (portrait ? p.mx : p.x) * (viewW / 2)
    const y = (portrait ? p.my : p.y) * (viewH / 2)
    // landscape sizes by viewport height, portrait by width (the helmet is long)
    const sc = (portrait ? p.ms * viewW : p.s * viewH) * (0.72 + 0.28 * rig.intro)
    const t = state.clock.elapsedTime
    const sway = reduced ? 0 : Math.sin(t * 0.5) * 0.04
    const px = reduced ? 0 : rig.pointer.x * 0.18
    const py = reduced ? 0 : rig.pointer.y * 0.1
    const introSpin = (1 - rig.intro) * -1.6
    const introDrop = (1 - rig.intro) * -0.35 * viewH
    // Impact Lab: a damped recoil after the strike
    const after = Math.max(0, p.impact - CONTACT)
    const recoil = p.impact > CONTACT ? -Math.sin(after * 26) * Math.exp(-after * 9) * 0.07 * sc : 0

    const target = {
      pos: [x + recoil, y + introDrop + Math.sin(t * 0.8) * 0.02 * viewH * (reduced ? 0 : 1), 0] as [number, number, number],
      rot: [p.rx + py, p.ry + rig.userRY + px + sway + introSpin, p.rz] as [number, number, number],
    }
    const smooth = tmp.first || reduced ? 0 : 0.18
    easing.damp3(g.position, target.pos, smooth, dt)
    // per-axis (not shortest-angle) so the slider's full turns really spin
    easing.damp(g.rotation, 'x', target.rot[0], smooth + 0.05, dt)
    easing.damp(g.rotation, 'y', target.rot[1], smooth + 0.05, dt)
    easing.damp(g.rotation, 'z', target.rot[2], smooth + 0.05, dt)
    easing.damp3(g.scale, [sc, sc, sc], smooth, dt)
    tmp.first = false

    helmet.current?.update(dt, s.finish, p.explode)
    const hex = '#' + s.bg.getHexString()
    if (stageEl && hex !== lastBg.current) {
      lastBg.current = hex
      stageEl.style.backgroundColor = hex
    }
    rig.explode = p.explode

    // Impact Lab: steel impactor on a guide arm, then two shockwaves from the contact point
    const imp = impactor.current!
    const active = p.impact > 0.005 && p.impact < 0.995
    imp.visible = active
    const contactX = g.position.x + 0.5 * g.scale.y
    if (active) {
      const r = 0.13 * g.scale.y
      const approach = Math.min(1, p.impact / CONTACT)
      const inEase = 1 - Math.pow(1 - approach, 3)
      const back = after * 1.6 * g.scale.y
      imp.position.set(contactX + r + (1 - inEase) * viewW * 0.9 + back, g.position.y + 0.06 * g.scale.y, 0.05)
      imp.scale.setScalar(r)
    }
    waves.current.forEach((w, k) => {
      const tt = (after - k * 0.06) / 0.32
      const on = p.impact > CONTACT && tt > 0 && tt < 1
      w.visible = on
      if (!on) return
      w.position.set(contactX, g.position.y + 0.06 * g.scale.y, 0.4)
      w.scale.setScalar(g.scale.y * (0.06 + tt * 0.9))
      ;(w.material as THREE.MeshBasicMaterial).opacity = (1 - tt) * 0.85
    })

    // back-light + floor shadow follow the helmet
    const gm = glow.current!
    gm.position.set(g.position.x * 0.92, g.position.y + g.scale.y * 0.04, -3)
    gm.scale.setScalar(g.scale.y * 2.2)
    const glowMat = gm.material as THREE.MeshBasicMaterial
    glowMat.color.copy(s.gc)
    glowMat.opacity = p.glow * 0.3 * rig.intro
    const sm = shadow.current!
    sm.position.set(g.position.x, g.position.y - g.scale.y * 0.4, -0.6)
    sm.scale.set(g.scale.y * 1.15, g.scale.y * 0.22, 1)
    ;(sm.material as THREE.MeshBasicMaterial).opacity = p.shadow * (1 - p.explode * 0.5) * rig.intro

    // exploded-view labels: project the part anchors to the screen
    const show = Math.min(1, Math.max(0, (p.explode - 0.55) / 0.3))
    for (const id of LABELS) {
      const el = rig.labels[id]
      if (!el) continue
      if (show <= 0.001 || !helmet.current) {
        if (el.style.opacity !== '0') el.style.opacity = '0'
        continue
      }
      helmet.current.anchor(id, tmp.v).project(camera)
      const sx = (tmp.v.x * 0.5 + 0.5) * size.width
      const sy = (-tmp.v.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`
      el.style.opacity = String(show)
    }

    if (import.meta.env.DEV) (window as unknown as { __rig: unknown }).__rig = { rig, pose: p, fps: 1 / Math.max(dt, 1e-3) }
    if (!rig.ready) {
      rig.ready = true
      preloadStore.set({ ready: true })
    }
  })

  return (
    <>
      <mesh ref={glow} renderOrder={-2}>
        <planeGeometry />
        <meshBasicMaterial map={glowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={shadow} renderOrder={-1}>
        <planeGeometry />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group}>
        <Helmet ref={helmet} />
      </group>
      <group ref={impactor} visible={false}>
        <mesh>
          <sphereGeometry args={[1, 48, 32]} />
          <meshPhysicalMaterial color="#c9ced6" metalness={1} roughness={0.18} clearcoat={1} envMapIntensity={1.4} />
        </mesh>
        {/* guide arm of the drop rig */}
        <mesh position={[6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 10, 24]} />
          <meshStandardMaterial color="#2a2d33" metalness={0.8} roughness={0.35} />
        </mesh>
      </group>
      {[0, 1].map((k) => (
        <mesh
          key={k}
          ref={(m) => {
            if (m) waves.current[k] = m
          }}
          visible={false}
          renderOrder={2}
        >
          <ringGeometry args={[0.93, 1, 96]} />
          <meshBasicMaterial color="#e3141f" transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}

/* studio lighting: big softbox, side strips and soft rims, baked once into an env map */
export function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#24262b']} />
      <Lightformer form="rect" intensity={4.5} position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
      <Lightformer form="rect" intensity={3.2} position={[-5, 1.2, 2]} rotation-y={Math.PI / 2} scale={[3, 8, 1]} />
      <Lightformer form="rect" intensity={1.4} position={[5, 0.5, 3]} rotation-y={-Math.PI / 2} scale={[2, 6, 1]} />
      <Lightformer form="rect" intensity={2} position={[0, 1, 6]} scale={[6, 2, 1]} />
      <Lightformer form="rect" intensity={2} color="#ffffff" position={[-4, 0.4, -4]} target={[0, 0, 0]} scale={[0.6, 7, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#ff4a4f" position={[4.5, 0.2, -3.5]} target={[0, 0, 0]} scale={[0.4, 6, 1]} />
      <Lightformer form="ring" intensity={1.5} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={4} />
    </Environment>
  )
}

export default function Experience() {
  const [dpr, setDpr] = useState(() => Math.min(1.75, window.devicePixelRatio || 1))
  const [fx, setFx] = useState(true)
  const { progress } = useProgress()

  useEffect(() => {
    preloadStore.set({ loaded: Math.round(progress), total: 100 })
  }, [progress])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      rig.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      rig.pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <Canvas
      className="!fixed inset-0 !h-[100lvh] !w-full"
      style={{ position: 'fixed', zIndex: 0, pointerEvents: 'none' }}
      dpr={dpr}
      camera={{ fov: 20, position: [0, 0, 11], near: 0.5, far: 60 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: true, premultipliedAlpha: true, toneMapping: THREE.AgXToneMapping }}
      aria-hidden
    >
      <PerformanceMonitor
        onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1))}
        onDecline={() => {
          setDpr(1)
          setFx(false)
        }}
      />
      <Studio />
      <directionalLight position={[3, 5, 4]} intensity={1.8} />
      <Suspense fallback={null}>
        <Rig />
      </Suspense>
      {fx && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.5} luminanceThreshold={1} luminanceSmoothing={0.3} />
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
