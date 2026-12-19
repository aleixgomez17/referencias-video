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
    ui/                     Showcase (vitrina 3D de menús), Hud, Touch, nav (teclado/mandos), i18n ES/EN, settings, portraits
    app/                    App (pantallas y flujo), Match (combate, pausa, resultados, tutorial), Meta (cápsulas, colección,
                            torneo, supervivencia, misiones), Online, Replays, profile (guardado local)
    game/                   Game (bucle fijo; drivers: local, rollback online, repetición), FighterView, CameraRig
    assets/gen/             retratos y miniaturas generados por tools/gen-art.mjs (se versionan)
    gallery/                galería F0
  shared/src/ai/            bots nivel 1–9;  shared/src/meta/ gacha + recompensas;  shared/src/net/ rollback + cliente de red
  shared/src/replay/        repeticiones (semilla + entradas RLE + hash)
  server/                   servidor de salas Node + ws (relé, re-simulación autoritativa, reconexión, sirve client/dist)
  tools/                    shots/snap/capture/flow (Playwright), gen-art.mjs, netbot.mjs, gen-docs.ts
  docs/                     GDD, ART_BIBLE, ANIMATION_BIBLE, PLAN
```

## Comandos (desde `Blokazo/`)
| Comando | Qué hace |
|---|---|
| `npm install` | instala los workspaces |
| `npm run dev` | Vite en http://localhost:5173 |
| `npm run typecheck` | `tsc` de shared, client y server |
| `npm test` | Vitest |
| `npm run build` | build de producción del cliente (`client/dist`) |
| `npm run build:single` | el juego en un único HTML (`client/dist-single/index.html`) |
| `npm start` | build + servidor (juego y online en :2567) · `Dockerfile` para desplegar |
| `npm run docs` | regenera el plantel del GDD desde los datos |
| `npm run shots -- artifacts/x --grid [--video] [--chars=a,b]` | capturas/vídeo de la galería (con dev en marcha) |
| `node tools/snap.mjs out.png "?c=volkan&still&cam=bust"` | captura de una URL (`--ready=__app` para el juego) |
| `node tools/flow.mjs dir "?screen=menu" steps.json` | flujo guionizado (teclas, esperas, `eval`, capturas, `--video`, `--mobile`) |
| `npm run server` | servidor online en :2567 (`/ws`, `/health`); sirve `client/dist` si existe |
| `node --experimental-strip-types tools/netbot.mjs` | rival CPU por red (partida rápida o `--code=`) |
| `node tools/gen-art.mjs [--only=pt\|stage]` | regenera retratos y miniaturas (con `npm run dev` en marcha) |
| `node tools/smoke.mjs [dir] [--mobile]` | smoke de las 14 pantallas (falla si hay errores de consola) |
| `node --experimental-strip-types tools/balance.mjs --n=12 [--tune=K]` | matriz 20×20 de bots → `docs/BALANCE.md` (`--tune` reescribe `shared/src/sim/balance.ts`) |
| `node tools/capture.mjs out.mp4 "?play&…" script.json` | vídeo de juego determinista (lockstep) |

Juego (por defecto): `?screen=menu|select|stage|versus|settings|modes|capsules|collection|missions|tourney|online|replays|replay`, `p1..p4=<id>`, `cpuN=<nivel>`, `skinN`, `stage`, `items`, `stocks`, `time`, `open` (selección abierta), `allskins`, `lang=es|en`, `server=wss://…/ws`. `?play&p1=…&p2=…&cpu2=…` combate directo (+`lockstep` para capturas). `?pt=<id>` retrato.
Galería: `?gallery` / `?c=<id>`, `view=grid&chars=a,b` (fila), `still`, `a=<yaw>`, `cam=full|bust|face|faceside`, `pose=bind`, `skin=n`, `mood=ira|dolor|victoria`, `outline=0`, `nopost`, `ui=0`, `dpr=`.
Tiempo de horneado en Node: `cd client && npx vite-node <script>` importando `bakeArt(ART[id])`.

## Reglas
- **Datos → motor.** Juego: `shared/src/characters/<id>.ts`. Arte: `client/src/art/characters/<id>.ts`. El motor no importa personajes concretos.
- **Esculpido**: las operaciones `sub`/`int` afectan a todo lo acumulado antes **en la misma pieza** → úsalas al final o en piezas rígidas propias. Membranas finas ≥ 2 celdas de grosor. Cabeza 1/5–1/6.
- **Simulación determinista** a 60 Hz en `shared/`: sin `Math.random`, sin `Date.now`, sin depender del framerate. El render interpola.
- **Animación**: nada lineal ni en seco; springs para partes secundarias; ver `docs/ANIMATION_BIBLE.md`.
- **Calidad**: al cerrar cada fase — typecheck, tests, capturas + vídeo con Playwright, revisión crítica como director de arte, consola sin errores, commit, PLAN.md al día.
- **Consola**: SwiftShader escribe `GPU stall due to ReadPixels` para cualquier página WebGL: es ruido del entorno (se filtra). Cualquier otro aviso/error es un bug.
- **SwiftShader es muy lento** (1 fotograma tarda segundos a 1600×900): en flujos en vivo avanzar la partida con `eval` → `__app.current.p.game.advance(n)`; viewport pequeño para pruebas online. El ping medido en el navegador sale inflado por eso.
- **HMR de Vite**: editar un archivo importado por la página recarga la captura en curso; no editar mientras corren capturas o gen-art.
- **Huella de simulación** (`shared/simhash.mjs`): Vite la calcula al arrancar y el servidor al iniciarse; si cambias `shared/src/sim` o `characters`, reinicia ambos o el servidor rechazará al cliente («Versión distinta»).
- **Equilibrio**: `shared/src/sim/balance.ts` (multiplicadores atk/def por personaje; los objetos no los usan). Tras cambiar movesets, repetir `tools/balance.mjs`.
- **UI**: diseñada a 1600×900 y escalada con `--uiz` (`main.ts`); el lienzo 3D (`.match-host`) anula ese zoom.
- **Playwright** global: en ESM con `createRequire`, en `.cjs` con `NODE_PATH=$(npm root -g)`. Chromium con `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. No lanzar más de 2 navegadores a la vez. La herramienta Read cachea imágenes por ruta: usar nombres nuevos en cada captura.
- **Git**: rama `claude/determined-euler-tgjvj0`; commit al final de cada fase; no crear PR salvo petición. `artifacts/` está en `.gitignore`.
- Idioma del juego y de los docs: español (inglés como segundo idioma en F8).
