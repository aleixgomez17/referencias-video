# BRINKFALL — Plan de producción

Estado: `[x]` hecho · `[ ]` pendiente · `[~]` en curso. Cada fase termina con: typecheck + tests verdes + capturas y vídeo de Playwright revisados críticamente + consola limpia + commit + actualización de este archivo.

**Modo de ejecución:** el usuario pidió ejecutar F1–F12 seguidas, sin paradas de aprobación, y escribirle solo al terminar el juego completo (resumen, cómo ejecutarlo, cómo desplegar el online, capturas y vídeo).

**Fase actual: F6 (siguiente paso: escenarios esculpidos en `client/src/stages/` — kit de materiales procedurales, cielo, capas de parallax, partículas ambientales, agua/lava; eventos en `shared/src/sim/events.ts`; objetos en `shared/src/sim/items.ts`).**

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

## F2 — Animación ✅
- [x] Solucionador de poses por intención (`anim/rig.ts`): rotaciones locales, *aims* de huesos en espacio de modelo, dirección de hoja del arma, IK de 2 huesos para pies (planos) y manos, agarre a dos manos, rotación de raíz con pivote en caderas.
- [x] Clips con claves resueltas y curvas por segmento (nunca lineales), *overshoot* por extrapolación de slerp, giros de raíz (volteretas, tumble, roll) (`anim/clips.ts`).
- [x] Biblioteca generada por personaje (`anim/library.ts`): guardia/peso/arma → poses; locomoción (idle, walk y run con zancada sincronizada a la velocidad, dash, brake, turn, crouch, jumpsquat, aire por velocidad vertical, doble salto, aterrizaje, helpless), defensa (escudo, esquivas, rolls), borde (colgar con IK de manos, subir, roll), daño (flinch, tumble, knockdown, getup, tech, dizzy, sleep, parried, agarrado), presentación (taunt, victoria, derrota, entrada) y los 26 movimientos por familia de arma (pesada, hoja, asta, puños, patadas, caster) con anticipación, golpe exacto en el primer frame activo, *follow-through* y recuperación sobre el endlag; el smash cargado sostiene la anticipación.
- [x] Animador (`anim/Animator.ts`): selección por estado de la sim con tiempo del frame de movimiento (sin deriva respecto a las hitboxes), *crossfade* por estado (instantáneo en hitstun), capas aditivas de respiración, *lean*, *look-at* al rival, temblor de carga, giro de tumble, vibración de hitlag, squash & stretch con muelle, expresiones por estado y cadenas de muelles (pelo, capas, colas, alas).
- [x] Galería: `?c=<id>&anim=<clip>[&at=<frame>]`; `tools/animsheet.mjs` (hoja de poses) y `tools/capture.mjs` (captura determinista en *lockstep* con guion de entradas → vídeo con ffmpeg).
- [x] Tests `client/test/anim.test.ts` (IK, aims, hoja, 20 × 26 clips sin NaN, golpe en el primer frame activo).
- Polvo/huellas y *smears* del arma pasan a F4 (FX).

## F3 — Combate base ✅
- [x] Hitboxes/hurtboxes por frame en `shared/src/sim/combat.ts`; visualizador de entrenamiento `client/src/game/DebugView.ts` (F2 o `?hitbox`): hitboxes, agarres, hurtboxes (azul si intangible), proyectiles, bordes.
- [x] Daño %, fórmula de KB (GDD §4.2), hitstun, DI ±18°, SDI, hitlag con vibración, staling (9 últimos), clank (arreglado un fallo cuando dos clanks se resolvían en el mismo frame).
- [x] Escudo, parry, esquivas, agarres + 4 lanzamientos, tech, bordes; KO por blast zones, stocks/tiempo, respawn.
- [x] **Calibración de KO** (`shared/src/sim/tuning.ts`): lanzamiento 0,003 u/f por punto de KB, decaimiento 0,013, gravedad ×0,35 durante el lanzamiento. Smash lateral sin cargar en el centro: medio vs medio ≈ 125 %, Volkan vs pluma ≈ 65 %, vs superpesado ≈ 90 %.
- [x] Tests `shared/test/combat.test.ts`: frame data de los 20 × (8 terrestres + 5 aéreos + especiales sin comportamiento especial) — el primer frame activo es `startup`, dura `active` y el total es `startup+active+endlag`; KB por peso; staling; escudo/rotura/dizzy; parry; agarre+lanzamiento; clank; tech; DI.

## F4 — Game feel ✅
- [x] `client/src/fx/Particles.ts`: partículas instanciadas en GPU (estela, brillo, humo, esquirla, estrella, anillo), pools aditivo + alfa.
- [x] `client/src/fx/Trail.ts`: *smear* de cinta que sigue la punta del arma (o la mano/pie más rápido) durante los frames activos.
- [x] `client/src/fx/Fx.ts` (director): chispas direccionales por elemento y color de jugador, estrella + destello, anillos, flash del golpeado, shake direccional, *punch-in* de cámara, aberración cromática en impactos, flash de pantalla en parry/KO, rayo y onda de KO con *freeze* + cámara lenta, cámara lenta final, polvo de salto/aterrizaje/dash, burbuja de escudo con fresnel, rotura de escudo, tech, respawn, brillo de carga del smash.
- [x] Audio Web Audio (`client/src/audio/`): motor con buses sfx/voz/música, compresor + limitador y reverb generada; contexto creado en el primer gesto (sin avisos de autoplay); ajustes persistentes.
- [x] SFX procedurales: impactos en 3 capas por material del atacante (carne, metal, piedra, energía, madera, agua) y potencia, escudo, parry, clank, rotura, *swish* sincronizado con el golpe (con/sin arma), pasos, saltos, aterrizajes, borde, KO, carga, UI.
- [x] Voces por personaje (gruñidos con formantes según `voice.pitch/timbre`): esfuerzo, daño, daño fuerte, KO, burla. Anunciador con *stinger* + síntesis de voz en español.
- [x] Música procedural por capas (`music.ts`): un tema por escenario + menú/selección/resultados (tempo, modo, progresión, timbres, batería); la intensidad sube con el daño, la última vida y la muerte súbita (pads+bajo → batería → arpegio → melodía).
- [x] Verificado: captura con FX revisada; grabación de la salida de audio de un combate (música + golpes, sin saturar tras el limitador); consola limpia.

## F5 — Movesets completos ✅
- [x] `shared/src/sim/specials.ts`: 40 definiciones de proyectil por datos (`ProjDef`: arco, rebote, teledirigido, bumerán, órbita, caminantes, trampas asentadas, minas de proximidad, explosiones, torretas, muros que bloquean/reflejan, zonas de gravedad/oscuridad/lluvia/veneno/tinta, máximos en pantalla) y comportamientos por personaje para los 80 especiales (disparo, embestida, teletransporte dirigible/doble/a la espalda, contra con multiplicador y estado, reflector, 7 modos de recuperación, garfio de largo alcance, utilidades, pociones aleatorias con RNG del estado).
- [x] La pose de los especiales que invocan dura poco aunque lo invocado dure mucho (`poseActive`), y el animador lo respeta.
- [x] Estados: congelado, aturdido, ciego, dormido, tropiezo, veneno, lentitud, tinta; marcas de escarcha.
- [x] `shared/src/sim/hooks.ts`: las 20 pasivas (Calor, Escarcha, Velocidad terminal, Al compás, Frame perdido, Coraza de coral, Cuerpo líquido, Coraza de escamas, Piel de espinas, Mutis, Égida solar, Calderas, Acecho, Paciencia del bonsái, Planeo lunar, Señora de los cielos, Cuerpo etéreo, Mezcla inestable, Órbita, Tinta venenosa).
- [x] Cliente: `fx/Projectiles.ts` (modelo procedural por tipo: orbes, estrellas, cartas, bombas, pociones, farolillos, polillas, bumeranes, ondas, rayos, tambor, púas, garfio, charcos, nubes, muro espejo, autómata, clon, torreta, zonas con fresnel), efectos de especiales (teletransporte, explosión, reflejo, contra, congelación, curación, glitch, sobrecalentamiento, notas…), aspecto de estados en los luchadores, invisibilidad (Prisma/Umbra) y **cinemática de súper** (franjas, viñeta, rótulo con nombre del personaje y del ataque, cámara que enfoca al atacante y luego a la víctima, tormenta elemental y golpe final). Audio de disparos, explosiones, magia y la subida de la súper.
- [x] Tests `shared/test/specials.test.ts` (18): todos los neutrales invocan algo, alcance, reflector, contra + floración, paso de sombra, garfio, torreta/autómata, órbita, congelación, tropiezo, veneno, Calor, Frame perdido, coral, Impulso, Mutis y determinismo de una pelea de 4 con especiales.
- [x] Revisado con capturas: proyectiles/torreta/autómata, campo gravitatorio y súper de Volkan (rótulo «CORAZÓN DE VOLCÁN»); destello final atenuado. Consola limpia.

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
