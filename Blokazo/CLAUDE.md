# BRINKFALL — guía para sesiones de Claude

Juego de lucha de plataformas 2.5D (*platform fighter*) con **héroes estilizados premium** (nada de vóxeles,
cubitos ni píxeles). Todo original: no usar personajes, nombres, logos, sonidos ni música de Nintendo ni de
otras franquicias. Economía **solo skins, sin dinero real**. El código vive en `Blokazo/` (nombre histórico de la carpeta).

**Si la sesión se corta:** lee este archivo y `docs/PLAN.md` (fase actual y siguiente paso) y continúa.
El usuario pidió ejecutar F1–F12 seguidas **sin paradas**; solo se le escribe al terminar el juego completo.

## Estructura
```
Blokazo/
  shared/src/               lógica pura (sin DOM ni Three.js): datos de personajes y simulación determinista
    math/noise.ts           hash/ruido/PRNG (mulberry32) — nunca Math.random en la sim
    characters/types.ts     CharacterDef (stats, MoveId, MoveDesign, SkinDef…)
    characters/<id>.ts      datos de cada personaje (stats, frame data, skins, frases)
    characters/index.ts     ROSTER ordenado
  client/src/
    sdf/sculpt.ts           grabador de primitivas SDF por hueso/zona, piezas (skinned/rígidas)
    sdf/mesh.ts             surface nets + Newton + normales; sdf/decimate.ts QEM + zonePairs
    art/skeleton.ts         Skel (32 huesos + cadenas), art/anatomy.ts cuerpos y caras paramétricos
    art/characters/<id>.ts  ESCULTURA de cada personaje (ArtDef: prop, zones, rig, sculpt, eyes, springs, style)
    art/bake.ts|bake.worker.ts|cache.ts  horneado en workers + IndexedDB
    art/material.ts         MeshPhysicalMaterial con 14 zonas y patrones procedurales; contorno
    art/fighter.ts          FighterModel (SkinnedMesh, props, ojos, expresiones, skins), loadFighter
    anim/pose.ts            Pose, stancePose por guardia, breathe
    render/lighting.ts      entorno PMREM, luces, sombras VSM; render/post.ts N8AO+bloom+ACES+grade+SMAA
    ui/logo.ts, style.css   logo y estilo de UI (paneles de metal)
    gallery/                galería F0
  server/                   servidor de salas (F10)
  tools/                    shots.mjs (capturas/vídeo), snap.mjs (captura de URLs), gen-docs.ts
  docs/                     GDD, ART_BIBLE, ANIMATION_BIBLE, PLAN
```

## Comandos (desde `Blokazo/`)
| Comando | Qué hace |
|---|---|
| `npm install` | instala los workspaces |
| `npm run dev` | Vite en http://localhost:5173 |
| `npm run typecheck` | `tsc` de shared, client y server |
| `npm test` | Vitest |
| `npm run build` | build de producción del cliente |
| `npm run docs` | regenera el plantel del GDD desde los datos |
| `npm run shots -- artifacts/x --grid [--video] [--chars=a,b]` | capturas/vídeo de la galería (con dev en marcha) |
| `node tools/snap.mjs out.png "?c=volkan&still&cam=bust"` | captura de una URL |

Galería: `?c=<id>`, `view=grid&chars=a,b` (fila), `still`, `a=<yaw>`, `cam=full|bust|face|faceside`, `pose=bind`, `skin=n`, `mood=ira|dolor|victoria`, `outline=0`, `nopost`, `ui=0`, `dpr=`.
Tiempo de horneado en Node: `cd client && npx vite-node <script>` importando `bakeArt(ART[id])`.

## Reglas
- **Datos → motor.** Juego: `shared/src/characters/<id>.ts`. Arte: `client/src/art/characters/<id>.ts`. El motor no importa personajes concretos.
- **Esculpido**: las operaciones `sub`/`int` afectan a todo lo acumulado antes **en la misma pieza** → úsalas al final o en piezas rígidas propias. Membranas finas ≥ 2 celdas de grosor. Cabeza 1/5–1/6.
- **Simulación determinista** a 60 Hz en `shared/`: sin `Math.random`, sin `Date.now`, sin depender del framerate. El render interpola.
- **Animación**: nada lineal ni en seco; springs para partes secundarias; ver `docs/ANIMATION_BIBLE.md`.
- **Calidad**: al cerrar cada fase — typecheck, tests, capturas + vídeo con Playwright, revisión crítica como director de arte, consola sin errores, commit, PLAN.md al día.
- **Consola**: SwiftShader escribe `GPU stall due to ReadPixels` para cualquier página WebGL: es ruido del entorno (se filtra). Cualquier otro aviso/error es un bug.
- **Playwright** global: en ESM con `createRequire`, en `.cjs` con `NODE_PATH=$(npm root -g)`. Chromium con `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. No lanzar más de 2 navegadores a la vez. La herramienta Read cachea imágenes por ruta: usar nombres nuevos en cada captura.
- **Git**: rama `claude/determined-euler-tgjvj0`; commit al final de cada fase; no crear PR salvo petición. `artifacts/` está en `.gitignore`.
- Idioma del juego y de los docs: español (inglés como segundo idioma en F8).
