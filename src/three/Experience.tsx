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
import { rig, resolveStops, STOPS, strike, PROJECTILES, strikePhysics, type FinishId, type Hit, type PartLabel, type Pose } from './rig'

const RESOLVED = resolveStops(STOPS)
const NUM_KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'explode', 'impact', 'glow', 'shadow', 'mx', 'my', 'ms'] as const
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

/* damage decal: a dent shadow plus scuffs (light hits) or radial cracks (hard hits) */
function damageTexture(energy: number, seed: number) {
  let a = seed * 9301 + 49297
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280)
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 120)
  grad.addColorStop(0, 'rgba(0,0,0,0.5)')
  grad.addColorStop(0.45, 'rgba(0,0,0,0.18)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  const severity = Math.min(1, energy / 500)
  const lines = (n: number, len: number, w: number, branch: boolean) => {
    for (let i = 0; i < n; i++) {
      const ang = rnd() * Math.PI * 2
      let x = 128
      let y = 128
      let th = ang
      g.beginPath()
      g.moveTo(x, y)
      const steps = 4 + Math.floor(rnd() * 4)
      for (let k = 0; k < steps; k++) {
        th += (rnd() - 0.5) * 0.7
        const l = (len / steps) * (0.6 + rnd() * 0.8)
        x += Math.cos(th) * l
        y += Math.sin(th) * l
        g.lineTo(x, y)
        if (branch && rnd() < 0.35) {
          g.moveTo(x, y)
          g.lineTo(x + Math.cos(th + 0.9) * l * 0.7, y + Math.sin(th + 0.9) * l * 0.7)
          g.moveTo(x, y)
        }
      }
      g.lineWidth = w + 1.5
      g.strokeStyle = 'rgba(0,0,0,0.55)'
      g.stroke()
      g.lineWidth = w
      g.strokeStyle = 'rgba(255,255,255,0.9)'
      g.stroke()
    }
  }
  g.lineCap = 'round'
  g.lineJoin = 'round'
  lines(3 + Math.round(severity * 4), 40 + severity * 30, 1.4, false) // scuffs
  if (energy > 90) lines(5 + Math.round(severity * 9), 60 + severity * 62, 2, true) // cracks
  // impact point
  g.fillStyle = 'rgba(0,0,0,0.65)'
  g.beginPath()
  g.arc(128, 128, 4 + severity * 7, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Sample = { pose: Pose; bg: THREE.Color; gc: THREE.Color; finish: FinishId; custom: boolean }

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
  out.custom = f === 'user'
  out.finish = f === 'user' ? rig.userFinish : f === 'hero' ? rig.heroFinish : f
}

function Rig() {
  const helmet = useRef<HelmetHandle>(null)
  const group = useRef<THREE.Group>(null)
  const glow = useRef<THREE.Mesh>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const impactor = useRef<THREE.Group>(null)
  const decals = useRef<THREE.Group>(null)
  const decalMeshes = useRef(new Map<number, THREE.Mesh>())
  const decalNonce = useRef(0)
  const waves = useRef<THREE.Mesh[]>([])
  const { scene, camera, size } = useThree()
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const s = useMemo<Sample>(
    () => ({ pose: { ...RESOLVED[0].full }, bg: new THREE.Color(RESOLVED[0].full.bg), gc: new THREE.Color(), finish: 'pearl', custom: false }),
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
    // Impact Lab: the shell kicks back and settles after each hit
    const lastHit = strike.hits[strike.hits.length - 1]
    let recoil = 0
    let wobble = 0
    if (lastHit && !reduced) {
      const age = t - lastHit.at
      if (age >= 0 && age < 1.2) {
        const k = Math.min(1, lastHit.energy / 500) ** 0.6
        recoil = -Math.sin(age * 38) * Math.exp(-age * 7) * (0.015 + 0.06 * k) * sc
        wobble = Math.sin(age * 30) * Math.exp(-age * 6) * 0.16 * k
      }
    }

    const target = {
      pos: [x + recoil, y + introDrop + Math.sin(t * 0.8) * 0.02 * viewH * (reduced ? 0 : 1), 0] as [number, number, number],
      rot: [p.rx + py, p.ry + rig.userRY + px + sway + introSpin, p.rz + wobble] as [number, number, number],
    }
    const smooth = tmp.first || reduced ? 0 : 0.18
    easing.damp3(g.position, target.pos, smooth, dt)
    // per-axis (not shortest-angle) so the slider's full turns really spin
    easing.damp(g.rotation, 'x', target.rot[0], smooth + 0.05, dt)
    easing.damp(g.rotation, 'y', target.rot[1], smooth + 0.05, dt)
    easing.damp(g.rotation, 'z', target.rot[2], smooth + 0.05, dt)
    easing.damp3(g.scale, [sc, sc, sc], smooth, dt)
    tmp.first = false

    helmet.current?.update(dt, s.finish, p.explode, s.custom)
    const hex = '#' + s.bg.getHexString()
    if (stageEl && hex !== lastBg.current) {
      lastBg.current = hex
      stageEl.style.backgroundColor = hex
    }
    rig.explode = p.explode

    // Impact Lab: where the helmet is on screen, so the section can aim at it
    strike.center.x = (0.5 + g.position.x / viewW) * size.width
    strike.center.y = (0.5 - g.position.y / viewH) * size.height
    strike.center.s = (g.scale.y * size.height) / viewH

    const vis = strike.visibility
    const imp = impactor.current!
    const sh = strike.shot
    imp.visible = false
    if (sh) {
      if (sh.t0 === null) sh.t0 = t
      const tau = t - sh.t0
      const dur = 0.62 - 0.38 * sh.power
      const hx = g.position.x + sh.dx * g.scale.y
      const hy = g.position.y + sh.dy * g.scale.y
      const spec = PROJECTILES[sh.proj]
      const r = spec.radius * 1.35 * g.scale.y
      imp.scale.setScalar(r)
      imp.children.forEach((c, i) => (c.visible = i === ['ball', 'rock', 'hammer'].indexOf(sh.proj)))
      if (tau < dur) {
        const k = tau / dur
        const e = k * k * (1.6 - 0.6 * k)
        imp.visible = true
        imp.position.set(hx + (1 - e) * viewW * 0.42, hy + (1 - e) * viewH * 0.2, 0.5 + (1 - e) * 4)
        imp.rotation.set(tau * 14, tau * 9, tau * 6)
      } else {
        if (!sh.done) {
          sh.done = true
          const hit: Hit = { id: sh.id, dx: sh.dx, dy: sh.dy, energy: strikePhysics(sh.power, sh.proj).energy, at: t }
          strike.hits.push(hit)
          strike.onImpact?.(strikePhysics(sh.power, sh.proj), hit)
        }
        const a2 = tau - dur
        if (a2 < 0.9) {
          // rebound: bounces back toward the camera and drops away
          imp.visible = true
          imp.position.set(hx + a2 * viewW * 0.22, hy + a2 * viewH * 0.1 - a2 * a2 * viewH * 0.9, 0.5 + a2 * 5)
          imp.rotation.set(a2 * 12, a2 * 8, a2 * 5)
          imp.scale.setScalar(r * Math.max(0, 1 - a2 / 0.9))
        } else strike.shot = null
      }
    }

    // damage decals live in front of the helmet and follow its screen position
    const dg = decals.current!
    if (decalNonce.current !== strike.resetNonce) {
      decalNonce.current = strike.resetNonce
      decalMeshes.current.forEach((m) => {
        ;(m.material as THREE.MeshBasicMaterial).map?.dispose()
        ;(m.material as THREE.Material).dispose()
        dg.remove(m)
      })
      decalMeshes.current.clear()
    }
    for (const h of strike.hits) {
      let m = decalMeshes.current.get(h.id)
      if (!m) {
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map: damageTexture(h.energy, h.id), transparent: true, depthWrite: false, toneMapped: false }),
        )
        m.renderOrder = 3
        dg.add(m)
        decalMeshes.current.set(h.id, m)
      }
      const size = (0.07 + 0.2 * Math.min(1, Math.sqrt(h.energy / 500))) * g.scale.y
      m.position.set(g.position.x + h.dx * g.scale.y, g.position.y + h.dy * g.scale.y, 0.42)
      m.scale.set(size, size, 1)
      ;(m.material as THREE.MeshBasicMaterial).opacity = vis * Math.min(1, (t - h.at) / 0.12)
    }
    // contact shockwaves from the latest hit
    waves.current.forEach((w, k) => {
      const age = lastHit ? t - lastHit.at - k * 0.07 : -1
      const tt = age / 0.4
      const on = lastHit !== undefined && tt > 0 && tt < 1 && vis > 0.05
      w.visible = on
      if (!on || !lastHit) return
      w.position.set(g.position.x + lastHit.dx * g.scale.y, g.position.y + lastHit.dy * g.scale.y, 0.45)
      w.scale.setScalar(g.scale.y * (0.04 + tt * (0.25 + 0.6 * Math.min(1, lastHit.energy / 500))))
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

    // gear loadout: the pin follows the accessory on the real model
    const pin = rig.gearPin
    if (pin) {
      if (rig.gearActive && rig.gearShow > 0.01 && helmet.current) {
        helmet.current.anchorGear(rig.gearActive, tmp.v).project(camera)
        const px = (tmp.v.x * 0.5 + 0.5) * size.width
        const py = (-tmp.v.y * 0.5 + 0.5) * size.height
        pin.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`
        pin.style.opacity = String(rig.gearShow)
        pin.dataset.flip = px > size.width * 0.58 ? 'true' : 'false'
      } else if (pin.style.opacity !== '0') pin.style.opacity = '0'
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
      <group ref={decals} />
      <group ref={impactor} visible={false}>
        {/* ball */}
        <mesh>
          <sphereGeometry args={[1, 40, 28]} />
          <meshPhysicalMaterial color="#b5121c" roughness={0.45} clearcoat={0.6} />
        </mesh>
        {/* rock */}
        <mesh>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#6d7077" roughness={0.95} flatShading />
        </mesh>
        {/* sledgehammer: steel head on a wooden handle */}
        <group>
          <mesh>
            <boxGeometry args={[2.4, 1.3, 1.3]} />
            <meshPhysicalMaterial color="#9ea4ad" metalness={1} roughness={0.28} envMapIntensity={1.4} />
          </mesh>
          <mesh position={[0, -3.6, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 6.4, 16]} />
            <meshStandardMaterial color="#8a5a2b" roughness={0.7} />
          </mesh>
        </group>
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
