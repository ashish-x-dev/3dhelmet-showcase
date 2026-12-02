import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { finishById, type FinishId, type PartLabel } from './rig'

export const MODEL_URL = '/models/helmet.glb'

/* node names in the model → how each part moves in the exploded view (model space: front = -Z) */
const EXPLODE: Record<string, { dir: [number, number, number]; dist: number }> = {
  Glass: { dir: [0, 0.45, -1], dist: 0.62 },
  'Glass.001': { dir: [0, 0.45, -1], dist: 0.62 },
  'Glass-guard': { dir: [0, 0.2, -1], dist: 0.34 },
  'Top-vent': { dir: [0, 1, 0.1], dist: 0.42 },
  'Top-vent-02': { dir: [0, 1, -0.2], dist: 0.5 },
  'Back-plate': { dir: [0, 0.25, 1], dist: 0.5 },
  'LightMout-light': { dir: [0, 0.25, 1], dist: 0.5 },
  'LightMout-light-led': { dir: [0, 0.25, 1], dist: 0.5 },
  Back_shield: { dir: [0, -0.35, 1], dist: 0.4 },
  'Slider-out': { dir: [0, -0.5, 1], dist: 0.34 },
  'Mouth-guard': { dir: [0, -0.45, -1], dist: 0.5 },
  Under_guard: { dir: [0, -1, -0.1], dist: 0.42 },
  Inner_cloth: { dir: [0, -1, 0.15], dist: 0.72 },
}
/* optional accessories / duplicate variants that ship in the file */
const HIDDEN = new Set(['bluetooth', 'bluetooth-01', 'bluetooth-none', 'holder', 'holder-none', 'Top-vent-none'])
const SHELL_MATERIALS = new Set(['cover', 'Back-shield'])
const VISOR_MATERIALS = new Set(['Glass_cover', 'Glass_cover.001'])

/* label anchors: which node each exploded-view label follows (+ a small lift) */
export const LABEL_NODES: Record<PartLabel, { node: string; lift: [number, number, number] }> = {
  visor: { node: 'Glass', lift: [0, 0.12, 0] },
  vents: { node: 'Top-vent-02', lift: [0, 0.08, 0] },
  shell: { node: 'Outer_cover', lift: [0.3, 0.38, 0] },
  chin: { node: 'Mouth-guard', lift: [0, -0.08, 0] },
  liner: { node: 'Inner_cloth', lift: [0, -0.12, 0] },
  rear: { node: 'Back-plate', lift: [0, 0.1, 0] },
}

export type HelmetHandle = {
  /** call every frame: eases the materials toward a finish, moves the parts */
  update: (dt: number, finish: FinishId, explode: number) => void
  /** world position of a label anchor */
  anchor: (label: PartLabel, out: THREE.Vector3) => THREE.Vector3
}

const tmpColor = new THREE.Color()

export type HelmetProps = {
  /** finish applied before the first frame */
  initialFinish?: FinishId
  /** optional parts to show (e.g. the comms unit) */
  reveal?: string[]
  /** show only these top-level parts (product close-ups) */
  only?: string[]
}

export const Helmet = forwardRef<HelmetHandle, HelmetProps>(function Helmet({ initialFinish = 'pearl', reveal = [], only }, ref) {
  const { scene } = useGLTF(MODEL_URL, false, false)
  const revealKey = reveal.join(',')
  const onlyKey = only?.join(',') ?? ''

  const rig = useMemo(() => {
    const root = scene.clone(true)
    const shells: THREE.MeshPhysicalMaterial[] = []
    const visors: THREE.MeshPhysicalMaterial[] = []
    const parts: { obj: THREE.Object3D; base: THREE.Vector3; dir: THREE.Vector3; dist: number }[] = []
    const nodes: Record<string, THREE.Object3D> = {}

    root.traverse((o) => {
      if (o.name) nodes[o.name] = o
      if (HIDDEN.has(o.name) && !reveal.includes(o.name)) o.visible = false
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = false
      const src = m.material as THREE.MeshStandardMaterial
      if (SHELL_MATERIALS.has(src.name)) {
        const mat = new THREE.MeshPhysicalMaterial({
          name: src.name,
          map: src.map,
          color: '#ffffff',
          roughness: 0.25,
          metalness: 0.1,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.25,
        })
        shells.push(mat)
        m.material = mat
      } else if (VISOR_MATERIALS.has(src.name)) {
        const mat = new THREE.MeshPhysicalMaterial({
          name: src.name,
          color: '#0a0c11',
          roughness: 0.04,
          metalness: 0.9,
          transparent: true,
          opacity: 0.92,
          envMapIntensity: 2,
          iridescenceIOR: 1.3,
          iridescenceThicknessMinimum: 250,
          iridescenceThicknessMaximum: 420,
        })
        visors.push(mat)
        m.material = mat
      } else if (src.isMeshStandardMaterial) {
        src.envMapIntensity = 1
        // the source file marks everything as blended; only glass should be
        src.transparent = false
        src.depthWrite = true
      }
    })

    for (const [name, e] of Object.entries(EXPLODE)) {
      const obj = nodes[name]
      if (!obj) continue
      parts.push({ obj, base: obj.position.clone(), dir: new THREE.Vector3(...e.dir).normalize(), dist: e.dist })
    }

    // measure in model space first (the clone is not in a scene yet)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    // normalise by the longest side (front-to-back), so poses size the whole helmet
    const unit = 1 / Math.max(size.x, size.y, size.z)

    // label anchors in each part's local space
    const anchors = {} as Record<PartLabel, { obj: THREE.Object3D; local: THREE.Vector3 }>
    for (const [label, a] of Object.entries(LABEL_NODES) as [PartLabel, (typeof LABEL_NODES)[PartLabel]][]) {
      const obj = nodes[a.node] ?? root
      const b = new THREE.Box3().setFromObject(obj)
      const c = b.isEmpty() ? center.clone() : b.getCenter(new THREE.Vector3())
      // lift is given in fitted units; the fitted helmet is turned 180° around Y
      c.add(new THREE.Vector3(-a.lift[0], a.lift[1], -a.lift[2]).divideScalar(unit))
      anchors[label] = { obj, local: obj.worldToLocal(c) }
    }

    // centre the helmet on the origin, 1 unit long, facing +Z (towards the camera)
    const fit = new THREE.Group()
    fit.add(root)
    root.position.sub(center)
    fit.scale.setScalar(unit)
    fit.rotation.y = Math.PI
    const outer = new THREE.Group()
    outer.add(fit)

    if (only) for (const child of root.children) child.visible = only.includes(child.name)

    return { outer, shells, visors, parts, anchors, current: { explode: 0 } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, revealKey, onlyKey])

  useLayoutEffect(() => {
    // first finish applied instantly so the helmet never flashes white
    const f = finishById(initialFinish)
    for (const m of rig.shells) {
      m.color.set(f.color)
      m.roughness = f.roughness
      m.metalness = f.metalness
      m.clearcoat = f.clearcoat
    }
    for (const m of rig.visors) {
      m.color.set(f.visor)
      m.iridescence = f.iridescence
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig])

  useImperativeHandle(
    ref,
    () => ({
      update(dt, finishId, explode) {
        const f = finishById(finishId)
        const k = 1 - Math.exp(-dt * 5)
        tmpColor.set(f.color)
        for (const m of rig.shells) {
          m.color.lerp(tmpColor, k)
          m.roughness += (f.roughness - m.roughness) * k
          m.metalness += (f.metalness - m.metalness) * k
          m.clearcoat += (f.clearcoat - m.clearcoat) * k
        }
        tmpColor.set(f.visor)
        for (const m of rig.visors) {
          m.color.lerp(tmpColor, k)
          m.iridescence += (f.iridescence - m.iridescence) * k
        }
        if (Math.abs(explode - rig.current.explode) > 1e-4) {
          rig.current.explode = explode
          const e = explode
          for (const p of rig.parts) {
            p.obj.position.copy(p.base).addScaledVector(p.dir, p.dist * e)
          }
        }
      },
      anchor(label, out) {
        const a = rig.anchors[label]
        return a.obj.localToWorld(out.copy(a.local))
      },
    }),
    [rig],
  )

  return <primitive object={rig.outer} />
})

useGLTF.preload(MODEL_URL, false, false)
