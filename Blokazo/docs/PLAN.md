# BRINKFALL — Plan de producción

Estado: `[x]` hecho · `[ ]` pendiente · `[~]` en curso. Cada fase termina con: typecheck + tests verdes + capturas y vídeo de Playwright revisados críticamente + consola limpia + commit + actualización de este archivo.

**Modo de ejecución:** el usuario pidió ejecutar F1–F12 seguidas, sin paradas de aprobación, y escribirle solo al terminar el juego completo (resumen, cómo ejecutarlo, cómo desplegar el online, capturas y vídeo).

**Fase actual: F2 (siguiente paso: sistema de clips esqueléticos en `client/src/anim/`).**

## F0 — Biblias + galería 3D ✅ (rehecha con arte heroico)
- [x] Monorepo npm workspaces: `shared/` (datos + sim), `client/` (Vite + TS + Three.js), `server/` (stub).
- [x] Nombre: 5 candidatos épicos, elegido **BRINKFALL** — «AL BORDE DEL ABISMO» (GDD §1). Logo SVG de metal forjado (`client/src/ui/logo.ts`).
- [x] Estilo vóxel **descartado** por el usuario; todo el motor vóxel eliminado.
- [x] Pipeline de modelado por código: SDF + CSG suave → *surface nets* + Newton → decimación QEM → pesos de piel → `SkinnedMesh` (32 huesos + cadenas extra) + props rígidos; *workers* + caché IndexedDB.
- [x] Material físico con 14 zonas y 17 patrones procedurales (desgaste, SSS, emisivo, relieve), ojos con iris/pupila/párpados, expresiones.
- [x] Iluminación key/fill/rim ×2 + PMREM + VSM; post N8AO + bloom selectivo + ACES + grade + SMAA; contorno opcional.
- [x] Los **20 personajes** esculpidos (`client/src/art/characters/*.ts`), 5 reconceptualizados (Sepia, Cadencia, Baluarte, Azogue, Torque).
- [x] Galería premium: vitrina por personaje, vista en fila, paneles de metal, skins por rareza, expresiones, paleta; parámetros de URL para capturas.
- [x] Docs: GDD (plantel regenerado), ART_BIBLE y ANIMATION_BIBLE nuevas, README con GLB/Mixamo.
- Deuda conocida de arte (se pule en F8): túnica de Nébulo algo rígida, alas de Lumina, caras de los pesados genéricas.

## F1 — Núcleo de la simulación y entrada ✅
- [x] `shared/src/sim/`: estado plano (`types.ts`), entrada empaquetada en 32 bits (`input.ts`), matemáticas deterministas sin `Math.sin` (`dmath.ts`), PRNG dentro del estado.
- [x] Física por personaje desde la ficha (`phys.ts`): andar, dash/dash-dance, correr, frenar, girar, agacharse, jumpsquat con salto corto/largo, saltos aéreos, fast-fall, flotar/planear, coyote, bajar plataformas, plataformas móviles, paredes y techo.
- [x] Máquina de estados del luchador (`fighter.ts`): 38 estados (escudo, esquivas, rodar, esquiva aérea, bordes con subida/rodar/ataque/salto, knockdown, tech, dizzy, respawn…), buffer de 6 f.
- [x] Partida (`match.ts`): paso de 60 Hz, KO por blast zones, stocks/tiempo/muerte súbita, snapshot/restore y hash FNV del estado.
- [x] 10 geometrías de escenario + variante Torneo (`stage.ts`).
- [x] Entrada unificada en el cliente: 2 teclados, 4 mandos (stick derecho = smash), táctil; remapeo persistente.
- [x] Bucle fijo con acumulador + interpolación de render, cámara dinámica con shake/punch-in (`client/src/game/`).
- [x] Tests: determinismo (10 000 frames, 4 jugadores), snapshot→replay idéntico, alturas de salto, salto corto, buffer, borde, golpe/KO, escudo, partidas aleatorias con los 20 sin NaN.
- Nota: el combate base (hitboxes, KB, escudo, agarres) se escribió junto al núcleo en `combat.ts`; F3 lo afina y lo prueba.

## F2 — Animación de locomoción
- [ ] Clips esqueléticos bezier (anticipación, smears, overshoot, follow-through) + animador por capas (base + aditiva + springs + IK de pies + look-at) con *blending* sin saltos.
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
- [ ] 10 escenarios esculpidos con 4–6 capas de parallax, niebla, partículas, reflejos, eventos activables y versión Torneo.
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
