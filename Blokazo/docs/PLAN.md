# BLOKAZO! — Plan de producción

Estado: `[x]` hecho · `[ ]` pendiente · `[~]` en curso. Cada fase termina con: typecheck + tests verdes + capturas y vídeo de Playwright revisados críticamente + consola limpia + commit.

**Fase actual: F0 terminada, esperando aprobación del usuario antes de empezar F1.**

## F0 — Biblias + galería 3D ✅ (esperando aprobación)
- [x] Monorepo npm workspaces: `shared/` (datos + sim), `client/` (Vite + TS + Three.js), `server/` (stub).
- [x] Nombre: 5 candidatos, elegido **BLOKAZO!** (GDD §1).
- [x] `docs/GDD.md` — mecánicas, fórmulas, escenarios, modos, economía; plantel con frame data **generado** desde los datos (`npm run docs`).
- [x] `docs/ART_BIBLE.md`, `docs/ANIMATION_BIBLE.md`, `docs/PLAN.md`, `CLAUDE.md`.
- [x] Motor vóxel: constructor SDF con pinceles de color, materiales empaquetados, greedy mesher con AO, material con rugosidad/metal/emisivo por vértice y rim de color.
- [x] Rig articulado por partes + springs + `IdleAnimator` procedural (respiración, bob, overlap, parpadeo, loops, 17 gestos).
- [x] Partículas (2 pools, atlas procedural, 19 perfiles) emitidas desde sockets.
- [x] Post-proceso (bloom selectivo, ACES, viñeta, CA, SMAA) con niveles de calidad.
- [x] Los **20 personajes** completos en datos: bio, stats, ratings, pasiva, 26 movimientos con frame data, modelo, idle, FX, 6 skins, voz, frases, notas de animación.
- [x] Galería: vitrina giratoria por personaje (arrastrar, rueda, flechas, gestos), vista «Los 20» en gradas, paneles de ficha, skins de recolor en vivo, retratos pre-renderizados.
- [x] Tests Vitest (vóxel, mesher, validación del plantel). Herramientas: `npm run shots` (capturas + vídeo), `npm run portraits`, `npm run docs`.

## F1 — Núcleo de la simulación y entrada
- [ ] Bucle fijo 60 Hz con acumulador + interpolación de render; PRNG con semilla; *snapshot/restore* del estado (base del rollback).
- [ ] Física de personaje: suelo, plataformas atravesables, gravedad/caída/fast-fall, saltos, coyote, buffer.
- [ ] Máquina de estados del luchador (idle, walk, run, dash, turn, jumpsquat, air, land, crouch, ledge, shield, dodge, hitstun, tumble, helpless…).
- [ ] Entrada unificada: 2 teclados, 4 mandos (Gamepad API), táctil; remapeo y guardado.
- [ ] Escenario de pruebas plano + cámara dinámica que encuadra a todos.
- [ ] Logo 3D vóxel animado en pantalla de título.
- [ ] Tests: determinismo (misma entrada → mismo hash de estado tras 10 000 ticks), física de salto, buffer/coyote.

## F2 — Animación de locomoción
- [ ] Animador de combate por capas (base + aditiva + springs) con *blending* entre estados (6–10 f).
- [ ] Walk/run/dash/turn/salto/caída/aterrizaje/agacharse/borde/escudo/esquivas para los 20, con estilo propio (`animNotes`).
- [ ] Squash & stretch de aterrizaje y salto; IK de pies en el suelo.
- [ ] Polvo y huellas.

## F3 — Combate base
- [ ] Hitboxes/hurtboxes por frame, datos en `shared/`; visualizador en entrenamiento.
- [ ] Daño %, fórmula de KB, hitstun, DI/SDI, hitlag con vibración, staling, clank.
- [ ] Escudo, parry, esquivas, agarres + 4 lanzamientos, tech, bordes.
- [ ] KO por blast zones, stocks/tiempo, respawn con plataforma.
- [ ] Tests de frame data (startup/active/endlag coinciden con el GDD).

## F4 — Game feel
- [ ] Chispas por elemento, smears/estelas, shake direccional, flash, CA en impactos, freeze de KO, ralentización final.
- [ ] Audio Web Audio: SFX procedurales por personaje/material, anunciador, música por capas.

## F5 — Movesets completos
- [ ] Los 26 movimientos × 20 personajes con sus mecánicas (proyectiles, contras, invocaciones, trampas, teletransportes).
- [ ] Pasivas implementadas.
- [ ] Súper con cinemática por personaje.

## F6 — Escenarios
- [ ] 10 escenarios con 3 planos de parallax, eventos activables y versión Torneo.
- [ ] Objetos (10) con frecuencia configurable.

## F7 — IA
- [ ] Bots nivel 1–9 (percepción con retraso, árbol de decisión + utilidad, recuperación, edge-guard, parry en niveles altos).

## F8 — Presentación y meta
- [ ] Flujo completo: título → menú → selección (hasta 4) → escenario → VS → 3-2-1 → combate → resultados.
- [ ] HUD final, pantallas de carga, ajustes (ES/EN, calidad, accesibilidad), tutorial.
- [ ] Skins con accesorios/materiales/auras/entradas (Raro → Mítico).

## F9 — Economía y modos
- [ ] Monedas, cápsulas con probabilidades/garantías/pity, fragmentos, colección; guardado local.
- [ ] Entrenamiento, Torneo, Supervivencia, Misiones diarias.

## F10 — Online
- [ ] Servidor (Node + WebSockets/Colyseus) para salas y emparejamiento.
- [ ] Rollback netcode (predicción hasta 8 f, delay adaptativo), sincronía por hash, reconexión.

## F11 — Replays y pulido
- [ ] Replays (entradas + semilla), cámara libre, exportar clip.
- [ ] Optimización (60 FPS en gama media), calidad automática, build normal + **single-HTML** (`vite-plugin-singlefile`).

## F12 — QA final
- [ ] Pase de balance con bots enfrentados (matriz 20×20).
- [ ] Pruebas Playwright de flujo completo y smoke en todas las pantallas; consola limpia.
- [ ] Revisión final de arte/animación con vídeos.
