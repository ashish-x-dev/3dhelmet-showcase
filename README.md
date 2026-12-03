
<img width="1919" height="1014" alt="image" src="https://github.com/user-attachments/assets/51c5fea6-dabc-4fe5-a6e3-a3011941c7ab" />

# APEX: Premium Motorcycle Helmet Website (real-time 3D)

A scroll-driven, real-time 3D website for a fictional premium helmet brand. One fixed WebGL canvas renders the helmet
behind the whole page, and every section moves it into a new pose as you scroll. It has a product slider, a
configurator, an interactive impact test, a gear carousel and a full bag and checkout flow (demo payment).

One light theme (warm white, ink black, racing red `#e3141f`). Only the Ignition film is dark.

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · Three.js / React Three Fiber · GSAP (ScrollTrigger + ScrollSmoother) · Framer Motion · Lucide

## Getting started

### Requirements

- [Node.js](https://nodejs.org) 20.19 or newer (includes npm)
- A modern browser with WebGL (Chrome, Edge, Firefox, Safari)
- Python 3 is only needed for the optional asset scripts in `scripts/`

### Setup

```bash
# 1. clone the project
git clone <your-repository-url>
cd 3d--helmet

# 2. install dependencies
npm install

# 3. start the dev server
npm run dev
```

Open the address printed in the terminal (usually `http://localhost:5173`). The first load fetches the 3D model, so
give it a moment; a loader shows the progress.

### Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint the source with oxlint |

To try it on a phone, run `npm run dev -- --host` and open the "Network" address on a device on the same Wi-Fi.

### Deploying

`npm run build` produces a static site in `dist/`. Upload that folder to any static host (Netlify, Vercel, GitHub
Pages, Cloudflare Pages, …). No server or environment variables are needed.

## Project structure

```
index.html              page shell, fonts, model preload
studio.html             dev-only page used to render product images
public/
  models/helmet.glb     the 3D helmet
  assets/ignition/      frames for the scroll-scrubbed Ignition film
  assets/products/      product renders used by the bag and gear carousel
scripts/                helpers for optimising the model and rendering product images
src/
  App.tsx               page layout and smooth scrolling
  components/           one file per section (Hero, Slider, ImpactLab, CartPage, …)
  three/                the 3D scene (Experience, Helmet) and the scroll poses (rig.ts)
  data/                 products and gear
  lib/                  scroll helpers, cart store, routing
  index.css             Tailwind setup and the design system
```

## How it works

One fixed full-screen WebGL canvas (`src/three/Experience.tsx`) renders the helmet model
(`public/models/helmet.glb`) behind the whole page. The sections are transparent HTML on top.

- Each section owns a ScrollTrigger with an id (`home`, `technology`, `layers`, `impact`, `collection`, `shop`, `story`, `cta`, `footer`).
- `src/three/rig.ts` lists the **poses** for those triggers:
  - position and size (relative to the viewport, with separate phone values);
  - rotation, explode amount, background colour, back-light and finish.
- Every frame the scene interpolates between the poses at the current smoothed scroll position. It then damps toward them, so the whole site moves as one camera move.
- ScrollSmoother handles the page scroll; the scene follows `ScrollSmoother.scrollTop()` exactly.

| Section | 3D behaviour |
|---------|--------------|
| Hero | Entrance spin and drop, mouse parallax, idle float |
| Ignition film (pinned) | A short film is unpacked into WebP frames in `public/assets/ignition/` and scrubbed on a canvas, so it runs forward and back with scroll. The 3D helmet repositions itself while the film covers it |
| Technology (pinned) | The helmet turns to show each of the 5 features |
| Exploded (pinned) | The real parts of the model (visor, vents, chin guard, liner, rear spoiler…) separate and reassemble. HTML labels are projected onto the parts every frame (`PartLabels.tsx`) |
| Impact Lab | Interactive strike test (see below) |
| Collection slider (pinned) | 5 editions; each slide is a full turn, a finish change and a stage-colour change. Scroll, arrows or the progress bar move between slides, and scrolling settles on the nearest slide |
| Configurator (pinned) | Drag (with inertia) or arrow keys rotate the helmet. Tabs for **Colour** (presets or any colour, gloss or matte), **Visor** (match, smoke, iridium), **Extras** (comms unit shows on the 3D helmet, plus other gear) and **Name** (your edition becomes "APEX YOUR NAME"). Size, live price, add to bag |
| Fit Finder | Head-circumference slider and head-shape picker give the size and shell. *Use size* sets it in the configurator |
| Gear carousel (pinned) | 3D coverflow of accessories. The cards fly in from the side in 3D, then scroll or drag brings each to the front (it settles on the nearest card). The helmet turns once on the left |
| Story / CTA / Footer | Hero angles, then the helmet flies out as the footer arrives |

## Impact Lab

Fire projectiles at the helmet and see the damage.

- **Aim:** click or tap the helmet where you want to hit it.
- **Power:** hold to charge, release to fire. A longer hold means a faster, harder hit.
- **Projectile:** cricket ball, rock or sledgehammer.
- **Damage:** every hit leaves a dent shadow, scuffs or cracks on the shell, and the helmet kicks back. Marks stay until you press *Reset*.
- **Readouts:** speed, energy (J), peak g, HIC and an acceleration trace for the last hit, plus a shell-integrity bar.
- **Verdict:** a pass or fail badge against the ECE 22.06 limits (275 g, HIC 2,400).

The numbers come from a simple formula (`strikePhysics` in `src/three/rig.ts`), not a crash simulation.

## Bag & checkout

- **Opening the bag:** the bag icon or the toast's *View bag* opens a full-screen cart page at `#/cart`. Back, Esc and *Continue shopping* close it.
- **Bag contents:**
  - Quantity stepper, remove and gear suggestions.
  - Promo codes `APEX10` / `FEARLESS15`.
  - Free shipping from $500, plus an 8% tax estimate.
- **Checkout steps:** delivery details (validated, standard or express shipping), then payment, then confirmation with an order number.
- **Payment card:** a 3D card tilts with the pointer, shows the number, name and expiry as you type, and flips to show the CVC.
- **Persistence:** the bag is saved in `localStorage`.
- **Thumbnails:** every line shows its product render: the helmet in the chosen finish, or the accessory.
- **Payment is a demo:** nothing is sent anywhere and card fields are discarded. Connect a real payment provider before selling.

## Mobile

The layout is responsive from small phones up to wide desktops:

- Fluid type with `clamp()` and `100svh` sections, so mobile browser bars don't break the layout.
- A hamburger menu that scrolls on short screens, with notch and home-bar safe areas.
- A portrait camera for the helmet on phones.
- Form fields use 16px text so iOS doesn't zoom in on focus.

## Product images

The images used by the cart and the gear carousel are studio renders of the same 3D model (transparent WebP in `public/assets/products/`):

```bash
npm run dev                                   # studio.html is a dev-only page
node scripts/render-products.mjs http://localhost:5174 product-renders
python3 -I scripts/process_products.py product-renders public/assets/products
```

Shots (angles, finishes, revealed parts such as the comms unit) are listed in `scripts/render-products.mjs`.

## Optimising the 3D model

To shrink a model without extra tools:

```bash
python3 -I scripts/optimize_glb.py in.glb public/models/helmet.glb --max-tris 140000 --tex 2048
```

This decimates any very dense mesh, quantises positions and normals, and converts textures to WebP. Part names used by
the exploded view and the finishes are listed at the top of `src/three/Helmet.tsx`.

## Performance

- **Lazy loading:** the 3D chunk (three/R3F/drei) is lazy-loaded, and the model is preloaded from `index.html`.
- **Adaptive quality:** DPR is capped at 1.75. `PerformanceMonitor` drops to DPR 1 and turns off bloom on slow devices.
- **Postprocessing:** a light bloom with AgX tone mapping (keeps blues and oranges true). The shadow and back-light are cheap sprites.
- **Reduced motion:** with `prefers-reduced-motion` there is no smooth scrolling, intro spin, idle float or parallax.
- **No WebGL:** the page falls back to a flat styled site.

## Troubleshooting

- **Blank page or stuck loader:** check that your browser has WebGL enabled (`chrome://gpu`) and that hardware acceleration is on.
- **Port already in use:** Vite picks the next free port; use the address it prints.
- **`npm install` fails:** check `node -v` is 20.19 or newer, then delete `node_modules` and try again.

## License

Released under the [MIT License](LICENSE). © 2026 Ashish Chaudhary.

Anyone who copies, forks or builds on this project must keep the copyright notice and the license file.
