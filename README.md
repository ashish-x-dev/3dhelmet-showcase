# APEX: Premium Motorcycle Helmet Website (real-time 3D)

One light theme (warm white, ink black, racing red `#e3141f`). Only the Ignition film is dark.

React 19 · Vite · TypeScript · Tailwind v4 · Three.js / React Three Fiber · GSAP (ScrollTrigger + ScrollSmoother) · Framer Motion · Lucide

```bash
npm install
npm run dev      # development
npm run build    # type-check + production build → dist/
npm run preview  # serve the production build
```

## How it works

One fixed full-screen WebGL canvas (`src/three/Experience.tsx`) renders a real helmet model
(`public/models/helmet.glb`) behind the whole page. The sections are transparent HTML on top.

- Each section owns a ScrollTrigger with an id (`home`, `technology`, `layers`, `collection`, `shop`, `story`, `cta`, `footer`).
- `src/three/rig.ts` lists the **poses** for those triggers:
  - position and size (relative to the viewport, with separate phone values);
  - rotation, explode amount, background colour, back-light and finish.
- Every frame the scene interpolates between the poses at the current smoothed scroll position. It then damps toward them, so the whole site moves as one camera move.
- ScrollSmoother handles the page scroll; the scene follows `ScrollSmoother.scrollTop()` exactly.

| Section | 3D behaviour |
|---------|--------------|
| Hero | Entrance spin and drop, mouse parallax, idle float |
| Ignition film (pinned) | `public/assets/newone/helmet_frames/3dvideo.mp4` (8 s, 240 frames) is unpacked into WebP frames in `public/assets/ignition/` and scrubbed on a canvas, so it runs forward and back with scroll. The MP4 itself only has a keyframe every 2 s and would stutter if scrubbed directly. The 3D helmet repositions itself while the film covers it |
| Technology (pinned) | The helmet turns to show each of the 5 features |
| Exploded (pinned) | The real parts of the model (visor, vents, chin guard, liner, rear spoiler…) separate and reassemble. HTML labels are projected onto the parts every frame (`PartLabels.tsx`) |
| Impact Lab (pinned) | ECE-style impact test in 3D: a steel impactor strikes the shell, shockwaves spread and the helmet recoils. Speed, peak g, energy absorbed, HIC and an acceleration trace update with scroll, ending in a PASS badge |
| Collection slider (pinned) | 5 editions; each slide is a full turn, a finish change and a stage-colour change. Scroll, arrows or the progress bar move between slides, and scrolling settles on the nearest slide |
| Configurator (pinned) | Drag (with inertia) or arrow keys rotate the helmet. Finish and size controls, live price, add to bag |
| Fit Finder | Head-circumference slider and head-shape picker give the size and shell. *Use size* sets it in the configurator |
| Gear carousel (pinned) | 3D coverflow of accessories. The cards fly in from the side in 3D, then scroll or drag brings each to the front (it settles on the nearest card). The helmet turns once on the left |
| Story / CTA / Footer | Hero angles, then the helmet flies out as the footer arrives |

## Bag & checkout

- **Opening the bag:** the bag icon or the toast's *View bag* opens a full-screen cart page at `#/cart`. Back, Esc and *Continue shopping* close it.
- **Bag contents:**
  - Quantity stepper, remove and gear suggestions.
  - Promo codes `APEX10` / `FEARLESS15`.
  - Free shipping from $500, plus an 8% tax estimate.
- **Checkout steps:** delivery details (validated, standard or express shipping), then payment, then confirmation with an order number.
- **Persistence:** the bag is saved in `localStorage`.
- **Thumbnails:** every line shows its product render: the helmet in the chosen finish, or the accessory.
- **Payment is a demo:** nothing is sent anywhere and card fields are discarded. Connect a real payment provider before selling.

## Product images

The images used by the cart and the gear carousel are studio renders of the same 3D model (transparent WebP in `public/assets/products/`):

```bash
npm run dev                                   # studio.html is a dev-only page
node scripts/render-products.mjs http://localhost:5174 product-renders
python3 -I scripts/process_products.py product-renders public/assets/products
```

Shots (angles, finishes, revealed parts such as the comms unit) are listed in `scripts/render-products.mjs`.

## The model

`public/models/helmet.glb` is built from the full-face helmet in
[NaveenMathramkott/redFox-helmets](https://github.com/NaveenMathramkott/redFox-helmets) (credited in the footer).
**That repository has no license file**, so confirm usage rights with the author (or swap in a CC-BY model)
before going live.

To optimise a model without extra tools:

```bash
python3 -I scripts/optimize_glb.py in.glb public/models/helmet.glb --max-tris 140000 --tex 2048
```

This decimates any very dense mesh, quantises positions and normals, and converts textures to WebP
(40 MB → 8.2 MB for this model). Part names used by the exploded view and the finishes are listed at the
top of `src/three/Helmet.tsx`.

## Performance

- **Lazy loading:** the 3D chunk (three/R3F/drei) is lazy-loaded, and the model is preloaded from `index.html`.
- **Adaptive quality:** DPR is capped at 1.75. `PerformanceMonitor` drops to DPR 1 and turns off bloom on slow devices.
- **Postprocessing:** a light bloom with AgX tone mapping (keeps blues and oranges true). The shadow and back-light are cheap sprites.
- **Reduced motion:** with `prefers-reduced-motion` there is no smooth scrolling, intro spin, idle float or parallax.
- **No WebGL:** the page falls back to a flat styled site.
