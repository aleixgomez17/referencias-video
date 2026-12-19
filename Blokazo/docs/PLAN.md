# BRINKFALL — Plan de producción

Estado: `[x]` hecho · `[ ]` pendiente · `[~]` en curso. Cada fase termina con: typecheck + tests verdes + capturas y vídeo de Playwright revisados críticamente + consola limpia + commit + actualización de este archivo.

**Modo de ejecución:** el usuario pidió ejecutar F1–F12 seguidas, sin paradas de aprobación, y escribirle solo al terminar el juego completo (resumen, cómo ejecutarlo, cómo desplegar el online, capturas y vídeo).

**Estado: F0–F12 completadas.** (Si se retoma: ver «Estado» al final.)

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

## F6 — Escenarios ✅
- [x] Kit de arte (`client/src/stages/kit.ts`, `props.ts`): material PBR procedural inyectado en `MeshPhysicalMaterial` (fbm en espacio de mundo, estratos, baldosas con juntas y brillo opcional, grietas Voronoi enmascaradas y pulsantes, nieve/musgo en caras superiores, humedad, *bump* por derivadas), islas flotantes por anillos de superelipse con ruido 3D y repisas, placas de suelo, cielo procedural (sol, estrellas, nebulosa, aurora, nubes), siluetas de cordillera con niebla, fluidos (lava, agua, mercurio, nubes, vacío), columnas estriadas, arcos góticos, cristales, tubos/ramificaciones, *blobs* orgánicos, haces volumétricos, *sprites* de brillo y texturas de lienzo.
- [x] 10 escenarios (`stages1.ts`, `stages2.ts`) con su luz (clave/relleno/contra), entorno PMREM, niebla, gradación y *bloom*, 3–4 capas de profundidad, utilería animada y 2 emisores de partículas ambientales cada uno: Forja (obsidiana con grietas de lava, rejillas con cadenas, volcán, cascadas de lava), Picos (roca nevada, hielo pulido, carámbanos, pinos, picos), Templo (pirámide escalonada de arenisca, columnata, obeliscos, pirámides y dunas), Catedral (nave con arcadas, rosetón de vidriera con haces de color, balcones con balaustrada, lago de mercurio), Dojo (tarima, tejados con farolillos, puente, bonsái gigante, pagodas), Arrecife (coral, almeja iridiscente, kelp animado, rayos de luz, ballena-farol), Servidor (casco con juntas de neón, paneles holográficos, torres con LEDs, anillos, rejilla infinita), Carpa (pista con faldón de rombos, carpa a rayas, gradas con público, focos, guirnaldas, trapecio), Bosque (isla de musgo, setas-plataforma con láminas luminosas, setas gigantes, raíces), Estación (casco con franja de peligro, propulsores, pasarelas, planeta con atmósfera, anillo orbital, paneles solares, cometa).
- [x] Eventos deterministas (`shared/src/sim/events.ts`), 2 por escenario, con aviso de 3 s y estado en `Match.ev`: lava, yunques, ventisca, carámbanos, eclipse, arenas movedizas, mercurio (resbala), rosetón, floración, frutos curativos, marea (flotación), ola de la ballena, fallo de gravedad, píxeles muertos, cañón humano, foco, esporas, setas saltarinas, meteoritos, rotación. Desactivables y nulos en versión Torneo. Cliente `stages/Hazards.ts`: cartel de aviso + alarma, volúmenes de lava/agua, marcadores en el suelo, objetos que caen, bala de cañón con retícula, oscuridad, ventisca, esporas, *scanlines*, giro de cámara.
- [x] 10 objetos (`shared/src/sim/items.ts`): coger con Ataque sin iniciar ataque, lanzar con dirección, Bloque Bomba, Martillo (golpes automáticos), Batido, Muelle, Estrella (invencible), Cubo Misterio, Esfera Súper (3 golpes), Pato (aturde), Imán y Fragmento (solo en sus modos). Frecuencia por reglas (`?items=0–3`). Cliente `fx/Items.ts` (modelos de juguete procedurales, mano, giro al lanzar, parpadeo antes de desaparecer, martillo con balanceo, aura arcoíris) y sonidos.
- [x] Tests `shared/test/stage.test.ts` (14): calendario y desactivación, lava, meteoritos, frutos, ventisca, gravedad, cañón; batido, bomba, martillo, muelle/estrella, esfera y determinismo con objetos + eventos (4 jugadores).
- [x] Revisado con capturas de los 10 escenarios y de los 20 eventos forzados; consola limpia.

## F7 — IA ✅
- [x] `shared/src/ai/bot.ts`: bots de nivel 1–9 que producen la misma entrada empaquetada que un mando (pasan por las mismas reglas). Percepción con retraso por nivel (30 → 5 frames) y predicción en niveles altos; PRNG propio sembrado (deterministas).
- [x] Árbol de decisión: atrapado (machacar) → DI de supervivencia y *tech* (nivel ≥ 4) → opciones de borde → recuperación (salto doble, arriba+especial con dirección, lateral como impulso) → peligros del escenario (caídas, lava/marea, cañón) → defensa (escudo, salto, esquiva, **parry** temporizado en nivel ≥ 7) → objetos (coger, lanzar al rival) → castigo de *endlag* (≥ 7) → *edge-guard* (≥ 6) → neutral por utilidad.
- [x] Utilidad de ataques: alcance real de cada movimiento (`moveReach`, derivado de las cajas de golpe) contra la posición prevista del rival al salir el golpe, daño, *startup*, *endlag*, smash para rematar, agarre contra escudo, aéreos con salto corto, proyectil para hacer zona, súper cuando la barra está llena; agarres con golpes y lanzamiento hacia el borde más cercano. Errores a niveles bajos (titubeos, recuperaciones malas).
- [x] Arreglado en la sim: muros laterales de sólidos elevados al ir por el suelo (en el Templo se atravesaba el estrado); los bots saltan los muros.
- [x] Cableado: `Game` crea un bot por cada jugador con `cpu > 0` (`?cpu1=…&cpu2=…`).
- [x] Tests `shared/test/ai.test.ts`: nivel 9 gana a un muñeco, determinismo, recuperación de los 20 personajes desde fuera, nivel 9 > nivel 2. Escalera medida (10 combates por nivel contra nivel 5): L1 1/10 … L5 7/10 … L9 10/10; autodestrucciones 5/233 KOs.
- [x] Revisado en vídeo (`artifacts/f7/f7_bots.mp4`, CPU 8 vs CPU 8 en el Templo con objetos); consola limpia.

## F8 — Presentación y meta ✅
- [x] Flujo completo (`client/src/app/App.ts`, `Match.ts`): título → menú → selección (hasta 4, cursores por mando/teclado, CPU 1–9, equipos, skins) → reglas → escenario (vista previa grande, eventos, versión Torneo) → VS → 3-2-1-¡YA! → combate → resultados (podio 3D, estadísticas, monedas, misiones) → revancha/selección/menú. Transiciones con barrido diagonal.
- [x] Vitrina 3D persistente detrás de los menús (`ui/Showcase.ts`): estudio con suelo, cicloramas tintados por acento, haces y brasas; actores con animación de vista previa, tamaños comprimidos para encuadrar a los superpesados; retratos renderizados (`tools/gen-art.mjs` → `client/src/assets/gen/*.webp`, 20 retratos + 10 miniaturas de escenario).
- [x] HUD final (`ui/Hud.ts`): tarjetas con retrato, % con gradiente y temblor, vidas, súper, reloj, rótulos, feed de KOs; táctil (`ui/Touch.ts`) con stick flotante; pausa con opciones de entrenamiento; tutorial interactivo de 9 pasos.
- [x] Ajustes (`ui/settings.ts`, `ui/i18n.ts`): ES/EN, calidad (auto/baja/media/alta/ultra), volúmenes, temblor, destellos reducidos, alto contraste, paleta para daltonismo (Okabe–Ito), texto grande, controles táctiles, FPS, remapeo.
- [x] Skins: Común/Raro recolor + accesorios, Épico elemento de golpes/estela, Legendario aura de brasas que sigue los huesos, Mítico aura + cintas de luz orbitando (`fx/SkinFx.ts`, en menús y en combate).
- [x] Capturas revisadas (menú, selección, escenario, VS, combate, ajustes, modos); arreglos de encuadre, casilla «aleatorio», paneles de jugador, aura demasiado densa.

## F9 — Economía y modos ✅
- [x] `shared/src/meta/gacha.ts`: cápsulas 60/28/9/2,7/0,3 %, ×10 con Épico garantizado, pity de Legendario a 80, duplicados → fragmentos, fabricación; `rewards.ts`: monedas por combate y misiones diarias deterministas. Tests (`meta.test.ts`, 200 000 tiradas).
- [x] `client/src/app/profile.ts`: perfil local con suma de control; `Meta.ts` + `meta.css`: Cápsulas (máquina con orbe, revelado por rareza con el personaje en 3D, resumen ×10), Colección (120 skins, fabricar), Torneo (escalera de 6), Supervivencia, Misiones diarias. Solo estético, sin dinero real.

## F10 — Online ✅
- [x] `shared/src/net/rollback.ts`: rollback GGPO (predicción ≤ 8 f, retardo adaptativo 1–4 f, re-simulación con eventos nuevos, sincronía de tiempo por ventaja de frames, hashes cada 30 f).
- [x] `shared/src/net/client.ts` (navegador y Node): salas, partida rápida, reconexión con `rejoin` y `sync`; `server/src/index.ts`: Node + `ws`, salas con código, relé de entradas, **re-simulación autoritativa** de las entradas confirmadas (árbitro de desincronías: reenvía el estado exacto al que diverge), reconexión con 20 s de gracia, revancha, sirve `client/dist`.
- [x] Cliente: pantalla En línea (`app/Online.ts`), indicador de red en combate, menú sin pausa; `tools/netbot.mjs` (rival CPU por red).
- [x] Tests: 2 y 4 pares con latencia/jitter idénticos a una repetición offline (`net.test.ts`); servidor real + 2 clientes con desconexión/reconexión (`server/test/online.test.ts`).

## F11 — Replays y pulido ✅
- [x] `shared/src/replay/replay.ts`: repeticiones = semilla + reglas + entradas RLE/varint por jugador + hash final (un combate de 4 CPU < 40 KB), verificación de manipulación, `seek` por re-simulación. Se guardan al acabar cada combate (también online, con las entradas confirmadas).
- [x] `app/Replays.ts`: lista (ver, conservar, exportar `.bfr`, importar, borrar) y visor con barra de tiempo, pausa, velocidad 0,25–4×, cámara libre (arrastrar/rueda), ocultar HUD y exportar clip WebM (MediaRecorder).
- [x] Huella de la simulación (`shared/simhash.mjs`): Vite la incrusta en el cliente, el servidor rechaza clientes con otra versión (evita desincronías por builds distintos) y las repeticiones marcan las de otra versión.
- [x] Calidad adaptativa en combate (`Game.adapt`): con calidad «auto», baja resolución interna/AO tras 3 s por debajo de 50 FPS y sube tras 12 s por encima de 58 (`?adapt` la fuerza para probarla).
- [x] UI de escritorio diseñada a 1600×900 y escalada uniformemente (`--uiz`), móvil con su maquetación propia.
- [x] Builds: `npm run build` (client/dist, servido por el servidor) y `npm run build:single` → `client/dist-single/index.html` (≈3 MB, todo incrustado: código, workers, fuentes y arte; funciona desde `file://`).

## F12 — QA final ✅
- [x] Pase de balance con bots enfrentados (matriz 20×20, nivel 7, `tools/balance.mjs`): multiplicadores por personaje en `shared/src/sim/balance.ts`; dispersión de victorias de 81 %…22 % a 55 %…41 % (`docs/BALANCE.md`).
- [x] Smoke de las 14 pantallas con Playwright (`tools/smoke.mjs`): consola limpia; flujo online navegador ↔ `netbot` verificado (rollback, indicador de red, desincronía provocada reparada por el servidor); repeticiones (resultado → lista → visor → cámara libre); build de un solo HTML abierto desde `file://`; servidor de producción sirviendo `client/dist`.
- [x] Revisión final con capturas y vídeo de juego (4 CPU nivel 9, skins Legendario/Mítico, objetos): `tools/capture.mjs`.
- [x] Móvil: en vertical se pide girar el dispositivo; en horizontal (`html.short`) la maquetación de escritorio compacta con controles táctiles (smoke `--landscape` de las 14 pantallas).
- [x] Arreglos de QA: zoom de UI para 1280×720, lienzo 3D sin zoom, HUD de repeticiones por encima de la barra, modos traducidos en la lista de repeticiones, objetos fuera del multiplicador de equilibrio, servidor y cliente con la misma huella de simulación.

## Estado
Juego completo (F0–F12). Ideas futuras: más escenarios y personajes con los mismos datos, emparejamiento por región, espectadores online, ranking.
