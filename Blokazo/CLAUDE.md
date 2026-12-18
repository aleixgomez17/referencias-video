# BLOKAZO! — guía para sesiones de Claude

Juego de lucha de plataformas 2.5D (estilo *platform fighter*) con figuras chibi de vóxeles. Todo original: no usar personajes, nombres, logos, sonidos ni música de Nintendo ni de otras franquicias. Economía **solo skins, sin dinero real**.

**Si la sesión se corta:** lee este archivo y `docs/PLAN.md` (dice la fase actual y qué falta) y continúa. La fase F0 termina con una parada obligatoria para que el usuario apruebe antes de F1.

## Estructura
```
Blokazo/                    (el repo contiene otros proyectos; el juego vive solo aquí)
  shared/src/               lógica pura, sin DOM ni Three.js → usable por cliente, servidor y tests
    math/noise.ts           hash/ruido/PRNG deterministas (mulberry32) — nunca Math.random en la sim
    voxel/material.ts       material empaquetado: 24 bits sRGB + 3 bits Kind + bit PRESENT
    voxel/paint.ts          pinceles de color P.* (tones, speckle, veins, stripes, scales, seam, rings…)
    voxel/builder.ts        Vox: volumen disperso + primitivas SDF (box, ell, sph, rbox, tube, cyl, cone, torus), sym, stamp
    voxel/mesher.ts         greedy mesher con AO por vértice → buffers opacos y translúcidos
    characters/types.ts     CharacterDef y tipos (stats, MoveId, MoveDesign, ModelDef, IdleDef, FxDef, SkinDef)
    characters/kit.ts       utilidades de modelado (eye/eyes, mouth, blush, mv, grabKit…)
    characters/<id>.ts      UN archivo por personaje (datos + modelo procedural)
    characters/index.ts     ROSTER ordenado por num; el motor nunca importa un personaje directamente
  client/src/
    render/voxelMaterial.ts MeshStandardMaterial extendido (rough/metal/emisivo por vértice, rim, flash)
    render/rig.ts           bakeCharacter (cache de geometrías), CharacterRig (partes, sockets, springs, recolor)
    render/particles.ts     Particles (2 pools Points, atlas procedural) + FxEmitter
    render/post.ts          composer: bloom → HSL → B/C → ACES → viñeta → CA | SMAA
    anim/easing.ts          curvas + damp
    anim/idle.ts            IdleAnimator + biblioteca de gestos
    gallery/                galería F0 (stage.ts escena/peanas, Gallery.ts lógica+UI, gallery.css)
    assets/portraits/       retratos pre-renderizados (npm run portraits)
  server/                   stub (F10)
  tools/                    shots.mjs (capturas/vídeo), portraits.mjs, gen-docs.ts
  docs/                     GDD, ART_BIBLE, ANIMATION_BIBLE, PLAN
```

## Comandos (desde `Blokazo/`)
| Comando | Qué hace |
|---|---|
| `npm install` | instala los workspaces |
| `npm run dev` | Vite en http://localhost:5173 (galería) |
| `npm run typecheck` | `tsc` de shared, client y server |
| `npm test` | Vitest (`shared/test`, `client/test`, `server/test`) |
| `npm run build` | build de producción del cliente |
| `npm run docs` | regenera el plantel del GDD desde los datos de personajes |
| `npm run portraits` | (con dev en marcha) re-hornea `client/src/assets/portraits/*.png` |
| `npm run shots -- artifacts/x --grid [--video] [--chars=a,b]` | (con dev en marcha) capturas/vídeo con Playwright |

Parámetros de URL de la galería: `?c=<id>` personaje, `view=todos`, `still&a=<rad>` (pose fija sin gestos, para capturas), `nopost`, `nofx`, `zoom=<f>`, `bake` (retratos en vivo).

## Reglas
- **Datos → motor.** Stats, frame data, modelos, idles, FX y skins viven en `shared/src/characters/<id>.ts`. Para añadir/cambiar un personaje no se toca el motor. Tras cambiar datos: `npm run docs` y, si cambia el modelo, `npm run portraits`.
- **Simulación determinista** a 60 Hz en `shared/` (desde F1): sin `Math.random`, sin `Date.now`, sin depender del framerate. El render interpola.
- **Unidades**: modelos en vóxeles; `VOXEL = 0.05` u por vóxel en el render. `PartDef.at` está en vóxeles relativo al padre.
- **Modelado**: usa primitivas SDF + pinceles; respeta la biblia de arte (cabeza 35–45 %, emisivo HOT ≤ 5 %, sin negro/blanco puros, ojos legibles). Tamaños de ojo enteros o con `Math.ceil` (fraccionarios duplicaban vóxeles).
- **Animación**: nada lineal ni en seco; springs para partes secundarias; ver `docs/ANIMATION_BIBLE.md`.
- **Calidad**: al cerrar cada fase — typecheck, tests, capturas + vídeo con Playwright, revisión crítica como director de arte, consola sin errores, commit.
- **Consola**: Chromium headless con SwiftShader escribe `GPU stall due to ReadPixels` para *cualquier* página WebGL (comprobado con un canvas vacío). Es ruido del entorno y `tools/shots.mjs` lo filtra; cualquier otro aviso/error es un bug.
- **Playwright** está instalado globalmente: cárgalo con `createRequire` en ESM. Lanzar Chromium con `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. La galería va a ~20 FPS en SwiftShader (normal).
- **Git**: rama de trabajo `claude/determined-euler-tgjvj0`; commit al final de cada fase; no crear PR salvo petición. `artifacts/` está en `.gitignore`.
- Idioma del juego y de los docs: español (inglés como segundo idioma en F8).
