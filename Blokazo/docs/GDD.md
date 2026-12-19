# BRINKFALL — Game Design Document

> Versión 0.2 · Fase 0 rehecha (dirección artística heroica) · Documento vivo. La sección **Plantel** (§9)
> se regenera con `npm run docs` a partir de `shared/src/characters/*.ts`, que son la única fuente de verdad
> de stats y frame data.

## 1. Nombre

El primer nombre (BLOKAZO!) estaba atado a la estética vóxel, que se descartó. Se valoraron cinco nombres
épicos. Criterios: corto, pronunciable en ES/EN, que comunique el borde del escenario y la caída, sin parecerse
a ninguna marca existente (se buscaron coincidencias en tiendas y bases de datos de juegos) y con un logo fuerte.

| Candidato | Pros | Contras |
|---|---|---|
| **BRINKFALL** | *Brink* (borde) + *fall* (caída): resume el género (te echan del escenario). Dos sílabas, se grita, sin coincidencias exactas. | Palabra inventada en inglés (se lee bien en español). |
| OATHFALL | Tono épico y mitológico. | Muy cerca de títulos existentes (*Oathbreakers*, *Oathborn*). |
| ASCENDANT RUIN | Muy épico. | Largo; suena a RPG, no a lucha. |
| KAIROS CLASH | «Momento decisivo» + choque. | «Clash» está quemado en móviles. |
| RINGBREAKERS | Comunica ring y ruptura. | Sugiere lucha libre; plural largo en el logo. |

**Elegido: BRINKFALL** — lema **«AL BORDE DEL ABISMO»**. Logo: rótulo de metal forjado en versalitas
(Cinzel), halo roto sobre la «I» y esquirlas cayendo. En textos corridos, «Brinkfall».

## 2. Visión

Un *platform fighter* 2.5D de 2–4 jugadores con **héroes estilizados de calidad de consola**: proporciones
heroicas (cabeza 1/5–1/6 de la altura), materiales PBR con desgaste, armaduras, cicatrices, iluminación
cinematográfica y un *game feel* de primera. Tono épico y maduro con paletas profundas. Se juega en el
navegador a 60 FPS, en local con mandos/teclado/táctil y online con rollback. Prohibido el aspecto vóxel,
de cubitos o pixelado.

### Pilares
1. **Cada golpe se siente.** Anticipación, hitlag, shake direccional, partículas y sonido en cada contacto. Si un golpe no «suena» visualmente, está mal.
2. **Lectura instantánea.** Silueta, color y pose cuentan quién es quién y qué va a hacer, incluso en un escenario caótico a 4 jugadores.
3. **Fácil de tocar, profundo de dominar.** Un botón de ataque, uno de especial, dirección = movimiento. Debajo: DI, parry, cancels de aterrizaje, buffer, ledge game.
4. **Héroes coleccionables.** Las skins se sienten como estatuas premium: rarezas con brillo, peana, giros en la vitrina. Nunca dinero real; todo se gana jugando.

### Público y plataforma
Jugadores de 10–40 años, casuales y competitivos. Web (escritorio y móvil horizontal). Objetivo técnico: 60 FPS estables en un portátil integrado de gama media con calidad «Media».

## 3. Controles

| Acción | Teclado J1 | Teclado J2 | Mando (estándar) | Táctil |
|---|---|---|---|---|
| Mover | A/D (W/S) | ←/→ (↑/↓) | Stick izq. / cruceta | Joystick virtual |
| Saltar | W o Espacio | ↑ o Ctrl Der. | A / X(cruz) / Y | Botón salto o deslizar ↑ |
| Ataque | F | K (num 1) | B / Cuadrado | Botón A |
| Especial | G | L (num 2) | Y / Triángulo | Botón B |
| Escudo / esquiva | H | Ñ/; (num 3) | Gatillos | Botón escudo |
| Agarre | R | O (num 0) | Bumpers | Escudo + A |
| Súper | T (barra llena) | P | Ataque + Especial | Botón súper |
| Smash | Dirección + ataque a la vez, o stick der. (C-stick) | | | Deslizar + A |

Todo reasignable en Ajustes. *Tap-jump* activable. Hasta 4 mandos + 2 teclados simultáneos.

## 4. Simulación y reglas base

- **Simulación determinista a 60 Hz fijos** (`shared/`), separada del render (interpola entre ticks). Sin `Math.random()` en la sim: PRNG con semilla (mulberry32). Requisito para rollback y replays.
- Unidades: 1 unidad = 1 «metro de figura» . Un personaje medio mide 1,9 u (de 1,8 a 2,4).
- **Daño en %** (0 – 999,9). Más % = más lejos sales despedido.
- **Stocks** (1–5, por defecto 3) o **Tiempo** (2–8 min, +1 por KO, −1 por caída). Muerte súbita al empatar: todos a 300 %.
- **Blast zones** rectangulares por escenario; KO al cruzarlas. La de arriba solo mata si se cruza con hitstun (*star KO*).

### 4.1 Movimiento
| Mecánica | Valor por defecto |
|---|---|
| Jumpsquat | 3–5 f según personaje |
| Salto corto | soltar salto antes del final del jumpsquat |
| Saltos aéreos | 1 (2 total); algunos personajes 3 |
| Coyote time | 4 f tras salir de una plataforma |
| Buffer de entrada | 6 f (cualquier acción) |
| Fast-fall | ↓ en el apex o bajando |
| Bajar plataformas | ↓ (2 f de ventana) |
| Dash inicial / dash-dance | 8 f, girable |
| Aterrizaje | 4 f normal; aéreos usan su *landing lag* |
| Wavedash | No (esquiva aérea direccional sin momentum residual) |

### 4.2 Golpes y knockback
Cada hitbox define daño `d`, ángulo `θ`, knockback base `BKB` y crecimiento `KBG`. Con `p` = % tras el golpe y `w` = peso:

```
KB = ((((p/10 + p·d/20) · 200/(w+100) · 1.4) + 18) · KBG/100) + BKB
Velocidad de lanzamiento = KB · 0.003 u/f (decae 0.013 u/f cada frame; gravidad ×0,35 mientras dura)   ·   Hitstun = floor(KB · 0.4) f
θ = 361 («auto»): 0° en suelo con KB < 32, 38° en el resto
```
- **Hitlag** (congelación en el impacto, ambos personajes): `clamp(floor(d·0.65 + 3), 3, 15)` f; ×1.5 en el último golpe de un smash cargado, ×0.5 en golpes múltiples intermedios. Durante el hitlag, el golpeado vibra en la dirección del golpe y puede hacer **SDI** (½ u máx).
- **DI**: el golpeado puede girar el ángulo de lanzamiento hasta **±18°** con el stick perpendicular al lanzamiento.
- **Carga de smash**: hasta 60 f, daño ×1.0 → ×1.4.
- **Staling**: los 9 últimos golpes acertados con el mismo ataque reducen su daño (hasta −45 %). Evita spam.
- **Clank/priority**: dos hitboxes que se tocan con < 9 % de diferencia se anulan (rebote y chispa).
- **Meteoros (spike)**: ángulos 260–280°. Rebote en suelo si KB > 80 con *tech* posible.
- **Tech**: pulsar escudo 10 f antes de tocar suelo/pared con hitstun → recuperación en el sitio o rodando.

### 4.3 Defensa
| Mecánica | Detalle |
|---|---|
| Escudo | Burbuja de 50 HP, −0,15/f mientras se mantiene, +0,08/f al soltar. Rompe → aturdido 4 s (sale disparado hacia arriba). |
| Shieldstun | `floor(d · 0.8 + 2)` f |
| **Parry** | Soltar escudo en los 5 primeros frames ante un golpe → el atacante queda 20 f vulnerable, destello blanco y sonido de campana. |
| Esquiva en el sitio | 3 f inicio, 15 f invulnerable, 10 f final |
| Rodar | 4 f inicio, 12 f invulnerable, 14 f final; 1,6 u |
| Esquiva aérea | Neutra (invulnerable 4–29) o direccional (invulnerable 4–19, deja en caída libre). Una por salto. |

### 4.4 Agarres y lanzamientos
Agarre 6–8 f (alcance corto, ignora escudo). Agarrado: escapa machacando botones (más % = más tiempo). **Pummel** daña 1–1,5 %. **4 lanzamientos** (delante / atrás / arriba / abajo). Los agarres no pueden pararse con parry pero sí esquivarse.

### 4.5 Bordes (ledges)
Agarre automático del borde al caer cerca (con invulnerabilidad de 30 f la primera vez por vuelo, decreciente). Desde el borde: subir, subir atacando, subir rodando, saltar, soltarse. Solo 1 jugador por borde (el segundo «roba»). 6 agarres seguidos sin tocar suelo → sin invulnerabilidad.

### 4.6 Súper
Barra de 100: +1 por cada % infligido, +0,5 por % recibido, +10 por parry. Con la barra llena, Ataque+Especial lanza la **SÚPER**: si el primer golpe conecta, se activa una **cinemática de 2–3 s** (cámara dedicada, fondo de color del personaje, letras grandes del nombre del ataque) y termina con un golpe de ~40 % y KB alto. Si falla, se pierde media barra.

### 4.6b Mecánicas de los especiales (F5)
Implementadas en `shared/src/sim/specials.ts` (comportamientos por datos) y `shared/src/sim/hooks.ts` (pasivas):
- **Proyectiles** (`ProjDef`): velocidad, gravedad, rebotes, teledirigido, bumerán, órbita (Nébulo, máx. 3), caminantes (autómata, clon), trampas que se asientan en el suelo (púas, charcos, garfio, tambor, farol), minas de proximidad, explosiones con radio, torretas que disparan solas, muros que bloquean (semilla de Raíz) o reflejan (espejo de Azogue), zonas (gravedad, oscuridad, lluvia, veneno, tinta). Cada uno con su número máximo en pantalla.
- **Comportamientos**: disparo (abanico, arco, ráfaga escalonada), embestida (con intangibilidad, atravesando o rebotando en paredes), teletransporte (dirigible, doble o a la espalda del rival), contraataque (×1,3–×1,5 y estado), reflector (×1,2–×1,5), recuperaciones por modo (impulso, resorte, 8 direcciones, flotar, pulsos, vuelo con presión, planeo), garfio de largo alcance (agarre), utilidades (cambio de tempo, punto de guardado, destilar poción, nube de tinta), pociones aleatorias deterministas (RNG en el estado).
- **Estados**: congelado, aturdido, ciego, dormido, tropiezo (derribo), veneno (1 %/0,5 s), lentitud, tinta (−15 % velocidad y +10 % de daño de Sepia). Marcas de escarcha (3 = congelación).
- **Pasivas**: las 20 de las fichas (§9) — Calor de Volkan, Escarcha acumulada, Velocidad terminal, Al compás (pulso de 30 f, 20 f con «Cambio de ritmo»), Frame perdido, Coraza de coral, Cuerpo líquido, Órbita, Mutis, Égida solar (parry de 8 f), Calderas, Señora de los cielos, Acecho (espalda +25 %), etc.
- Todo es determinista y forma parte del estado (`pv`, `marks`, proyectiles), así que el rollback (F10) y los replays lo reproducen exactamente.

### 4.7 Objetos (activables, frecuencia Nada/Baja/Media/Alta)
| Objeto | Efecto |
|---|---|
| Bloque Bomba | Se lanza; explota al tocar a alguien o el suelo (15 %, KB alto). |
| Martillo de Juguete | 8 s de golpes automáticos (13 %, ciclo de 26 f); sin ataques normales ni doble salto. |
| Batido Curativo | −30 % al cogerlo. |
| Muelle | Se lanza o se suelta; al posarse rebota a quien lo pisa. |
| Estrella de Vinilo | Al tocarla: 8 s invencible + 30 % de velocidad. |
| Cubo Misterio | Al cogerlo: 25 % explota; si no, se convierte en otro objeto. |
| Esfera Súper | Al romperla (3 golpes) llena la barra de súper de quien da el último. |
| Pato Lanzable | Se lanza; aturde 30 f (6 %). |
| Imán de Monedas | Solo en modos con monedas: 2× monedas 15 s. |
| Fragmento Arcoíris | Solo en modos con recompensa: +1 fragmento de skin. |

Se cogen con **Ataque** cerca del objeto (no inicia ataque); con un objeto en la mano, **Ataque** lo lanza (el stick elige adelante/arriba/abajo/atrás). Frecuencia: Nada/Baja/Media/Alta (≈18/11/6 s entre apariciones, máx. 3 en el escenario); desaparecen tras 15 s parpadeando los 2 últimos.

## 5. Escenarios
Diez escenarios originales. Cada uno tiene **eventos** activables (desactivarlos no cambia la geometría) y una **versión Torneo**: plataforma única plana con bordes, mismas medidas (ancho 14 u), mismo fondo sin eventos.

| # | Escenario | Tema / personaje vinculado | Geometría | Eventos |
|---|---|---|---|---|
| 1 | **Forja del Volcán** | Volkan | Isla de obsidiana + 2 rejillas colgadas de cadenas | Ríos de lava suben por un lado (12 %, lanza hacia arriba); lluvia de yunques (16 %, meteoro). |
| 2 | **Picos de Escarcha** | Escarcha | Principal helada (resbaladiza) + plataforma de hielo colgada de un carámbano | Ventisca empuja lateralmente; carámbanos caen sobre el centro (14 %). |
| 3 | **Templo del Sol** | Scarabeo | Pirámide escalonada con 2 alturas + altar flotante | Eclipse: oscuridad 8 s; arenas movedizas en los bordes (velocidad ×0,5). |
| 4 | **Catedral de Mercurio** | Azogue, Sepia | Nave gótica + 2 balcones móviles | Lluvia de mercurio: suelo resbaladizo; el rosetón se rompe y llueven cristales (8 %). |
| 5 | **Dojo del Bonsái** | Raíz | Tarima de madera, tejados a dos aguas + puente | Floración: aire más lento y gravedad ×0,85; el bonsái deja caer frutos (−8 %). |
| 6 | **Arrecife Abisal** | Abisal, Marejada | Arrecife con repisas de coral + almeja móvil | Marea sube y baja (flotación); la ballena-farol empuja con su ola. |
| 7 | **Servidor Corrupto** | Glitch | Casco de datos + paneles holográficos | Fallo de gravedad (×0,4, 5,5 s); píxeles muertos aparecen y electrocutan (7 %). |
| 8 | **Gran Carpa** | Prisma | Pista circular + trapecio móvil | Cañón humano dispara a un jugador al azar (14 %); foco cegador. |
| 9 | **Bosque Champiñón** | Morilla, Espinal | Isla de musgo + setas gigantes como plataformas | Esporas: niebla que esconde el % del HUD; setas saltarinas (rebotan al aterrizar). |
| 10 | **Estación Orbital Cometa** | Kometa, Nébulo, Torque | Casco orbital + pasarelas en gravedad baja | Lluvia de meteoritos (13 %); la estación rota (vista inclinada, gravedad ×0,72). |

**Calendario de eventos** (determinista, `shared/src/sim/events.ts`): el primero llega a los 20 s; después, uno cada 15–30 s. Aviso de 3 s (cartel + alarma + marcador en el suelo para lo que cae). Todo el estado vive en `Match.ev` (8 números), así que entra en el *snapshot*, el rollback y las repeticiones. Desactivar los eventos (o la versión Torneo) no cambia la geometría.

**Arte de escenarios** (`client/src/stages/`): islas esculpidas por anillos de superelipse con ruido 3D, materiales PBR procedurales en espacio de mundo (estratos, baldosas con juntas, grietas de lava enmascaradas, nieve/musgo en caras superiores, humedad), cielo procedural (sol, estrellas, nebulosa, aurora, nubes), 3–4 capas de siluetas con niebla atmosférica, fluidos (lava, agua, mercurio, nubes, vacío), haces de luz volumétricos, partículas ambientales por escenario y gradación de color, *bloom* e iluminación propios.

Más tarde (no en el alcance de las fases F0–F12): editor de escenarios.

## 6. Modos de juego
| Modo | Descripción (implementado) |
|---|---|
| **Combate** | 2–4 jugadores locales y/o bots (nivel 1–9), equipos, vidas/tiempo, objetos 0–3, eventos, versión Torneo del escenario. |
| **Bots** | IA de 9 niveles (`shared/src/ai/bot.ts`): 1–3 casual (reacción 30+ f, errores), 4–6 intermedia (DI, *tech*, recuperación, *edge-guard* desde 6), 7–9 experta (parry, castigos, predicción). |
| **En línea** | Servidor Node + WebSockets: salas privadas con código de 5 letras (2–4 jugadores), partida rápida, rollback netcode (predicción ≤ 8 f, retardo adaptativo 1–4 f según el ping, sincronía por hash cada 30 f arbitrada por el servidor, que re-simula las entradas confirmadas y resincroniza al que diverge), reconexión con 20 s de gracia, revancha en la misma sala. |
| **Entrenamiento** | Muñeco o CPU 1–9 cambiable, cajas de golpe, velocidad 25/50/100 %, reiniciar daño; sin monedas. |
| **Torneo** | Escalera de 6 combates contra CPU 3 → 9 en escenarios variados; 120 + 80·ronda monedas y +400 por el título. |
| **Supervivencia** | Una vida, oleadas de CPU cada vez más fuertes; 45 monedas por oleada; récord personal. |
| **Misiones diarias** | 3 misiones deterministas por día (ganar, KOs, daño, parrys, súper, objetos, ganar con/en…) con 100–300 monedas. |
| **Repeticiones** | Cada combate se guarda como semilla + reglas + entradas RLE (unos KB) con hash de verificación; reproductor con pausa, ×¼–×4, saltos de ±5 s, cámara libre, HUD ocultable, exportar clip WebM y archivo `.bfr` (importable). |
| **Tutorial** | 9 lecciones detectadas sobre la simulación: moverse, saltar, ataque, smash, especial, escudo, agarre+lanzamiento, volver al escenario, KO. +200 monedas la primera vez. |

## 7. Economía (solo skins, sin dinero real)
- **Monedas** solo se ganan jugando (`shared/src/meta/rewards.ts`): 25 por partida + 12 por KO + daño hecho/10 (máx. 60) + 4 por parry; al ganar +40, +10 por rival y +6 por nivel de CPU; máximo 400 por combate; 0 en entrenamiento/tutorial. Misiones diarias 100–300. Se empieza con 1500.
- **Cápsulas** (`shared/src/meta/gacha.ts`): 1 = 100 monedas; ×10 = 900 monedas.
- **Probabilidades** por cápsula: Común 60 % · Raro 28 % · Épico 9 % · Legendario 2,7 % · Mítico 0,3 %. Se muestran siempre en la pantalla de cápsulas (verificado con 200 000 tiradas en los tests).
- **Garantías**: cada ×10 contiene al menos un Épico (si no sale, la última cápsula se mejora); **pity**: Legendario (o Mítico) garantizado como muy tarde en la cápsula 80; el contador se muestra.
- **Duplicados → fragmentos ✦**: Común 5, Raro 15, Épico 50, Legendario 150, Mítico 400. Con fragmentos se fabrica cualquier skin en la Colección: Común 40, Raro 120, Épico 360, Legendario 1000, Mítico 2600.
- Guardado local (`localStorage`) con suma de control. **Nunca** hay compra con dinero real, ni monedas premium, ni anuncios.

### Escalera de rarezas por personaje (6 skins cada uno, 120 en total)
| Rareza | Qué cambia |
|---|---|
| Común (×2) | Recolor de paleta. |
| Raro | Recolor + accesorios (sombreros, capas, armas alternativas). |
| Épico | Nuevo material + **elemento** de golpes y estela (fuego → hielo, etc.). |
| Legendario | Modelo dorado/especial + aura permanente + sonido de golpe único. |
| Mítico | Transformación completa + **entrada animada** propia + KO-effect propio. |

## 8. Presentación y flujo
`Pantalla de título (logo BRINKFALL animado)` → `Menú principal` → `Selección de personaje` (vitrina giratoria por jugador, skins) → `Selección de escenario` (miniatura animada, toggle eventos/Torneo) → `Pantalla VS` (poses y frases) → `3-2-1-¡AL BORDE!` → **combate** → `Resultados` (podio de figuras, stats, monedas) → revancha / volver.

- **HUD**: retrato + nombre + % grande (se tiñe de blanco → amarillo → rojo y tiembla con cada golpe), stocks como emblemas del personaje, barra de súper con chispa al llenarse.
- **Audio**: Web Audio sintetizado/procedural + muestras propias; música original por escenario (capas dinámicas: intensidad sube con los % y en el último stock).
- **Ajustes**: ES/EN, volumen por canal, calidad (Baja/Media/Alta/Ultra), escala de UI, shake de pantalla 0–100 %, reducir destellos, modo daltónico (contornos por jugador con forma, no solo color), subtítulos de anuncios, mapeo de controles.
- **Pantallas de carga** con consejos y un personaje girando.
- **Rendimiento**: 60 FPS; calidad automática si se cae por debajo de 55 FPS durante 3 s.

## 9. Plantel (20 personajes)
Cada personaje cubre un arquetipo distinto (tabla resumen), con pesos de 68 a 132 y dificultades de 3 a 9. Todos los nombres, diseños y movesets son originales.

**Convenciones de frame data**: valores en frames a 60 Hz. *Inicio* = primer frame activo − 1; *Total* = inicio + activo + final. Ángulo «auto» = 361 (§4.2). Lag de aterrizaje solo en aéreos. Valores de diseño de F0: se ajustan en F3–F5 con pruebas de juego y se regeneran aquí.

<!-- ROSTER:BEGIN (generado por tools/gen-docs.ts desde shared/src/characters — no editar a mano) -->

| # | Personaje | Arquetipo | Peso | Pod | Vel | Def | Alc | Rec | Dif | Pasiva |
|--:|---|---|--:|--:|--:|--:|--:|--:|--:|---|
| 1 | **VOLKAN** | Peso pesado | 132 | 10 | 2 | 8 | 6 | 3 | 4 | Calor de Fragua |
| 2 | **ESCARCHA** | Espadachín ligero | 84 | 6 | 7 | 4 | 8 | 5 | 6 | Escarcha Acumulada |
| 3 | **LUMINA** | Zoner | 78 | 5 | 5 | 3 | 9 | 9 | 6 | Planeo Lunar |
| 4 | **ESPINAL** | Rushdown | 98 | 7 | 7 | 6 | 4 | 5 | 3 | Piel de Espinas |
| 5 | **SEPIA** | Trampas | 96 | 6 | 4 | 6 | 8 | 6 | 8 | Tinta Venenosa |
| 6 | **GLITCH** | Teletransporte | 80 | 5 | 8 | 3 | 5 | 8 | 9 | Frame Perdido |
| 7 | **CADENCIA** | Ondas de sonido | 92 | 6 | 5 | 5 | 7 | 6 | 7 | Al Compás |
| 8 | **MAREJADA** | Pesado de alcance | 118 | 9 | 3 | 8 | 9 | 4 | 5 | Coraza de Coral |
| 9 | **MORILLA** | Estados alterados | 82 | 5 | 5 | 4 | 7 | 6 | 8 | Mezcla Inestable |
| 10 | **PRISMA** | Ilusiones | 90 | 5 | 6 | 5 | 7 | 6 | 9 | Mutis |
| 11 | **BALUARTE** | Embestidas | 112 | 7 | 6 | 8 | 4 | 5 | 4 | Coraza de Escamas |
| 12 | **TRUENA** | Aérea | 88 | 6 | 6 | 4 | 7 | 10 | 6 | Señora de los Cielos |
| 13 | **NÉBULO** | Gravedad | 94 | 6 | 4 | 6 | 8 | 8 | 7 | Órbita |
| 14 | **ABISAL** | Escurridizo | 70 | 4 | 6 | 2 | 8 | 9 | 7 | Cuerpo Etéreo |
| 15 | **SCARABEO** | Defensivo | 115 | 7 | 3 | 10 | 8 | 4 | 5 | Égida Solar |
| 16 | **AZOGUE** | Rebotes | 100 | 6 | 5 | 7 | 7 | 7 | 4 | Cuerpo Líquido |
| 17 | **UMBRA** | Sigilo | 92 | 7 | 8 | 4 | 5 | 6 | 7 | Acecho |
| 18 | **TORQUE** | Gadgets | 110 | 7 | 4 | 7 | 6 | 8 | 6 | Calderas |
| 19 | **RAÍZ** | Contraataques | 120 | 7 | 2 | 9 | 6 | 5 | 8 | Paciencia del Bonsái |
| 20 | **KOMETA** | Velocista | 68 | 3 | 10 | 2 | 3 | 7 | 7 | Velocidad Terminal |

### 01 · VOLKAN — *El Titán de la Forja*

**Arquetipo:** Peso pesado · **Peso:** superpesado (132) · **Elemento:** fuego · **Paleta:** #1d1a22 #3b3540 #ff5a12 #ffb02e #5a5e68 #a8722e

> Un titán de obsidiana forjado en el corazón de un volcán por herreros que llevan siglos muertos. Su pecho es un horno abierto y su martillo, un yunque arrancado de la montaña. Cada golpe que da alimenta el fuego que lo mantiene vivo.

**Personalidad:** Implacable, ritual y orgulloso. Combate como trabaja un herrero: golpe a golpe, sin prisa y sin piedad.  
**Silueta:** Mole de hombros colosales y cabeza hundida con cuernos de basalto, grietas de magma por todo el cuerpo, hombreras de hierro remachado y un martillo-yunque a dos manos.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■■■■ | ■■□□□□□□□□ | ■■■■■■■■□□ | ■■■■■■□□□□ | ■■■□□□□□□□ | ■■■■□□□□□□ |

Andar 0.62 · Correr 1.18 · Dash 1.3 · Aire 0.86 (acel. 0.04) · Gravedad 0.115 · Caída 1.95/2.9 · Saltos 2 · Salto 3.1/1.4 · Jumpsquat 5f · Tracción 0.12

**Pasiva — Calor de Fragua:** Cada golpe acertado sube el Calor (0-100). Cada 10 de Calor = +3 % de daño. Al llegar a 100 se SOBRECALIENTA: 3 s más lento y recibe 1 %/s. El especial abajo libera todo el Calor en una explosión.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Puño de Escoria** — Directo corto con el puño de roca. | 5 | 2 | 14 | 21 | 3.5 | 75° | 25 | 30 | — |  |
| Jab 2 | **Revés de Yunque** — Revés con el brazo-martillo. | 5 | 2 | 16 | 23 | 3.5 | 70° | 25 | 30 | — |  |
| Jab 3 | **Martillazo Final** — Martillazo descendente que lanza en diagonal. | 8 | 3 | 24 | 35 | 7 | 40° | 60 | 90 | — |  |
| Tilt lateral | **Barrido de Fragua** — Barrido horizontal con el martillo al rojo. | 11 | 3 | 22 | 36 | 13 | 38° | 35 | 95 | — |  |
| Tilt arriba | **Chimenea Ardiente** — La chimenea escupe una columna de ascuas por encima. | 9 | 6 | 24 | 39 | 12 | 90° | 40 | 105 | — |  |
| Tilt abajo | **Grieta de Magma** — Golpe al suelo que abre una grieta corta de lava. | 10 | 4 | 20 | 34 | 11 | 30° | 50 | 70 | — |  |
| Ataque en carrera | **Avalancha de Basalto** — Placaje con el hombro rodeado de chispas. | 10 | 8 | 30 | 48 | 13 | 45° | 70 | 80 | — |  |
| Smash lateral | **Golpe del Yunque** — Carga el martillo al rojo y lo descarga con todo el peso del cuerpo. | 20 | 4 | 40 | 64 | 24 | 40° | 40 | 102 | — | charge |
| Smash arriba | **Géiser de Lava** — Pisa el suelo y brota un géiser de magma por encima. | 17 | 6 | 38 | 61 | 21 | 90° | 35 | 100 | — | charge |
| Smash abajo | **Fractura Volcánica** — Golpea con ambos puños y el suelo estalla a los dos lados. | 18 | 4 | 42 | 64 | 19 | 25° | 45 | 95 | — | charge |
| Aéreo neutro | **Combustión** — El horno del pecho estalla en un anillo de fuego. | 8 | 10 | 25 | 43 | 11 | auto | 30 | 95 | 12 |  |
| Aéreo delante | **Mazazo Aéreo** — Martillazo vertical por delante. Lento pero devastador. | 16 | 4 | 35 | 55 | 17 | 45° | 30 | 98 | 18 |  |
| Aéreo atrás | **Codazo de Obsidiana** — Codazo hacia atrás, el aéreo más fiable. | 11 | 3 | 25 | 39 | 15 | auto | 25 | 100 | 12 |  |
| Aéreo arriba | **Erupción de Cráneo** — Cabezazo hacia arriba con la coronilla en llamas. | 10 | 5 | 28 | 43 | 14 | 85° | 30 | 100 | 12 |  |
| Aéreo abajo | **Yunque Caído** — Cae con el martillo por delante; el punto dulce es meteórico. | 18 | 6 | 40 | 64 | 18 | 270° | 20 | 90 | 24 | spike |
| Especial neutro | **Horno Abierto** — Abre el horno del pecho y escupe 3 bolas de escoria en arco. | 18 | 30 | 30 | 78 | 6 | 50° | 40 | 50 | — | projectile |
| Especial lateral | **Martillo Giratorio** — Gira el martillo y embiste. Superarmadura durante la carga. | 18 | 5 | 35 | 58 | 17 | 40° | 70 | 80 | — | armor |
| Especial arriba | **Columna de Vapor** — La chimenea expulsa un chorro de vapor que lo impulsa hacia arriba. | 8 | 20 | 30 | 58 | 10 | 80° | 60 | 60 | — | recovery |
| Especial abajo | **Templado** — Libera el Calor acumulado en una explosión radial (más Calor = más daño, de 8 a 22 %). | 12 | 6 | 30 | 48 | 8 | auto | 70 | 70 | — | passive |
| SÚPER | **Corazón de Volcán** — Arranca el yunque de su pecho, lo clava en el suelo y el escenario erupciona en un pilar de magma. | 8 | 50 | 70 | 128 | 40 | 50° | 100 | 90 | — | super, cinematic |
| Agarre | **Tenaza** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Brasa** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Lanzamiento de Escoria** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Fundición** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Horno Vertical** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Forjado** — Lo tumba sobre el yunque y le da tres martillazos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Titán de la Forja (Común) · Basalto Azul (Común) · Señor del Yunque (Raro) · Núcleo Glacial (Épico) · Rey de Bronce (Legendario) · Corazón de Sol (Mítico)

**Entrada:** Emerge de un río de lava, el magma escurre de sus hombros y apoya el martillo en el suelo, que se agrieta.  
**Victoria:** «El acero se templa con golpes.» / «Vuelve cuando seas más duro.» / «La forja nunca se apaga.»  
**Derrota:** Hinca una rodilla; el fuego de su pecho mengua, pero no se apaga.

**Voz/SFX:** Golpes de yunque metálicos, siseo de vapor y crepitar de brasas. · **Animación:** Peso absoluto: anticipaciones largas, impactos que hunden el suelo, recuperación lenta con vapor saliendo de las grietas. Camina plantando cada pie; el magma de las grietas pulsa con la respiración.

---

### 02 · ESCARCHA — *La Ronin del Invierno Eterno*

**Arquetipo:** Espadachín ligero · **Peso:** ligero (84) · **Elemento:** hielo · **Paleta:** #e8eef6 #2d4f86 #9fe6ff #13233f #c9d6e6 #6fb7ff

> Última guardiana de un templo sepultado bajo el glaciar. Juró no envainar su katana hasta que el invierno que devoró a su clan se rinda. Su sangre se volvió escarcha; su voluntad, acero.

**Personalidad:** Fría, disciplinada y letal. No desperdicia un solo movimiento ni una sola palabra.  
**Silueta:** Figura esbelta con armadura lacada blanca y azul, hombrera asimétrica de hielo, larga coleta blanca, faldón de placas y una katana de hielo translúcido.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■■■□□□ | ■■■■□□□□□□ | ■■■■■■■■□□ | ■■■■■□□□□□ | ■■■■■■□□□□ |

Andar 1 · Correr 1.85 · Dash 1.9 · Aire 1.02 (acel. 0.07) · Gravedad 0.12 · Caída 1.8/2.8 · Saltos 2 · Salto 3.4/1.5 · Jumpsquat 3f · Tracción 0.05

**Pasiva — Escarcha Acumulada:** Los golpes de katana dejan cargas de escarcha en el rival (máx. 3). Al tercer golpe el rival se congela 20 frames. Además, Escarcha patina: frena despacio y su roll es más largo.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Tsuki** — Estocada recta y rapidísima. | 3 | 2 | 12 | 17 | 2.5 | 70° | 20 | 25 | — |  |
| Jab 2 | **Kesa** — Corte diagonal. | 3 | 2 | 13 | 18 | 2.5 | 70° | 20 | 25 | — |  |
| Jab 3 | **Nieve Final** — Corte ascendente que deja un abanico de nieve. | 5 | 3 | 20 | 28 | 5 | 45° | 50 | 75 | — |  |
| Tilt lateral | **Iaido** — Desenvaina y corta en horizontal: punta más fuerte. | 7 | 3 | 20 | 30 | 10 | 40° | 35 | 90 | — |  |
| Tilt arriba | **Media Luna** — Arco por encima de la cabeza. | 6 | 6 | 16 | 28 | 8 | 92° | 30 | 95 | — |  |
| Tilt abajo | **Deslizamiento** — Se tumba sobre la barriga y patina cortando. | 6 | 8 | 18 | 32 | 7 | 30° | 40 | 70 | — |  |
| Ataque en carrera | **Tobogán** — Panzazo en carrera, larguísimo. | 7 | 12 | 20 | 39 | 8 | 60° | 50 | 65 | — |  |
| Smash lateral | **Corte del Glaciar** — Gran corte vertical; la punta congela. | 15 | 3 | 34 | 52 | 17 | auto | 40 | 96 | — | charge |
| Smash arriba | **Pilar de Hielo** — Clava la katana y brota un pilar de hielo. | 12 | 6 | 30 | 48 | 15 | 90° | 35 | 96 | — | charge |
| Smash abajo | **Rosa de Escarcha** — Corte giratorio a ras de suelo, ambos lados. | 9 | 4 | 30 | 43 | 13 | 30° | 40 | 88 | — | charge |
| Aéreo neutro | **Torbellino** — Gira con la katana extendida. | 5 | 10 | 18 | 33 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Luna Creciente** — Arco frontal de arriba abajo, perfecto para presionar. | 6 | 4 | 20 | 30 | 9 | 45° | 30 | 85 | 8 |  |
| Aéreo atrás | **Retorno** — Corte invertido hacia atrás sin girarse. | 8 | 3 | 20 | 31 | 11 | auto | 30 | 95 | 10 |  |
| Aéreo arriba | **Copo Ascendente** — Corte en arco sobre la cabeza. | 5 | 5 | 18 | 28 | 8 | 85° | 30 | 90 | 7 |  |
| Aéreo abajo | **Estalactita** — Cae en vertical con la punta por delante. | 12 | 20 | 24 | 56 | 10 | 280° | 20 | 70 | 16 | spike |
| Especial neutro | **Senbon Helado** — Lanza 3 agujas de hielo; cargado, 5. | 12 | 30 | 22 | 64 | 3 | 40° | 20 | 35 | — | projectile, charge |
| Especial lateral | **Iai Relámpago** — Desenvaina en un parpadeo y atraviesa al rival. | 14 | 4 | 28 | 46 | 12 | 45° | 50 | 80 | — | dash |
| Especial arriba | **Ventisca Ascendente** — Sube girando dentro de un remolino de nieve. | 6 | 20 | 28 | 54 | 7 | 80° | 50 | 55 | — | recovery, multihit |
| Especial abajo | **Espejo de Hielo** — Contraataque: si le golpean, corta desde atrás y congela. | 4 | 22 | 26 | 52 | 9 | auto | 60 | 70 | — | counter |
| SÚPER | **Mil Cortes del Invierno** — Envaina despacio; el escenario se congela y mil cortes atraviesan la pantalla al cerrarse la vaina. | 6 | 4 | 70 | 80 | 38 | 45° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo Polar** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Picotazo** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Patinazo** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Ventisca Trasera** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Géiser** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Hielo Fino** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Ronin del Invierno (Común) · Luna Carmesí (Común) · Shogun del Glaciar (Raro) · Hoja de Tormenta (Épico) · Emperatriz de Jade (Legendario) · Avatar del Cero Absoluto (Mítico)

**Entrada:** Una ventisca cruza el escenario; cuando se disipa, ella está arrodillada con la mano en la empuñadura.  
**Victoria:** «Un corte. Suficiente.» / «El invierno no perdona.» / «Tu acero aún está caliente. El mío no.»  
**Derrota:** Clava la katana en el suelo y se inclina en silencio.

**Voz/SFX:** Desenvainar cristalino, crujidos de hielo y viento helado. · **Animación:** Precisión de iaido: largas quietudes y cortes de 1-2 frames con arcos de luz fría. Los pies se deslizan como sobre hielo; la coleta y el faldón llevan muelles.

---

### 03 · LUMINA — *La Serafín de la Polilla*

**Arquetipo:** Zoner · **Peso:** ligero (78) · **Elemento:** luz lunar · **Paleta:** #f0e6cf #3b2a5c #ffe9a3 #8a6bd6 #1c1530 #d9b24a

> Sacerdotisa de un culto nocturno que custodia la última llama de la luna. Sus alas de polilla nacieron de la fe; su farol contiene un fragmento de luz que ciega a los indignos.

**Personalidad:** Serena, enigmática y protectora. Habla en susurros y castiga en destellos.  
**Silueta:** Silueta alta y vertical: cuatro alas de polilla con ocelos luminosos, antenas emplumadas, túnica larga de sacerdotisa y un báculo con farol colgante.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■□□□□□ | ■■■■■□□□□□ | ■■■□□□□□□□ | ■■■■■■■■■□ | ■■■■■■■■■□ | ■■■■■■□□□□ |

Andar 0.9 · Correr 1.45 · Dash 1.5 · Aire 1.05 (acel. 0.06) · Gravedad 0.085 · Caída 1.3/2.2 · Saltos 3 · Salto 3.3/1.4 · Jumpsquat 4f · Tracción 0.1 · Planea

**Pasiva — Planeo Lunar:** Mantener salto en el aire activa un planeo largo de hasta 3 s. Durante el planeo puede usar aéreos sin perderlo.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Polvo de Ala** — Aleteo corto que suelta escamas brillantes. | 4 | 2 | 14 | 20 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Farolazo** — Golpe con el farol. | 4 | 3 | 16 | 23 | 3 | 70° | 20 | 30 | — |  |
| Jab 3 | **Destello** — El farol suelta un flash que empuja. | 6 | 3 | 22 | 31 | 5 | 40° | 55 | 70 | — |  |
| Tilt lateral | **Báculo Curvo** — Barrido largo con el báculo. | 8 | 4 | 20 | 32 | 9 | 35° | 35 | 85 | — |  |
| Tilt arriba | **Halo** — Gira el farol por encima creando un halo. | 7 | 8 | 18 | 33 | 8 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Polilla Baja** — Barre el suelo con las alas. | 6 | 3 | 16 | 25 | 6 | 70° | 40 | 60 | — |  |
| Ataque en carrera | **Vuelo Rasante** — Se lanza en planeo corto. | 9 | 10 | 22 | 41 | 8 | 55° | 50 | 70 | — |  |
| Smash lateral | **Vidriera Rota** — Abre las alas de golpe: un abanico de cristales de luz. | 16 | 4 | 34 | 54 | 15 | 40° | 35 | 95 | — | charge |
| Smash arriba | **Columna de Luz** — Alza el farol y cae un rayo de luz. | 14 | 8 | 30 | 52 | 14 | 90° | 30 | 98 | — | charge |
| Smash abajo | **Polvo de Estrellas** — Sacude las alas en el suelo hacia ambos lados. | 12 | 6 | 30 | 48 | 12 | 25° | 40 | 90 | — | charge |
| Aéreo neutro | **Remolino de Escamas** — Gira con las alas abiertas. | 6 | 12 | 18 | 36 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Farol Pendular** — Balancea el farol hacia delante. | 9 | 5 | 22 | 36 | 10 | 45° | 30 | 90 | 10 |  |
| Aéreo atrás | **Ala Trasera** — Golpe seco con las alas traseras. | 8 | 3 | 20 | 31 | 11 | auto | 25 | 98 | 9 |  |
| Aéreo arriba | **Antenazo** — Látigo con las antenas plumosas. | 6 | 4 | 18 | 28 | 8 | 85° | 30 | 92 | 7 |  |
| Aéreo abajo | **Estrella Fugaz** — Suelta la estrella del farol hacia abajo. | 12 | 6 | 24 | 42 | 10 | 270° | 25 | 75 | 12 | spike |
| Especial neutro | **Estrella Cargada** — Carga una estrella en el farol y la dispara; más carga, más grande. | 10 | 90 | 24 | 124 | 5 | 40° | 40 | 60 | — | projectile, charge |
| Especial lateral | **Polilla Guía** — Lanza una polilla de luz teledirigible. | 18 | 120 | 26 | 164 | 6 | 60° | 35 | 50 | — | projectile |
| Especial arriba | **Ascenso Lunar** — Batida enorme hacia arriba y entra en planeo. | 6 | 16 | 22 | 44 | 4 | 90° | 40 | 30 | — | recovery |
| Especial abajo | **Farol Trampa** — Deja el farol en el suelo: ciega a quien se acerque. | 16 | 300 | 22 | 338 | 6 | 80° | 40 | 40 | — | trap |
| SÚPER | **Noche de Vidrieras** — Todo se oscurece; una catedral de luz aparece y sus vidrieras disparan haces de colores. | 10 | 70 | 60 | 140 | 35 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo Peludo** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Escamas** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Brisa** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Vuelo Nocturno** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Polilla a la Luz** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Polvo Dormilón** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Serafín Lunar (Común) · Polilla de Ceniza (Común) · Abadesa del Eclipse (Raro) · Luz del Abismo (Épico) · Reina de Nácar (Legendario) · Diosa de la Luna Llena (Mítico)

**Entrada:** Una columna de luz lunar desciende; ella baja con las alas abiertas y el farol encendido.  
**Victoria:** «La luz siempre vuelve.» / «Descansa. La noche te cuida.» / «Has visto la llama. Ya no la olvidarás.»  
**Derrota:** Pliega las alas y apoya la frente en el báculo.

**Voz/SFX:** Campanillas de cristal, aleteos de terciopelo y zumbido cálido de farol. · **Animación:** Flota apenas sobre el suelo; aleteo lento con muelles en las alas. Los hechizos se lanzan con gestos amplios y simétricos; el farol oscila con inercia.

---

### 04 · ESPINAL — *El Púgil del Desierto*

**Arquetipo:** Rushdown · **Peso:** medio (98) · **Elemento:** espinas · **Paleta:** #2f6b3a #1b3d22 #d9c27a #c23a2e #6b4a2e #e8e0c8

> Nacido de la savia de un cactus milenario en el corazón de un desierto de sal, Espinal ganó cien combates a puño limpio en los fosos de las caravanas. Su piel es coraza y cada espina, una promesa de dolor.

**Personalidad:** Bravucón, incansable y leal. Disfruta del intercambio de golpes más que de la victoria.  
**Silueta:** Torso en V enorme con piel verde surcada de costillas y espinas, flor roja en el hombro, vendas en los antebrazos y guanteletes de cuero con nudilleras de hueso.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■□□□□□□ | ■■■■■□□□□□ | ■■■□□□□□□□ |

Andar 1.05 · Correr 1.9 · Dash 2 · Aire 0.95 (acel. 0.06) · Gravedad 0.125 · Caída 1.9/2.9 · Saltos 2 · Salto 3.2/1.4 · Jumpsquat 4f · Tracción 0.11

**Pasiva — Piel de Espinas:** Quien le agarre o le golpee con un ataque cuerpo a cuerpo sin arma recibe 1,5 % por pinchazo. Al quedar por debajo del 50 % de daño de su rival, sus golpes de puño ganan +1 frame de hitstun (presión).

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Jab** — Directo de izquierda, salida en 2 frames. | 2 | 2 | 10 | 14 | 2 | 75° | 15 | 20 | — |  |
| Jab 2 | **Cross** — Directo de derecha. | 3 | 2 | 12 | 17 | 2.5 | 75° | 15 | 22 | — |  |
| Jab 3 | **Gancho del Oasis** — Gancho al hígado que dobla al rival. | 4 | 3 | 18 | 25 | 5 | 50° | 50 | 75 | — |  |
| Tilt lateral | **Uno-Dos Arenoso** — Doble directo avanzando. | 5 | 6 | 16 | 27 | 8 | 40° | 30 | 85 | — | multihit |
| Tilt arriba | **Uppercut Corto** — Gancho ascendente para combos. | 4 | 4 | 14 | 22 | 7 | 88° | 40 | 80 | — |  |
| Tilt abajo | **Al Cuerpo** — Golpe bajo agachado. | 4 | 3 | 12 | 19 | 6 | 75° | 40 | 55 | — |  |
| Ataque en carrera | **Embestida de Campeón** — Hombro por delante con el cinturón brillando. | 7 | 6 | 22 | 35 | 9 | 50° | 60 | 70 | — |  |
| Smash lateral | **KO del Siglo** — Superman punch: salta y descarga el guante de arenisca. | 14 | 3 | 30 | 47 | 17 | auto | 40 | 100 | — | charge |
| Smash arriba | **Gancho al Cielo** — Uppercut de cuerpo entero que suelta pétalos. | 11 | 4 | 30 | 45 | 16 | 90° | 35 | 98 | — | charge |
| Smash abajo | **Terremoto de Puños** — Golpea el suelo con los dos guantes. | 12 | 4 | 30 | 46 | 14 | 25° | 45 | 92 | — | charge |
| Aéreo neutro | **Bola de Espinas** — Se encoge y las espinas salen disparadas. | 4 | 8 | 16 | 28 | 8 | auto | 25 | 80 | 7 |  |
| Aéreo delante | **Directo Aéreo** — Puñetazo frontal en el aire. | 6 | 3 | 18 | 27 | 9 | 45° | 30 | 90 | 8 |  |
| Aéreo atrás | **Revés Saguaro** — Revés giratorio hacia atrás. | 7 | 3 | 20 | 30 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Flor Cortante** — La flor de la cabeza gira como una sierra. | 5 | 6 | 16 | 27 | 7 | 85° | 30 | 90 | 6 | multihit |
| Aéreo abajo | **Martillo de Arena** — Doble puño hacia abajo, meteórico. | 12 | 4 | 26 | 42 | 12 | 270° | 20 | 80 | 14 | spike |
| Especial neutro | **Espinas al Viento** — Sacude el cuerpo y dispara una ráfaga corta de espinas. | 9 | 20 | 18 | 47 | 1.5 | 60° | 10 | 10 | — | projectile, multihit |
| Especial lateral | **Gancho Tornado** — Avanza girando con un gancho cargado. Superarmadura en el primer giro. | 12 | 10 | 26 | 48 | 13 | 45° | 50 | 80 | — | armor |
| Especial arriba | **Cohete de Raíz** — Las raíces lo propulsan con un uppercut ascendente. | 4 | 14 | 28 | 46 | 9 | 85° | 45 | 70 | — | recovery |
| Especial abajo | **Guardia de Campeón** — Bloqueo con los guantes; si recibe un golpe, contragolpea con un gancho. | 5 | 20 | 24 | 49 | 11 | 40° | 55 | 80 | — | counter |
| SÚPER | **Combate de Campeonato** — Suena la campana: un ring aparece, 12 golpes de combo y un uppercut final mientras cae confeti de pétalos. | 4 | 8 | 60 | 72 | 38 | 80° | 90 | 85 | — | super, cinematic |
| Agarre | **Clinch** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Cabezazo Espinoso** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Directo de Salida** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Suplex del Desierto** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Flor de Lis** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Cuenta Atrás** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Púgil de Sal (Común) · Cardo Nocturno (Común) · Campeón de Caravana (Raro) · Espina de Ceniza (Épico) · Coloso Dorado (Legendario) · Rey del Oasis (Mítico)

**Entrada:** Llega caminando entre un remolino de arena, se truena los nudillos y se pone en guardia.  
**Victoria:** «¿Ya? Estaba calentando.» / «El desierto no tiene piedad. Yo tampoco.» / «Otra muesca en el guante.»  
**Derrota:** Escupe arena, sonríe y levanta el pulgar.

**Voz/SFX:** Golpes de cuero acolchado, campana de ring y crujir de arena. · **Animación:** Guardia de boxeo baja, rebote constante sobre las puntas de los pies, ganchos con rotación completa de cadera. Las espinas vibran con cada impacto recibido.

---

### 05 · SEPIA — *La Asesina de la Tinta*

**Arquetipo:** Trampas · **Peso:** medio (96) · **Elemento:** tinta · **Paleta:** #2a1a3a #7a2a5a #d9b8a0 #0e0b14 #5ad6c8 #b07bff

> Criada en los acantilados de un reino de cefalópodos, Sepia fue la mejor asesina del Gremio de la Tinta hasta que el gremio la traicionó. Ahora caza a sus antiguos maestros con dagas curvas, venenos y trampas que nadie ve venir.

**Personalidad:** Calculadora, paciente y sardónica. Siempre tiene un plan, y otro detrás.  
**Silueta:** Asesina esbelta con capucha que se abre en seis tentáculos a la espalda, armadura de cuero oscuro con ventosas, máscara de nácar y dos dagas curvas.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■□□□□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■■■□□□□ | ■■■■■■■■□□ |

Andar 0.85 · Correr 1.5 · Dash 1.6 · Aire 0.92 (acel. 0.05) · Gravedad 0.105 · Caída 1.65/2.6 · Saltos 2 · Salto 3.2/1.4 · Jumpsquat 4f · Tracción 0.09

**Pasiva — Tinta Venenosa:** Algunos ataques dejan charcos de tinta (máx. 3, 8 s). Los rivales que los pisan quedan sin tracción y reciben +10 % de daño de Sepia mientras sigan manchados (3 s).

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Tajo Rápido** — Corte corto con la daga derecha. | 4 | 2 | 12 | 18 | 2.5 | 70° | 20 | 25 | — |  |
| Jab 2 | **Ráfaga de Dagas** — Cortes alternos muy rápidos. | 4 | 10 | 14 | 28 | 0.8 | 80° | 10 | 10 | — | multihit |
| Jab 3 | **Estocada Cruzada** — Doble estocada que lanza. | 6 | 3 | 20 | 29 | 5 | 45° | 55 | 75 | — |  |
| Tilt lateral | **Látigo de Tentáculo** — Un tentáculo golpea a media distancia. | 8 | 4 | 20 | 32 | 9 | 40° | 35 | 85 | — |  |
| Tilt arriba | **Arco Ascendente** — Tajo vertical de daga. | 7 | 5 | 18 | 30 | 8 | 90° | 40 | 85 | — |  |
| Tilt abajo | **Charco de Tinta** — Barrido bajo que deja tinta. | 7 | 4 | 18 | 29 | 6 | 30° | 40 | 50 | — | trap |
| Ataque en carrera | **Embestida Sombría** — Desliza bajo el rival con un corte. | 9 | 8 | 22 | 39 | 8 | 55° | 55 | 65 | — |  |
| Smash lateral | **Garra del Kraken** — Los seis tentáculos golpean a la vez hacia delante. | 16 | 4 | 34 | 54 | 17 | 40° | 40 | 100 | — | charge |
| Smash arriba | **Géiser de Tinta** — Una columna de tinta a presión hacia arriba. | 13 | 8 | 30 | 51 | 15 | 90° | 35 | 95 | — | charge |
| Smash abajo | **Corona de Hojas** — Gira con las dagas a ras de suelo. | 12 | 8 | 32 | 52 | 14 | 30° | 40 | 90 | — | charge, multihit |
| Aéreo neutro | **Torbellino** — Gira en el aire con dagas y tentáculos. | 6 | 14 | 20 | 40 | 9 | auto | 25 | 85 | 9 | multihit |
| Aéreo delante | **Corte Descendente** — Tajo vertical frontal. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 10 |  |
| Aéreo atrás | **Coz de Tentáculo** — Golpe trasero con los tentáculos. | 9 | 3 | 22 | 34 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Abanico** — Tentáculos en abanico hacia arriba. | 7 | 6 | 18 | 31 | 8 | 85° | 30 | 92 | 8 |  |
| Aéreo abajo | **Ancla de Tinta** — Cae con las dagas por delante. | 14 | 5 | 28 | 47 | 12 | 270° | 20 | 80 | 15 | spike |
| Especial neutro | **Vial de Veneno** — Lanza un frasco que estalla en un charco venenoso. | 14 | 40 | 22 | 76 | 7 | 60° | 40 | 50 | — | projectile, trap |
| Especial lateral | **Nube de Tinta** — Escupe tinta que ciega y ensucia. | 12 | 12 | 26 | 50 | 4 | 45° | 30 | 30 | — | projectile, status |
| Especial arriba | **Ascenso de Tentáculos** — Sus tentáculos la impulsan hacia arriba girando. | 7 | 24 | 26 | 57 | 2 | 80° | 30 | 20 | — | recovery, multihit |
| Especial abajo | **Trampa de Garfio** — Esconde una trampa de garfios en el suelo. | 18 | 180 | 20 | 218 | 14 | 70° | 50 | 85 | — | trap |
| SÚPER | **Marea Negra** — El escenario se cubre de tinta; Sepia emerge de ella una y otra vez apuñalando desde todas direcciones. | 6 | 10 | 60 | 76 | 40 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Presa de Ventosas** — Atrapa con un tentáculo. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Puñalada** — Daga en el costado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Arrojar** — Lanza al rival hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Volteo** — Lo voltea por encima de su hombro. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Lanzamiento al Cielo** — Los tentáculos lo lanzan arriba. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Hundir** — Lo aplasta contra el suelo. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Asesina de la Tinta (Común) · Coral Rojo (Común) · Corsaria del Gremio (Raro) · Tinta Abisal (Épico) · Dama de Ébano (Legendario) · Reina Kraken (Mítico)

**Entrada:** Una nube de tinta estalla en el suelo; ella ya estaba allí, girando una daga entre los dedos.  
**Victoria:** «Nunca viste la trampa. Nadie la ve.» / «Tinta y sangre. Mismo color.» / «Siguiente nombre de la lista.»  
**Derrota:** Se envuelve en sus tentáculos y desaparece en tinta.

**Voz/SFX:** Siseos líquidos, filos metálicos y burbujeo de tinta. · **Animación:** Movimiento líquido y asimétrico: los tentáculos de la espalda se mueven con desfase como capas pesadas. Ataques de cuchillo rápidos en arcos bajos; pone trampas con un giro de muñeca.

---

### 06 · GLITCH — *El Fantasma de la Red*

**Arquetipo:** Teletransporte · **Peso:** ligero (80) · **Elemento:** datos · **Paleta:** #111118 #2a2a36 #22f0ff #ff2bd6 #8dff3a #8890a6

> Una inteligencia de combate que escapó de un servidor militar y se construyó un cuerpo de fibra de carbono. Se mueve entre fotogramas: lo que ves de Glitch es siempre lo que ya ha pasado.

**Personalidad:** Burlona, imprevisible y fría como un algoritmo que ha aprendido a divertirse.  
**Silueta:** Ninja ciberpunk de cuerpo fibroso negro, casco con orejas felinas y visor en V de neón, bufanda de datos que se descompone en píxeles de luz y dos hojas de energía.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■□□□□□ | ■■■■■■■■□□ | ■■■□□□□□□□ | ■■■■■□□□□□ | ■■■■■■■■□□ | ■■■■■■■■■□ |

Andar 1.1 · Correr 2.1 · Dash 2.2 · Aire 1.1 (acel. 0.08) · Gravedad 0.12 · Caída 1.85/2.9 · Saltos 2 · Salto 3.5/1.5 · Jumpsquat 3f · Tracción 0.1

**Pasiva — Frame Perdido:** Cada 10 s se carga un «frame perdido»: el siguiente golpe que reciba lo atraviesa sin efecto (se pixela). Un icono en el HUD indica cuándo está listo.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Zarpazo.exe** — Arañazo rápido. | 3 | 2 | 11 | 16 | 2 | 70° | 15 | 22 | — |  |
| Jab 2 | **Zarpazo.bak** — Arañazo duplicado. | 3 | 2 | 12 | 17 | 2 | 70° | 15 | 22 | — |  |
| Jab 3 | **Ctrl+Z** — Retrocede un paso dejando un eco que golpea. | 5 | 3 | 18 | 26 | 5 | 45° | 50 | 70 | — |  |
| Tilt lateral | **Lag Spike** — Patada que aparece 3 frames tarde (mixup). | 7 | 3 | 18 | 28 | 8 | 40° | 35 | 85 | — |  |
| Tilt arriba | **Orejas de Antena** — Descarga eléctrica entre las orejas. | 5 | 5 | 15 | 25 | 7 | 90° | 35 | 88 | — |  |
| Tilt abajo | **Cola de Cable** — Barrido con la cola. | 5 | 3 | 14 | 22 | 6 | 75° | 40 | 55 | — |  |
| Ataque en carrera | **Paquete Perdido** — Se pixela y reaparece tras el rival golpeando. | 9 | 6 | 22 | 37 | 8 | 50° | 55 | 70 | — |  |
| Smash lateral | **Sobrecarga** — Zarpazo con un arco de datos que distorsiona. | 13 | 4 | 30 | 47 | 15 | auto | 40 | 96 | — | charge |
| Smash arriba | **Subida de Firmware** — Columna de píxeles hacia arriba. | 11 | 6 | 28 | 45 | 14 | 90° | 30 | 98 | — | charge |
| Smash abajo | **Pantallazo Azul** — Dos réplicas golpean a ambos lados a la vez. | 10 | 4 | 28 | 42 | 13 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Bucle Infinito** — Gira como un icono de carga. | 4 | 10 | 16 | 30 | 7 | auto | 20 | 85 | 7 |  |
| Aéreo delante | **Corte de Datos** — Zarpazo aéreo con estela de código. | 6 | 3 | 18 | 27 | 9 | 45° | 30 | 88 | 8 |  |
| Aéreo atrás | **Retro-compatible** — Coz digital hacia atrás. | 7 | 3 | 19 | 29 | 11 | auto | 25 | 98 | 9 |  |
| Aéreo arriba | **Antena Wi-Fi** — Volteretas con ondas de señal. | 5 | 6 | 16 | 27 | 7 | 85° | 30 | 92 | 6 |  |
| Aéreo abajo | **Descarga** — Cae en vertical en forma de flecha de descarga. | 10 | 6 | 24 | 40 | 9 | 270° | 20 | 75 | 12 | spike |
| Especial neutro | **Bola de Pelo.zip** — Escupe una bola de píxeles que se descomprime al impactar. | 13 | 50 | 22 | 85 | 6 | 50° | 35 | 50 | — | projectile |
| Especial lateral | **Teletransporte** — Desaparece y reaparece a 6 unidades (dirigible). Si aparece dentro del rival, lo golpea. | 8 | 4 | 22 | 34 | 6 | 45° | 50 | 60 | — | teleport |
| Especial arriba | **Salto de Línea** — Doble teletransporte vertical dirigible. | 6 | 4 | 24 | 34 | 0 | 0° | 0 | 0 | — | recovery, teleport |
| Especial abajo | **Punto de Guardado** — Deja un checkpoint; al volver a pulsar, vuelve a él (y a su % de entonces −5 %). | 10 | 1 | 20 | 31 | 0 | 0° | 0 | 0 | — | utility |
| SÚPER | **Reinicio del Sistema** — La pantalla se rompe en píxeles; Glitch aparece en 9 sitios a la vez y el escenario se «reinicia» sobre el rival. | 8 | 6 | 60 | 74 | 37 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Captura de Pantalla** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Ping** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Enviar** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Papelera** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Subir a la Nube** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Formatear** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Fantasma (Común) · Código Rojo (Común) · Ronin Digital (Raro) · Virus Esmeralda (Épico) · Núcleo de Oro (Legendario) · Singularidad (Mítico)

**Entrada:** La pantalla parpadea; Glitch se compila fragmento a fragmento de luz y abre los ojos del visor.  
**Victoria:** «Error: oponente no encontrado.» / «Partida guardada. La tuya no.» / «Lag de tu parte.»  
**Derrota:** Se congela, se pixela y se reinicia con un pitido.

**Voz/SFX:** Bitcrush, ruido de módem y bips de 8 bits. · **Animación:** Movimiento entrecortado: poses que saltan 1-2 frames (stutter controlado), post-imágenes de color. La bufanda tiene muelle; las hojas dejan estelas de datos.

---

### 07 · CADENCIA — *La Bardo de Guerra*

**Arquetipo:** Ondas de sonido · **Peso:** medio (92) · **Elemento:** sonido · **Paleta:** #3a1f2e #b8862e #ff4f6a #2a2a3a #f0d9b0 #4ad0ff

> Barda de una orden de guerreras que libraban batallas a ritmo de tambor. Su hacha-laúd, Resonancia, convierte cada acorde en una onda de choque. Recorre los campos de batalla buscando la canción perfecta: la del último golpe.

**Personalidad:** Carismática, intensa y teatral. Pelea como quien toca un concierto: con el público en el bolsillo.  
**Silueta:** Guerrera atlética con melena trenzada, armadura de cuero con tachuelas de bronce, tambores de guerra a la cadera y un hacha de doble filo con cuerdas tensas en el mango.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■□□□ |

Andar 0.95 · Correr 1.65 · Dash 1.7 · Aire 0.98 (acel. 0.06) · Gravedad 0.11 · Caída 1.7/2.7 · Saltos 2 · Salto 3.3/1.45 · Jumpsquat 4f · Tracción 0.1

**Pasiva — Al Compás:** Un pulso de 120 BPM marca el ritmo (los tambores brillan). Atacar en el pulso (±4 frames) da +15 % de daño y suma una nota; con 4 notas, el siguiente especial es doble.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Golpe de Mango** — Empujón con el mango del hacha. | 3 | 2 | 12 | 17 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Contratiempo** — Revés con el filo. | 3 | 2 | 12 | 17 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 3 | **Acorde Final** — Rasgueo que libera una onda corta. | 6 | 4 | 20 | 30 | 5 | 40° | 55 | 72 | — |  |
| Tilt lateral | **Tajo Grave** — Barrido horizontal de hacha. | 7 | 4 | 18 | 29 | 9 | 38° | 35 | 85 | — |  |
| Tilt arriba | **Platillo** — Golpe en arco por encima. | 5 | 5 | 15 | 25 | 7 | 92° | 35 | 88 | — |  |
| Tilt abajo | **Redoble** — Golpe bajo con el tambor. | 6 | 3 | 16 | 25 | 6 | 70° | 45 | 55 | — |  |
| Ataque en carrera | **Carga de Batalla** — Embestida con el hacha por delante. | 8 | 8 | 22 | 38 | 8 | 50° | 55 | 70 | — |  |
| Smash lateral | **Fortissimo** — Hachazo cargado con onda de choque. | 15 | 5 | 32 | 52 | 16 | auto | 40 | 98 | — | charge |
| Smash arriba | **Crescendo** — Alza el hacha y estalla un acorde vertical. | 12 | 8 | 30 | 50 | 15 | 90° | 30 | 96 | — | charge, multihit |
| Smash abajo | **Tambores de Guerra** — Golpea el suelo a ambos lados al compás. | 11 | 8 | 30 | 49 | 14 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Molinete** — Gira con el hacha. | 5 | 12 | 18 | 35 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Tajo Aéreo** — Hachazo frontal. | 7 | 4 | 18 | 29 | 9 | 45° | 30 | 88 | 8 |  |
| Aéreo atrás | **Coz** — Patada trasera. | 8 | 3 | 20 | 31 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Arpegio** — Barrido ascendente del hacha. | 6 | 5 | 18 | 29 | 8 | 85° | 30 | 92 | 7 |  |
| Aéreo abajo | **Golpe de Bombo** — Cae con el hacha hacia abajo. | 13 | 5 | 26 | 44 | 11 | 275° | 25 | 80 | 14 | spike |
| Especial neutro | **Onda Sónica** — Un acorde lanza una onda de choque que atraviesa. | 12 | 40 | 22 | 74 | 7 | 45° | 40 | 55 | — | projectile |
| Especial lateral | **Muro de Sonido** — Planta un tambor de guerra que emite ondas. | 16 | 240 | 22 | 278 | 3 | 60° | 40 | 30 | — | trap |
| Especial arriba | **Ascenso Armónico** — La resonancia la impulsa hacia arriba. | 8 | 16 | 26 | 50 | 8 | 80° | 50 | 60 | — | recovery |
| Especial abajo | **Cambio de Ritmo** — Cambia el tempo: el pulso se acelera durante 5 s. | 10 | 1 | 16 | 27 | 0 | 0° | 0 | 0 | — | utility |
| SÚPER | **Himno de Guerra** — Un coro de guerreras espectrales aparece tras ella; el último acorde arrasa el escenario. | 8 | 80 | 50 | 138 | 36 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Agarre** — Sujeta con la mano libre. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Golpe de Pomo** — Golpe con el pomo. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Empujón** — Lanza hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Giro de Baile** — Gira y lanza hacia atrás. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Al Escenario** — Lanza hacia arriba. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Mosh** — Lo estampa contra el suelo. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Bardo de Guerra (Común) · Cántico de Hielo (Común) · Valquiria del Ritmo (Raro) · Distorsión (Épico) · Diva de Oro (Legendario) · Sinfonía Astral (Mítico)

**Entrada:** Un redoble de tambores; ella entra girando el hacha y rasga un acorde que hace vibrar el suelo.  
**Victoria:** «¡Y ese es el final de la canción!» / «Ni una nota fuera de tiempo.» / «¡Otra! ¡Otra!»  
**Derrota:** Apoya el hacha y aplaude al ritmo, sonriendo.

**Voz/SFX:** Tambores, cuerdas graves distorsionadas y ondas de choque. · **Animación:** Todo va a tempo: el idle marca el pulso con el pie, los ataques caen en el tiempo fuerte. Giros amplios del hacha con follow-through largo; la melena trenzada con muelle.

---

### 08 · MAREJADA — *El Capitán de la Marea Negra*

**Arquetipo:** Pesado de alcance · **Peso:** pesado (118) · **Elemento:** agua · **Paleta:** #5d7b96 #2c3a4a #e6edf2 #7a2a22 #c9a24a #ff6b4a

> Capitán de una flota corsaria que se hundió en la tormenta del siglo. Marejada volvió del fondo transformado en tiburón martillo, arrastrando el ancla de su barco. Sigue reclamando los mares, ahora a golpes.

**Personalidad:** Bravo, ruidoso y generoso con sus aliados. Cruel con los que le niegan un brindis.  
**Silueta:** Corpachón de tiburón martillo con piel gris surcada de cicatrices, abrigo de capitán raído, parche en un ojo, coral incrustado en el hombro y un ancla gigante encadenada.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■■■□ | ■■■□□□□□□□ | ■■■■■■■■□□ | ■■■■■■■■■□ | ■■■■□□□□□□ | ■■■■■□□□□□ |

Andar 0.78 · Correr 1.45 · Dash 1.55 · Aire 0.9 (acel. 0.045) · Gravedad 0.11 · Caída 1.8/2.75 · Saltos 2 · Salto 3.1/1.35 · Jumpsquat 5f · Tracción 0.1

**Pasiva — Coraza de Coral:** Sus ataques smash tienen superarmadura durante la carga (aguanta golpes de hasta 12 %). Cada golpe aguantado rompe un trozo de coral: 3 trozos por stock.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Garfio** — Golpe con el puño de coral. | 5 | 2 | 14 | 21 | 3 | 75° | 25 | 30 | — |  |
| Jab 2 | **Cadenazo** — Látigo corto de cadena. | 6 | 3 | 16 | 25 | 3.5 | 70° | 25 | 30 | — |  |
| Jab 3 | **¡Al Abordaje!** — Barrido con el ancla. | 9 | 4 | 26 | 39 | 7 | 40° | 60 | 88 | — |  |
| Tilt lateral | **Ancla Lateral** — Balanceo horizontal del ancla, alcance enorme. | 12 | 4 | 24 | 40 | 12 | 38° | 40 | 92 | — |  |
| Tilt arriba | **Aleta Dorsal** — Cabezazo de aleta hacia arriba. | 9 | 5 | 22 | 36 | 11 | 90° | 40 | 100 | — |  |
| Tilt abajo | **Arrastre de Cadena** — Barre el suelo con la cadena. | 10 | 6 | 22 | 38 | 9 | 30° | 45 | 65 | — |  |
| Ataque en carrera | **Embestida de Proa** — Carga con la cabeza-martillo. | 11 | 8 | 30 | 49 | 12 | 45° | 70 | 78 | — |  |
| Smash lateral | **Ancla Echada** — Lanza el ancla hacia delante con toda la cadena. | 19 | 5 | 40 | 64 | 22 | 40° | 40 | 100 | — | charge, armor |
| Smash arriba | **Tromba** — Gira el ancla sobre la cabeza levantando un remolino. | 16 | 10 | 38 | 64 | 19 | 88° | 35 | 98 | — | charge, armor, multihit |
| Smash abajo | **Rompeolas** — Clava el ancla y estallan olas a ambos lados. | 17 | 5 | 40 | 62 | 18 | 25° | 45 | 95 | — | charge, armor |
| Aéreo neutro | **Remolino** — Gira con la cadena extendida. | 8 | 12 | 26 | 46 | 10 | auto | 30 | 92 | 12 |  |
| Aéreo delante | **Ancla Pendular** — Arco frontal con el ancla. | 14 | 5 | 30 | 49 | 15 | 45° | 30 | 96 | 16 |  |
| Aéreo atrás | **Coletazo** — Golpe de cola de tiburón. | 10 | 3 | 24 | 37 | 14 | auto | 25 | 100 | 12 |  |
| Aéreo arriba | **Martillazo** — Cabezazo de martillo hacia arriba. | 9 | 5 | 24 | 38 | 12 | 85° | 30 | 98 | 11 |  |
| Aéreo abajo | **Fondeo** — El ancla cae en picado bajo él. | 17 | 8 | 36 | 61 | 16 | 270° | 20 | 85 | 22 | spike |
| Especial neutro | **Cañonazo** — Saca un cañón de la capa y dispara una bala lenta. | 20 | 60 | 28 | 108 | 13 | 40° | 50 | 75 | — | projectile |
| Especial lateral | **Garfio de Abordaje** — Lanza el ancla como garfio: agarra al rival o al borde. | 14 | 14 | 30 | 58 | 6 | 45° | 0 | 0 | — | command-grab, tether |
| Especial arriba | **Tromba Marina** — Una columna de agua lo eleva girando. | 10 | 22 | 30 | 62 | 9 | 80° | 55 | 60 | — | recovery, multihit |
| Especial abajo | **Marea Alta** — Golpea el suelo: una ola avanza empujando. | 18 | 30 | 26 | 74 | 8 | 30° | 70 | 40 | — | projectile |
| SÚPER | **El Holandés Coralino** — Su galeón fantasma emerge del fondo, dispara una andanada de 12 cañones y embiste al rival. | 10 | 60 | 70 | 140 | 42 | 45° | 100 | 85 | — | super, cinematic |
| Agarre | **Mandíbula** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Mordisco** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Por la Borda** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Tabla del Pirata** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Géiser** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Al Fondo** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Capitán de la Marea (Común) · Tiburón Blanco (Común) · Almirante (Raro) · Leviatán (Épico) · Tesoro Maldito (Legendario) · Rey de las Tormentas (Mítico)

**Entrada:** Una ola rompe contra el escenario y lo deja allí, plantado, con el ancla al hombro.  
**Victoria:** «¡Al fondo con él!» / «¡Ron para todos menos para ti!» / «El mar siempre cobra.»  
**Derrota:** Se quita el sombrero y lo lleva al pecho.

**Voz/SFX:** Cadenas, crujir de madera, olas y campana de barco. · **Animación:** Bamboleo de marinero: el peso cae de un lado a otro. El ancla se arrastra y gira con inercia enorme; los faldones del abrigo y la cadena llevan muelles.

---

### 09 · MORILLA — *La Bruja de las Esporas*

**Arquetipo:** Estados alterados · **Peso:** ligero (82) · **Elemento:** esporas · **Paleta:** #5a2a6a #e8dcc8 #9ad65a #2a1f2a #c8603a #6af0c8

> Una hechicera que se adentró en el bosque podrido para estudiar la muerte y volvió con el micelio creciéndole bajo la piel. Sus esporas sanan, envenenan o enloquecen, según su humor.

**Personalidad:** Curiosa, macabra y burlona. Ve a sus rivales como especímenes.  
**Silueta:** Hechicera delgada con sombrero de seta enorme de ala caída, capa harapienta de hongos y líquenes, piel pálida con manchas, y un bastón retorcido coronado por un hongo luminoso.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■□□□□□ | ■■■■■□□□□□ | ■■■■□□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ |

Andar 0.9 · Correr 1.5 · Dash 1.55 · Aire 0.98 (acel. 0.06) · Gravedad 0.095 · Caída 1.5/2.4 · Saltos 2 · Salto 3.3/1.4 · Jumpsquat 4f · Tracción 0.1 · Flota

**Pasiva — Mezcla Inestable:** Su especial neutral saca una poción aleatoria de 5 (veneno, rana, sueño, curación, explosión). El HUD enseña la siguiente poción para poder planificar.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Escoba** — Golpe con la escoba de ramas. | 4 | 2 | 12 | 18 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Esporas** — Soplido de esporas, multigolpe. | 4 | 10 | 14 | 28 | 0.8 | 80° | 10 | 10 | — | multihit |
| Jab 3 | **Puf** — Nube de esporas que empuja. | 6 | 3 | 20 | 29 | 4 | 45° | 50 | 70 | — |  |
| Tilt lateral | **Hongo Látigo** — Un hongo brota del suelo hacia delante. | 8 | 4 | 20 | 32 | 9 | 40° | 35 | 85 | — |  |
| Tilt arriba | **Sombrerazo** — Golpe con el ala del sombrero. | 6 | 5 | 16 | 27 | 7 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Raíz Traviesa** — Una raíz hace tropezar. | 6 | 3 | 16 | 25 | 5 | 70° | 40 | 40 | — | trip |
| Ataque en carrera | **Escobazo Volador** — Se lanza montada en la escoba. | 8 | 10 | 22 | 40 | 8 | 55° | 50 | 70 | — |  |
| Smash lateral | **Caldero Hirviente** — Vuelca el caldero hacia delante. | 15 | 5 | 32 | 52 | 15 | 40° | 35 | 96 | — | charge |
| Smash arriba | **Círculo de Hadas** — Brota un anillo de setas hacia arriba. | 12 | 8 | 30 | 50 | 14 | 90° | 30 | 98 | — | charge |
| Smash abajo | **Explosión de Esporas** — Esporas a ambos lados, adormecen un instante. | 12 | 6 | 30 | 48 | 12 | 30° | 40 | 88 | — | charge, status |
| Aéreo neutro | **Remolino de Esporas** — Gira soltando esporas. | 6 | 12 | 18 | 36 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Escoba Adelante** — Barrido aéreo con la escoba. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 88 | 9 |  |
| Aéreo atrás | **Coz de Musgo** — Patada trasera con la túnica. | 8 | 3 | 20 | 31 | 11 | auto | 25 | 96 | 9 |  |
| Aéreo arriba | **Sombrero Hélice** — Gira el sombrero por encima. | 6 | 8 | 18 | 32 | 8 | 85° | 30 | 90 | 7 | multihit |
| Aéreo abajo | **Caldero Caído** — Deja caer el caldero bajo ella. | 13 | 6 | 26 | 45 | 11 | 270° | 20 | 78 | 14 | spike |
| Especial neutro | **Poción Misteriosa** — Lanza la poción preparada (5 efectos aleatorios). | 14 | 40 | 22 | 76 | 6 | 60° | 40 | 50 | — | projectile, status, random |
| Especial lateral | **Nube Venenosa** — Sopla una nube que daña con el tiempo. | 16 | 180 | 22 | 218 | 1 | 0° | 0 | 0 | — | trap, status |
| Especial arriba | **Seta Trampolín** — Hace brotar una seta gigante bajo sus pies y rebota. | 8 | 10 | 24 | 42 | 6 | 85° | 50 | 50 | — | recovery |
| Especial abajo | **Destilar** — Agita el caldero para elegir la poción siguiente (tarda 40 frames). | 10 | 30 | 10 | 50 | 0 | 0° | 0 | 0 | — | utility |
| SÚPER | **Gran Aquelarre** — Un bosque de setas gigantes crece en el escenario; todas estallan a la vez en esporas de colores. | 10 | 60 | 60 | 130 | 36 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Enredadera** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Pellizco de Musgo** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Escobazo** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Al Caldero** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Seta Saltarina** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Compost** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Bruja de las Esporas (Común) · Rebozuelo (Común) · Alquimista (Raro) · Plaga Carmesí (Épico) · Reina del Micelio (Legendario) · Madre Fúngica (Mítico)

**Entrada:** Brota un círculo de setas; ella sale del suelo entre esporas, riéndose.  
**Victoria:** «Qué espécimen tan interesante.» / «Crecerás… de otra forma.» / «Todo se pudre. Tú, primero.»  
**Derrota:** Se deshace en esporas que vuelven a formar setas.

**Voz/SFX:** Burbujeo de caldero, «plop» de setas y cristal tintineante. · **Animación:** Movimientos sinuosos y encorvados, de bruja: dedos que se abren, cabeza ladeada, risa con los hombros. La capa de hongos se mece y suelta esporas.

---

### 10 · PRISMA — *El Ilusionista de Mil Caras*

**Arquetipo:** Ilusiones · **Peso:** medio (90) · **Elemento:** ilusión · **Paleta:** #1c1a2b #2fbfa0 #8a3cff #c8203f #ffcf4a #f2f0f8

> Un ladrón camaleónico que robó un circo entero… y luego lo dirigió durante diez años sin que nadie se diera cuenta. Su piel cambia de color con su humor y su bastón-estoque nunca está donde parece.

**Personalidad:** Elegante, teatral y tramposo. Hace reverencias incluso cuando hace trampas.  
**Silueta:** Camaleón esbelto con levita negra de cola larga, chaleco carmesí, sombrero de copa, ojos de torreta independientes, cola enroscada y un bastón-estoque de cristal.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■□□□□□ | ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■■□ |

Andar 0.95 · Correr 1.7 · Dash 1.75 · Aire 1 (acel. 0.065) · Gravedad 0.115 · Caída 1.75/2.7 · Saltos 2 · Salto 3.4/1.45 · Jumpsquat 4f · Tracción 0.1

**Pasiva — Mutis:** Tras cualquier esquiva (en el sitio, roll o aérea) se vuelve invisible 45 frames: sigue pudiendo atacar y su primer golpe desde la invisibilidad hace +20 %.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Abracadabra** — Golpe con la varita. | 3 | 2 | 12 | 17 | 2.2 | 75° | 20 | 25 | — |  |
| Jab 2 | **Pase Mágico** — Revés con la chistera. | 4 | 2 | 13 | 19 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 3 | **¡Tachán!** — Lengüetazo-látigo que lanza. | 6 | 4 | 20 | 30 | 5 | 45° | 50 | 72 | — |  |
| Tilt lateral | **Lengua Prensil** — Lengüetazo de largo alcance. | 9 | 4 | 22 | 35 | 8 | 40° | 35 | 80 | — |  |
| Tilt arriba | **Paloma** — Una paloma de luz sale de la chistera hacia arriba. | 7 | 6 | 18 | 31 | 7 | 90° | 35 | 88 | — |  |
| Tilt abajo | **Cola Espiral** — Barrido con la cola enroscada. | 6 | 3 | 16 | 25 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Capa Ilusoria** — Pasa a través del rival dejando chispas. | 8 | 8 | 22 | 38 | 8 | 50° | 55 | 70 | — |  |
| Smash lateral | **Cortina Arcoíris** — Abre una cortina de luz de 7 colores. | 15 | 4 | 32 | 51 | 16 | auto | 40 | 96 | — | charge |
| Smash arriba | **Fuegos Artificiales** — Lanza un cohete de luz que estalla arriba. | 13 | 8 | 30 | 51 | 15 | 90° | 30 | 98 | — | charge |
| Smash abajo | **Dos Prismas** — Aparecen dos clones a los lados y golpean. | 12 | 4 | 30 | 46 | 13 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Girándula** — Gira con la varita encendida. | 5 | 10 | 18 | 33 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Lengüetazo Aéreo** — Lengua al frente con punto dulce en la punta. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 9 |  |
| Aéreo atrás | **Coletazo Prismático** — Cola hacia atrás. | 8 | 3 | 20 | 31 | 11 | auto | 25 | 96 | 9 |  |
| Aéreo arriba | **Chisteraso** — Golpe con la chistera hacia arriba. | 6 | 4 | 18 | 28 | 8 | 85° | 30 | 92 | 7 |  |
| Aéreo abajo | **Conejo Pesado** — Saca un yunque-conejo de la chistera y lo suelta. | 14 | 6 | 26 | 46 | 12 | 270° | 20 | 80 | 14 | spike |
| Especial neutro | **Carta Mágica** — Lanza 3 cartas de luz en abanico. | 12 | 40 | 22 | 74 | 3 | 40° | 25 | 35 | — | projectile |
| Especial lateral | **Doble Ilusión** — Crea un clon que camina hacia delante; si lo golpean, explota. | 18 | 120 | 24 | 162 | 8 | 50° | 45 | 60 | — | clone, trap |
| Especial arriba | **Desaparición** — Se esfuma en confeti y reaparece en la dirección elegida. | 10 | 4 | 22 | 36 | 0 | 0° | 0 | 0 | — | recovery, teleport |
| Especial abajo | **Espejo** — Panel de cristal que refleja proyectiles y devuelve +50 %. | 5 | 18 | 22 | 45 | 0 | 0° | 0 | 0 | — | reflect |
| SÚPER | **El Gran Truco** — Mete al rival en una caja, la atraviesa con espadas de luz y la caja estalla en un arcoíris. | 6 | 6 | 60 | 72 | 37 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Lengua Pegajosa** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Chispa** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Elige una Carta** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Desaparecido** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Levitación** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Serrar en Dos** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Mil Caras (Común) · Carmín (Común) · Gran Maestro (Raro) · Espejismo (Épico) · Joya Viviente (Legendario) · Arlequín Cósmico (Mítico)

**Entrada:** Una nube de humo morado; cuando se disipa, hace una reverencia con el sombrero en la mano.  
**Victoria:** «¡Y para mi siguiente truco… desaparezco!» / «El ojo siempre mira donde no debe.» / «Aplausos, por favor.»  
**Derrota:** Saluda con el sombrero y se esfuma en humo.

**Voz/SFX:** Redobles, «tachán» de metales, cristales y confeti. · **Animación:** Florituras de esgrima y de escenario: giros de bastón, reverencias, pasos de baile. Los ojos se mueven por separado; la cola se enrosca y desenrosca con muelle.

---

### 11 · BALUARTE — *La Fortaleza Rodante*

**Arquetipo:** Embestidas · **Peso:** pesado (112) · **Elemento:** impacto · **Paleta:** #8a6a4a #4a3a2a #d9c08a #2a2a30 #c23a2e #b8b8c0

> Un guerrero pangolín de una legión de asedio, criado para derribar murallas. Su cuerpo está cubierto de escamas como placas de armadura; cuando se enrosca, se convierte en un ariete imparable que ninguna puerta ha resistido.

**Personalidad:** Terco, honorable y directo. Cree que cualquier problema se arregla atravesándolo.  
**Silueta:** Corpachón encorvado cubierto de escamas de pangolín como armadura de placas solapadas, garras enormes, hocico alargado, cola gruesa blindada y hombreras con púas.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■□□□□□□ | ■■■■■□□□□□ | ■■■■□□□□□□ |

Andar 0.85 · Correr 1.75 · Dash 1.85 · Aire 0.9 (acel. 0.05) · Gravedad 0.12 · Caída 1.9/2.9 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.09

**Pasiva — Coraza de Escamas:** Mientras rueda (especial lateral, ataque en carrera o rodar) bloquea todos los proyectiles frontales. Encadenar 3 golpes rodando da «Asedio»: +10 % al siguiente ataque.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Zarpazo** — Golpe con la garra. | 4 | 2 | 13 | 19 | 3 | 75° | 20 | 28 | — |  |
| Jab 2 | **Contra-Zarpazo** — Golpe con la otra garra. | 4 | 2 | 14 | 20 | 3 | 75° | 20 | 28 | — |  |
| Jab 3 | **Hocicazo** — Cabezazo blindado. | 7 | 4 | 22 | 33 | 6 | 40° | 55 | 80 | — |  |
| Tilt lateral | **Garra de Asedio** — Zarpazo largo. | 9 | 4 | 20 | 33 | 10 | 35° | 40 | 85 | — |  |
| Tilt arriba | **Escamas Erizadas** — Eriza las escamas por encima. | 7 | 5 | 18 | 30 | 9 | 92° | 40 | 92 | — |  |
| Tilt abajo | **Barrido de Cola** — Coletazo bajo. | 6 | 3 | 16 | 25 | 7 | 70° | 45 | 55 | — |  |
| Ataque en carrera | **Ariete** — Embestida enroscado. | 6 | 16 | 24 | 46 | 10 | 45° | 60 | 75 | — | armor-projectile |
| Smash lateral | **Rompemurallas** — Doble zarpazo cargado. | 16 | 5 | 34 | 55 | 19 | 40° | 40 | 98 | — | charge |
| Smash arriba | **Catapulta** — Se enrosca y sale disparado hacia arriba. | 13 | 6 | 32 | 51 | 16 | 88° | 35 | 98 | — | charge |
| Smash abajo | **Terremoto** — Golpe de cola y garras a ambos lados. | 12 | 10 | 32 | 54 | 15 | 30° | 40 | 92 | — | charge, multihit |
| Aéreo neutro | **Bola de Escamas** — Se enrosca en el aire. | 6 | 14 | 20 | 40 | 9 | auto | 25 | 88 | 8 |  |
| Aéreo delante | **Garra Aérea** — Zarpazo frontal. | 8 | 6 | 20 | 34 | 10 | 45° | 30 | 88 | 10 |  |
| Aéreo atrás | **Cola de Maza** — Coletazo trasero. | 9 | 3 | 22 | 34 | 13 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Voltereta** — Rueda hacia arriba. | 7 | 6 | 20 | 33 | 10 | 85° | 30 | 95 | 9 |  |
| Aéreo abajo | **Bola de Demolición** — Cae enroscado. | 12 | 20 | 28 | 60 | 13 | 270° | 25 | 80 | 18 | spike |
| Especial neutro | **Escama Arrojadiza** — Lanza una escama afilada que gira. | 16 | 60 | 24 | 100 | 9 | 50° | 45 | 65 | — | projectile |
| Especial lateral | **Rodada de Asedio** — Rueda cargada que atraviesa proyectiles. | 10 | 40 | 26 | 76 | 13 | 40° | 55 | 80 | — | charge, armor-projectile |
| Especial arriba | **Rebote Blindado** — Rebota hacia arriba enroscado. | 6 | 24 | 28 | 58 | 8 | 80° | 45 | 55 | — | recovery, multihit |
| Especial abajo | **Púas** — Planta púas de escama en el suelo. | 18 | 240 | 20 | 278 | 7 | 60° | 40 | 50 | — | trap |
| SÚPER | **Asedio Final** — Se enrosca y rueda por el escenario arrasándolo todo, rebotando contra paredes invisibles cada vez más rápido. | 8 | 30 | 60 | 98 | 38 | 45° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo de Garras** — Agarre con las garras. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Cabezazo** — Golpe con el hocico. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Lanzamiento** — Lanza hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Volteo** — Volteo por encima. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Catapulta** — Lo lanza hacia arriba. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Aplastar** — Lo aplasta rodando encima. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Fortaleza Rodante (Común) · Pizarra (Común) · Legionario (Raro) · Magma (Épico) · Coraza Real (Legendario) · Bastión Titánico (Mítico)

**Entrada:** Rueda a toda velocidad, frena levantando polvo y se despliega golpeando el suelo con las garras.  
**Victoria:** «Ninguna muralla aguanta.» / «Siguiente puerta.» / «Duro por fuera. Más duro por dentro.»  
**Derrota:** Se enrosca, gruñe y se vuelve a desplegar con dignidad.

**Voz/SFX:** Escamas que chocan, gruñidos y rodadas sobre piedra. · **Animación:** Pesado y compacto; al cargar se enrosca en una bola de escamas que rueda con chispas. Las garras se arrastran; la cola blindada contrapesa cada golpe.

---

### 12 · TRUENA — *La Dragona de la Tormenta*

**Arquetipo:** Aérea · **Peso:** medio (88) · **Elemento:** rayo · **Paleta:** #4a5a7a #eef2fa #ffe94a #7cf3ff #2a3048 #8fa0c8

> Hija de un dragón de tormenta y de una guerrera de las montañas. Truena nació durante un huracán y aprendió a volar antes que a andar. Sus cuernos atraen el rayo y su melena es una nube viva.

**Personalidad:** Impetuosa, orgullosa y salvaje. Le encanta el riesgo; odia el suelo.  
**Silueta:** Guerrera dragona de escamas pizarra con melena de nubes blancas, cuernos de rayo, alas membranosas, cola larga terminada en punta y garras que chisporrotean.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■■□□□□ | ■■■■□□□□□□ | ■■■■■■■□□□ | ■■■■■■■■■■ | ■■■■■■□□□□ |

Andar 0.9 · Correr 1.6 · Dash 1.65 · Aire 1.2 (acel. 0.085) · Gravedad 0.08 · Caída 1.4/2.4 · Saltos 5 · Salto 3/1.3 · Jumpsquat 4f · Tracción 0.09 · Flota

**Pasiva — Señora de los Cielos:** 4 saltos aéreos y puede flotar 2 s manteniendo salto. Sus aéreos tienen 25 % menos de lag de aterrizaje.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Chispa** — Zarpazo eléctrico. | 3 | 2 | 12 | 17 | 2.2 | 75° | 20 | 25 | — |  |
| Jab 2 | **Doble Chispa** — Otro zarpazo. | 3 | 2 | 12 | 17 | 2.2 | 75° | 20 | 25 | — |  |
| Jab 3 | **Trueno** — Coletazo con chispazo. | 5 | 3 | 20 | 28 | 5 | 45° | 50 | 72 | — |  |
| Tilt lateral | **Bigotes Látigo** — Latigazo con los bigotes eléctricos. | 7 | 4 | 18 | 29 | 8 | 40° | 35 | 85 | — |  |
| Tilt arriba | **Arco Voltaico** — Arco de electricidad entre los cuernos. | 6 | 6 | 16 | 28 | 8 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Niebla Baja** — Barrido de cola de nube. | 6 | 4 | 16 | 26 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Ráfaga** — Serpentea hacia delante. | 8 | 10 | 22 | 40 | 8 | 55° | 50 | 70 | — |  |
| Smash lateral | **Rayo Horizontal** — Ruge un rayo frontal. | 15 | 4 | 32 | 51 | 16 | auto | 40 | 96 | — | charge |
| Smash arriba | **Pararrayos** — Cae un rayo sobre sus cuernos. | 13 | 6 | 30 | 49 | 16 | 90° | 30 | 100 | — | charge |
| Smash abajo | **Tormenta Eléctrica** — Descarga eléctrica alrededor. | 11 | 8 | 30 | 49 | 13 | 30° | 40 | 90 | — | charge, multihit |
| Aéreo neutro | **Remolino de Nubes** — Se enrosca y gira. | 4 | 14 | 16 | 34 | 8 | auto | 25 | 85 | 5 |  |
| Aéreo delante | **Zarpa de Rayo** — Zarpazo descendente frontal. | 7 | 4 | 18 | 29 | 10 | 45° | 30 | 90 | 6 |  |
| Aéreo atrás | **Coletazo de Trueno** — La cola-relámpago hacia atrás. | 8 | 3 | 20 | 31 | 12 | auto | 25 | 98 | 7 |  |
| Aéreo arriba | **Cuernos al Cielo** — Embestida de cuernos arriba. | 6 | 5 | 16 | 27 | 9 | 85° | 30 | 95 | 5 |  |
| Aéreo abajo | **Granizo** — Lluvia de granizo bajo ella; el último meteórico. | 9 | 16 | 22 | 47 | 10 | 270° | 20 | 70 | 8 | spike, multihit |
| Especial neutro | **Bola de Plasma** — Esfera eléctrica que persigue suavemente. | 14 | 80 | 22 | 116 | 7 | 50° | 40 | 50 | — | projectile |
| Especial lateral | **Relámpago** — Se convierte en rayo y cruza en línea recta. | 10 | 8 | 26 | 44 | 10 | 40° | 50 | 75 | — | dash |
| Especial arriba | **Ascenso de Tormenta** — Sube en espiral rodeada de nubes eléctricas. | 6 | 26 | 24 | 56 | 8 | 80° | 45 | 55 | — | recovery, multihit |
| Especial abajo | **Nube de Lluvia** — Deja una nube que llueve y electrifica el suelo. | 16 | 240 | 22 | 278 | 2 | 70° | 20 | 20 | — | trap |
| SÚPER | **Ojo del Huracán** — Truena se eleva, el cielo se vuelve negro y un huracán con mil rayos atraviesa el escenario. | 8 | 70 | 60 | 138 | 38 | 80° | 90 | 85 | — | super, cinematic |
| Agarre | **Enroscar** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Calambre** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Corriente** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Remolino** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Tromba** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Rayo a Tierra** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Dragona de la Tormenta (Común) · Tormenta Roja (Común) · Jinete del Huracán (Raro) · Ventisca (Épico) · Emperatriz del Trueno (Legendario) · Tifón Primordial (Mítico)

**Entrada:** Un rayo cae en el centro del escenario; ella aterriza en el cráter con las alas abiertas.  
**Victoria:** «¡El cielo es mío!» / «¿Oyes el trueno? Soy yo.» / «Demasiado lenta. Demasiado baja.»  
**Derrota:** Plega las alas y gruñe al cielo.

**Voz/SFX:** Truenos lejanos, chispazos y viento. · **Animación:** Siempre a punto de despegar: talones levantados, alas medio abiertas. Las alas y la cola mandan el ritmo; la melena se agita como nube con chispas.

---

### 13 · NÉBULO — *El Astrólogo de la Torre*

**Arquetipo:** Gravedad · **Peso:** medio (94) · **Elemento:** gravedad · **Paleta:** #1f2550 #c8b89a #ffd36a #6a4a3a #9ab8ff #ffffff

> Un búho erudito que leyó en las estrellas el fin del mundo y decidió reescribirlo. Desde su torre del observatorio manipula la gravedad con su tomo de mapas estelares. Nadie le ha visto parpadear jamás.

**Personalidad:** Sabio, distante y condescendiente. Calcula cada combate como una órbita.  
**Silueta:** Búho alto y erguido con túnica de astrónomo azul noche bordada de constelaciones, gorguera de plumas, monóculo de latón, astrolabio flotando a la espalda y un tomo abierto.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■□□□□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■■■■■□□ | ■■■■■■■□□□ |

Andar 0.85 · Correr 1.45 · Dash 1.5 · Aire 1 (acel. 0.06) · Gravedad 0.09 · Caída 1.5/2.5 · Saltos 3 · Salto 3.2/1.4 · Jumpsquat 4f · Tracción 0.1 · Planea

**Pasiva — Órbita:** Sus proyectiles no desaparecen: entran en órbita a su alrededor (máx. 3) y protegen. Puede lanzarlos de nuevo con el especial lateral.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Ala Erudita** — Golpe de ala. | 4 | 2 | 13 | 19 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Telescopazo** — Golpe con el telescopio. | 5 | 2 | 15 | 22 | 3 | 75° | 20 | 28 | — |  |
| Jab 3 | **Eureka** — Destello de estrella que empuja. | 7 | 3 | 20 | 30 | 5 | 45° | 50 | 72 | — |  |
| Tilt lateral | **Catalejo Extensible** — Extiende el telescopio como una lanza. | 9 | 4 | 20 | 33 | 9 | 38° | 35 | 85 | — |  |
| Tilt arriba | **Penachos** — Cabezazo de orejas hacia arriba. | 6 | 5 | 16 | 27 | 8 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Pluma Baja** — Barrido de capa. | 6 | 4 | 16 | 26 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Planeo Nocturno** — Se lanza con las alas abiertas. | 9 | 10 | 22 | 41 | 8 | 55° | 50 | 70 | — |  |
| Smash lateral | **Supernova** — Abre la capa y una estrella explota delante. | 16 | 4 | 34 | 54 | 16 | auto | 40 | 96 | — | charge |
| Smash arriba | **Constelación** — Dibuja una constelación por encima que golpea. | 13 | 10 | 30 | 53 | 14 | 90° | 30 | 98 | — | charge, multihit |
| Smash abajo | **Pozo Gravitatorio** — Atrae a los cercanos y estalla. | 14 | 10 | 32 | 56 | 14 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Galaxia Espiral** — Gira con la capa extendida. | 6 | 12 | 18 | 36 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Garra Lunar** — Garras por delante en arco. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 9 |  |
| Aéreo atrás | **Contraluz** — Golpe de ala hacia atrás. | 9 | 3 | 22 | 34 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Cénit** — Penachos al cielo. | 6 | 5 | 18 | 29 | 9 | 85° | 30 | 94 | 8 |  |
| Aéreo abajo | **Meteorito** — Cae como un meteorito con estela. | 14 | 6 | 28 | 48 | 12 | 270° | 20 | 80 | 16 | spike |
| Especial neutro | **Estrella Enana** — Lanza una estrella lenta que luego orbita. | 16 | 90 | 22 | 128 | 6 | 50° | 35 | 50 | — | projectile |
| Especial lateral | **Lanzamiento Orbital** — Dispara las estrellas en órbita en línea recta. | 10 | 30 | 20 | 60 | 5 | 40° | 40 | 55 | — | projectile |
| Especial arriba | **Ingravidez** — Anula su gravedad: sube flotando en la dirección deseada. | 8 | 30 | 22 | 60 | 0 | 0° | 0 | 0 | — | recovery |
| Especial abajo | **Campo Gravitatorio** — Crea una zona donde todo cae más lento (incluidos proyectiles). | 18 | 240 | 22 | 280 | 0 | 0° | 0 | 0 | — | trap, zone |
| SÚPER | **Big Bang** — Todo se vuelve negro; Nébulo enfoca el telescopio y una galaxia entera colapsa sobre el rival. | 10 | 60 | 60 | 130 | 38 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo Estelar** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Picotazo Sabio** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Paralaje** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Eclipse** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Ascensión Recta** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Agujero Negro** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Astrólogo (Común) · Búho Nival (Común) · Gran Archivero (Raro) · Agujero Negro (Épico) · Oráculo de Oro (Legendario) · Señor del Cosmos (Mítico)

**Entrada:** Las estrellas se alinean; desciende flotando con el tomo abierto y las páginas pasando solas.  
**Victoria:** «Tal como predijeron los astros.» / «La gravedad nunca falla.» / «Un error de cálculo… tuyo.»  
**Derrota:** Cierra el tomo con un suspiro.

**Voz/SFX:** Campanas de cristal, mecanismos de relojería y zumbidos cósmicos. · **Animación:** Postura erguida y lenta; giros de cabeza de búho (hasta 180°). Los hechizos se trazan con dedos sobre el tomo; el astrolabio gira siempre y la túnica pesa.

---

### 14 · ABISAL — *La Sirena del Abismo*

**Arquetipo:** Escurridizo · **Peso:** pluma (70) · **Elemento:** abismo · **Paleta:** #bfe8ff #3a2a6a #ff8fd8 #5ad6ff #101830 #ffffff

> En las fosas donde no llega la luz canta una sirena que ahoga barcos con su voz. Abisal es mitad mujer, mitad medusa: un velo de tentáculos urticantes y un cuerpo translúcido que brilla como un farol en la oscuridad.

**Personalidad:** Melancólica, hipnótica y escurridiza. Nunca ataca de frente si puede envolver.  
**Silueta:** Figura etérea que flota: campana de medusa translúcida como capucha-velo, cuerpo esbelto de piel azul pálido con órganos luminosos, y una cascada de tentáculos en lugar de piernas.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■□□□□□□ | ■■■■■■□□□□ | ■■□□□□□□□□ | ■■■■■■■■□□ | ■■■■■■■■■□ | ■■■■■■■□□□ |

Andar 0.95 · Correr 1.6 · Dash 1.65 · Aire 1.08 (acel. 0.08) · Gravedad 0.075 · Caída 1.25/2.3 · Saltos 3 · Salto 3.1/1.3 · Jumpsquat 4f · Tracción 0.06 · Flota

**Pasiva — Cuerpo Etéreo:** Atraviesa plataformas finas en cualquier dirección y puede pasar a través de los rivales. Los primeros 3 frames de cada esquiva la vuelven totalmente intangible.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Roce Urticante** — Toque de tentáculo que pica. | 3 | 3 | 11 | 17 | 2 | 75° | 15 | 20 | — |  |
| Jab 2 | **Doble Roce** — Otro tentáculo. | 3 | 3 | 11 | 17 | 2 | 75° | 15 | 20 | — |  |
| Jab 3 | **Picadura** — Latigazo que paraliza un instante. | 5 | 3 | 20 | 28 | 4 | 45° | 45 | 70 | — | stun |
| Tilt lateral | **Látigo de Medusa** — Tentáculo largo al frente. | 7 | 5 | 18 | 30 | 8 | 38° | 30 | 80 | — |  |
| Tilt arriba | **Pulso de Campana** — La campana se contrae y empuja hacia arriba. | 6 | 5 | 16 | 27 | 7 | 90° | 35 | 88 | — |  |
| Tilt abajo | **Corriente Baja** — Barrido de tentáculos a ras de suelo. | 5 | 6 | 14 | 25 | 5 | 70° | 40 | 50 | — |  |
| Ataque en carrera | **Deriva** — Se desliza atravesando al rival y le pica. | 8 | 12 | 20 | 40 | 7 | 60° | 45 | 65 | — |  |
| Smash lateral | **Faro Abisal** — El farol estalla en un destello cegador. | 14 | 4 | 32 | 50 | 14 | auto | 40 | 95 | — | charge |
| Smash arriba | **Columna de Burbujas** — Columna de burbujas eléctricas. | 12 | 10 | 30 | 52 | 13 | 90° | 30 | 98 | — | charge, multihit |
| Smash abajo | **Medusa Abierta** — Despliega todos los tentáculos en círculo. | 10 | 8 | 30 | 48 | 12 | 30° | 40 | 88 | — | charge |
| Aéreo neutro | **Pulso** — La campana late y repele a todos. | 4 | 6 | 16 | 26 | 7 | auto | 30 | 80 | 6 |  |
| Aéreo delante | **Cortina de Tentáculos** — Ola de tentáculos frontal. | 7 | 8 | 18 | 33 | 9 | 45° | 30 | 85 | 7 | multihit |
| Aéreo atrás | **Estela Fantasma** — Tentáculos hacia atrás. | 7 | 4 | 18 | 29 | 10 | auto | 25 | 95 | 7 |  |
| Aéreo arriba | **Corona** — Volantes de la campana hacia arriba. | 5 | 6 | 16 | 27 | 7 | 85° | 30 | 90 | 6 |  |
| Aéreo abajo | **Ancla Fantasma** — Tentáculos en lanza hacia abajo. | 11 | 6 | 22 | 39 | 9 | 270° | 20 | 70 | 10 | spike |
| Especial neutro | **Farol Guía** — Suelta un farol flotante que puede detonar. | 14 | 180 | 22 | 216 | 8 | 60° | 40 | 55 | — | projectile, trap |
| Especial lateral | **Corriente Fantasma** — Se convierte en estela y atraviesa al rival, girándolo. | 10 | 14 | 24 | 48 | 6 | 45° | 40 | 50 | — | dash, intangible |
| Especial arriba | **Propulsión** — Tres pulsos de campana dirigibles. | 5 | 30 | 24 | 59 | 3 | 80° | 30 | 30 | — | recovery |
| Especial abajo | **Nube de Tinta Luminosa** — Libera una nube que la oculta y confunde a la IA. | 12 | 120 | 20 | 152 | 0 | 0° | 0 | 0 | — | utility |
| SÚPER | **Abismo Sin Fondo** — El escenario se inunda de oscuridad; miles de medusas luminosas atrapan al rival y lo arrastran a las profundidades. | 8 | 60 | 60 | 128 | 36 | 270° | 80 | 70 | — | super, cinematic |
| Agarre | **Abrazo Urticante** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Pica-pica** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Corriente** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Resaca** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Burbuja** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Fosa** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Sirena del Abismo (Común) · Ámbar (Común) · Dama Ahogada (Raro) · Medusa Fantasma (Épico) · Perla Negra (Legendario) · Madre de las Mareas (Mítico)

**Entrada:** Una burbuja sube desde abajo, estalla y ella se despliega pulsando luz.  
**Victoria:** «Sssh… duerme bajo el agua.» / «El abismo te recuerda.» / «Mi canción termina. Tú también.»  
**Derrota:** Se apaga lentamente y se hunde.

**Voz/SFX:** Burbujas, ecos submarinos y campanillas de vidrio. · **Animación:** Siempre flotando con una pulsación de medusa (la campana se contrae y empuja). Los tentáculos ondulan con desfase; los ataques son latigazos y envolventes.

---

### 15 · SCARABEO — *El Guardián del Sol Naciente*

**Arquetipo:** Defensivo · **Peso:** pesado (115) · **Elemento:** sol · **Paleta:** #1f6b4a #d9a520 #1f8f8a #2346a8 #ffa31a #f3e7c8

> Un guerrero escarabajo de cuatro brazos que empuja el sol cada mañana desde hace tres mil años. Custodia el Templo del Sol con lanza y escudo, y su caparazón refleja la luz con la que nació el mundo.

**Personalidad:** Estoico, ceremonioso y paciente. Nunca ataca primero; siempre golpea el último.  
**Silueta:** Guerrero alto con caparazón iridiscente verde y oro, cuerno de escarabajo rinoceronte, cuatro brazos (lanza, escudo solar y dos libres), faldellín de lino y un disco solar flotando tras la cabeza.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■□□□□□□□ | ■■■■■■■■■■ | ■■■■■■■■□□ | ■■■■□□□□□□ | ■■■■■□□□□□ |

Andar 0.8 · Correr 1.4 · Dash 1.5 · Aire 0.88 (acel. 0.045) · Gravedad 0.12 · Caída 1.85/2.8 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.12

**Pasiva — Égida Solar:** Su escudo es un 35 % más grande y se regenera el doble de rápido. La ventana de parry es de 8 frames (los demás: 5) y cada parry carga 10 % de súper.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Estocada** — Pinchazo corto de lanza. | 5 | 2 | 14 | 21 | 3 | 75° | 25 | 28 | — |  |
| Jab 2 | **Golpe de Escudo** — Empujón con el escudo. | 5 | 2 | 15 | 22 | 3 | 75° | 25 | 28 | — |  |
| Jab 3 | **Cuatro Brazos** — Ráfaga de los cuatro brazos. | 7 | 4 | 22 | 33 | 6 | 40° | 55 | 78 | — |  |
| Tilt lateral | **Lanza Larga** — Estocada con alcance enorme. | 10 | 3 | 22 | 35 | 11 | 38° | 40 | 88 | — |  |
| Tilt arriba | **Cuerno Solar** — Cornada hacia arriba. | 8 | 5 | 20 | 33 | 10 | 92° | 40 | 95 | — |  |
| Tilt abajo | **Barrido de Lanza** — Barrido bajo. | 8 | 4 | 20 | 32 | 8 | 30° | 45 | 65 | — |  |
| Ataque en carrera | **Carga del Escarabajo** — Embestida con el escudo por delante. | 10 | 8 | 28 | 46 | 11 | 45° | 65 | 75 | — |  |
| Smash lateral | **Juicio Solar** — Estocada con la lanza al rojo blanco. | 18 | 4 | 38 | 60 | 20 | 40° | 40 | 100 | — | charge |
| Smash arriba | **Amanecer** — Alza el disco solar que estalla en rayos. | 15 | 8 | 34 | 57 | 18 | 90° | 35 | 98 | — | charge |
| Smash abajo | **Arena Sagrada** — Clava la lanza: arena sale a ambos lados. | 15 | 5 | 36 | 56 | 16 | 30° | 45 | 92 | — | charge |
| Aéreo neutro | **Rueda Solar** — Gira con los cuatro brazos extendidos. | 8 | 10 | 24 | 42 | 9 | auto | 30 | 88 | 11 |  |
| Aéreo delante | **Escudo Volador** — Golpe frontal con el escudo. | 10 | 4 | 26 | 40 | 13 | 45° | 30 | 92 | 13 |  |
| Aéreo atrás | **Lanza Trasera** — Estocada hacia atrás sin girarse. | 11 | 3 | 26 | 40 | 14 | auto | 25 | 98 | 13 |  |
| Aéreo arriba | **Cénit Dorado** — Lanza hacia arriba. | 9 | 5 | 22 | 36 | 11 | 85° | 30 | 95 | 11 |  |
| Aéreo abajo | **Escarabajo Pelotero** — Cae empujando una bola de arena hacia abajo. | 16 | 6 | 32 | 54 | 14 | 270° | 20 | 82 | 20 | spike |
| Especial neutro | **Rayo de Ra** — El disco solar dispara un rayo recto. | 18 | 20 | 26 | 64 | 10 | 40° | 40 | 60 | — | projectile |
| Especial lateral | **Lanza Arrojadiza** — Lanza la lanza; vuelve a su mano como un bumerán. | 16 | 50 | 26 | 92 | 11 | 40° | 45 | 70 | — | projectile |
| Especial arriba | **Vuelo del Escarabajo** — Abre los élitros y vuela en vertical. | 10 | 24 | 30 | 64 | 7 | 80° | 40 | 50 | — | recovery |
| Especial abajo | **Muro del Templo** — Contraataque con el escudo; devuelve el golpe con un rayo. | 4 | 24 | 28 | 56 | 10 | auto | 60 | 75 | — | counter |
| SÚPER | **Eclipse Total** — El disco solar se eleva, la luna lo cubre, y en la oscuridad el escarabajo atraviesa al rival con una lanza de luz. | 8 | 30 | 70 | 108 | 40 | 45° | 100 | 85 | — | super, cinematic |
| Agarre | **Cuatro Brazos** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Pinza** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Empujón Sagrado** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Ofrenda** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Amanecer** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Sepultura** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Guardián (Común) · Jade (Común) · Faraón (Raro) · Guardián Lunar (Épico) · Tesoro de la Tumba (Legendario) · Avatar del Sol (Mítico)

**Entrada:** El sol sale tras el escenario y su silueta aparece empujándolo.  
**Victoria:** «El sol sale para todos. Hoy, para mí.» / «Paciencia: tres mil años de práctica.» / «El templo sigue en pie.»  
**Derrota:** Saluda con los cuatro brazos, solemne.

**Voz/SFX:** Gongs, arena que corre y zumbido solar. · **Animación:** Movimientos rituales, simétricos y pesados. Los cuatro brazos nunca se mueven igual: los inferiores acompañan con retraso. El disco solar gira siempre.

---

### 16 · AZOGUE — *El Caballero de Mercurio*

**Arquetipo:** Rebotes · **Peso:** medio (100) · **Elemento:** mercurio · **Paleta:** #c8d0dc #3a3f4c #9ad0ff #6a1a2a #e8c070 #1a1c24

> Un alquimista que bebió mercurio para alcanzar la inmortalidad y la consiguió: su cuerpo es ahora metal líquido contenido en una armadura de caballero. Se deforma, se estira y rebota, y siempre vuelve a su forma.

**Personalidad:** Caballeroso, solemne y un poco vanidoso. Cree en el honor del duelo.  
**Silueta:** Caballero de armadura gótica abierta por la que asoma un cuerpo de metal líquido espejado, yelmo con visera estrecha, capa corta y una lanza que se funde y reforma en su mano.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■■■□□□ | ■■■■■■■□□□ | ■■■■■■■□□□ | ■■■■□□□□□□ |

Andar 0.95 · Correr 1.6 · Dash 1.65 · Aire 1 (acel. 0.06) · Gravedad 0.115 · Caída 1.75/2.7 · Saltos 2 · Salto 3.4/1.5 · Jumpsquat 4f · Tracción 0.08

**Pasiva — Cuerpo Líquido:** Rebota en suelos y paredes cuando sale despedido (tech automático suave) y recibe un 12 % menos de knockback. Al rebotar puede actuar 6 frames antes.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Guantelete** — Golpe con el guantelete. | 4 | 2 | 12 | 18 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Contragolpe** — Golpe con el otro puño. | 4 | 2 | 13 | 19 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 3 | **Estocada Corta** — Estocada de lanza que lanza. | 6 | 3 | 20 | 29 | 5 | 40° | 55 | 72 | — |  |
| Tilt lateral | **Estocada Líquida** — El brazo se estira para una estocada larga. | 9 | 3 | 20 | 32 | 10 | 38° | 35 | 88 | — |  |
| Tilt arriba | **Pica Alta** — Estocada vertical. | 6 | 6 | 16 | 28 | 7 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Charco de Mercurio** — Se funde y golpea desde el suelo. | 6 | 3 | 16 | 25 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Justa** — Carga de caballero con la lanza. | 10 | 8 | 24 | 42 | 10 | 40° | 60 | 75 | — |  |
| Smash lateral | **Lanzazo** — Gran estocada con el cuerpo estirado como un muelle. | 16 | 4 | 32 | 52 | 17 | auto | 40 | 98 | — | charge |
| Smash arriba | **Surtidor** — Salta como un resorte con la lanza arriba. | 12 | 6 | 30 | 48 | 15 | 88° | 35 | 98 | — | charge |
| Smash abajo | **Onda Metálica** — Se funde y estalla a ambos lados. | 11 | 4 | 30 | 45 | 13 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Esfera** — Se vuelve una bola de mercurio. | 5 | 8 | 18 | 31 | 8 | auto | 25 | 85 | 7 |  |
| Aéreo delante | **Lanza Aérea** — Estocada en el aire. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 9 |  |
| Aéreo atrás | **Escudo Trasero** — Golpe de escudo hacia atrás. | 8 | 3 | 20 | 31 | 11 | auto | 25 | 96 | 9 |  |
| Aéreo arriba | **Corona de Púas** — Púas de metal hacia arriba. | 6 | 8 | 18 | 32 | 8 | 85° | 30 | 92 | 7 | multihit |
| Aéreo abajo | **Gota Pesada** — Cae como una gota de plomo; rebota si acierta. | 12 | 8 | 24 | 44 | 11 | 270° | 20 | 75 | 12 | spike, bounce |
| Especial neutro | **Lluvia de Gotas** — Dispara gotas de mercurio que rebotan. | 12 | 40 | 20 | 72 | 2 | 50° | 20 | 25 | — | projectile, multihit |
| Especial lateral | **Carga Rebotante** — Rebota en horizontal como una bola de metal; dirigible. | 12 | 30 | 26 | 68 | 11 | 45° | 55 | 70 | — | bounce |
| Especial arriba | **Resorte** — Se comprime y sale disparado hacia arriba. | 8 | 10 | 26 | 44 | 9 | 85° | 50 | 60 | — | recovery |
| Especial abajo | **Muro Espejo** — Planta un muro de metal que bloquea proyectiles y los devuelve. | 12 | 180 | 20 | 212 | 0 | 0° | 0 | 0 | — | wall |
| SÚPER | **Transmutación** — Se derrite y envuelve al rival en una esfera de mercurio que se solidifica y estalla. | 8 | 30 | 60 | 98 | 37 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Envolver** — Atrapa con metal líquido. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Apretar** — Estruja al rival. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Rebote** — Lo lanza rebotando. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Revés** — Lanza hacia atrás. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Géiser** — Lo lanza hacia arriba. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Aplastado** — Se le cae encima como plomo. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Caballero de Mercurio (Común) · Cobre (Común) · Paladín (Raro) · Oro Líquido (Épico) · Plata Lunar (Legendario) · Piedra Filosofal (Mítico)

**Entrada:** Una gota de mercurio cae, se expande y toma forma de caballero que clava la lanza en el suelo.  
**Victoria:** «El honor permanece. El metal también.» / «Inmortal. Invicto.» / «Un duelo digno… casi.»  
**Derrota:** Se derrite hasta las rodillas y se recompone para hacer una reverencia.

**Voz/SFX:** Metal líquido, armadura que tintinea y gotas pesadas. · **Animación:** El cuerpo líquido exagera el squash & stretch: aterriza aplastándose y recupera con overshoot; las estocadas estiran el brazo como un muelle. La capa y el penacho llevan muelles.

---

### 17 · UMBRA — *El Aullido de la Luna Nueva*

**Arquetipo:** Sigilo · **Peso:** medio (92) · **Elemento:** sombra · **Paleta:** #1e1a30 #3a2f66 #b35cff #e0a8ff #fff2b0 #4a3a78

> Un hombre lobo que solo existe entre el atardecer y el alba, hecho de humo y sombra. Los cristales de amatista de su lomo guardan la luz de la luna que robó. Caza a los que cazan a los débiles.

**Personalidad:** Silencioso, orgulloso y protector. Solo habla para decir una frase al final.  
**Silueta:** Licántropo encorvado y musculoso de pelaje negro azulado, melena de humo, cristales de amatista en hombros y espinazo, garras largas y una cola de humo enorme.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■■■■■□□ | ■■■■□□□□□□ | ■■■■■□□□□□ | ■■■■■■□□□□ | ■■■■■■■□□□ |

Andar 1 · Correr 2 · Dash 2.1 · Aire 1.05 (acel. 0.07) · Gravedad 0.125 · Caída 1.9/2.95 · Saltos 2 · Salto 3.4/1.45 · Jumpsquat 3f · Tracción 0.11

**Pasiva — Acecho:** Los ataques que golpean al rival por la espalda hacen +25 % de daño y knockback. Quieto 1 s se funde con las sombras: la cámara pierde su contorno y el nombre del HUD parpadea.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Dentellada** — Mordisco rápido. | 3 | 2 | 11 | 16 | 2.5 | 75° | 15 | 22 | — |  |
| Jab 2 | **Zarpa** — Zarpazo cruzado. | 3 | 2 | 12 | 17 | 2.5 | 75° | 15 | 22 | — |  |
| Jab 3 | **Garra Lunar** — Zarpazo ascendente con estela violeta. | 5 | 3 | 18 | 26 | 5 | 45° | 50 | 72 | — |  |
| Tilt lateral | **Zarpazo Sombrío** — Zarpazo largo que deja un corte de sombra. | 6 | 3 | 16 | 25 | 9 | 40° | 35 | 88 | — |  |
| Tilt arriba | **Aullido Corto** — Aullido que golpea por encima. | 5 | 5 | 15 | 25 | 7 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Barrido de Cola** — Cola de humo a ras de suelo. | 5 | 4 | 14 | 23 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Salto del Cazador** — Abalanza con las dos garras. | 7 | 6 | 20 | 33 | 9 | 50° | 55 | 72 | — |  |
| Smash lateral | **Colmillo de Amatista** — Mordisco con cristales que salen del suelo. | 14 | 3 | 30 | 47 | 17 | auto | 40 | 98 | — | charge |
| Smash arriba | **Luna Creciente** — Voltereta hacia arriba trazando una media luna. | 11 | 6 | 28 | 45 | 15 | 88° | 30 | 98 | — | charge |
| Smash abajo | **Sombras Gemelas** — Dos lobos de sombra muerden a ambos lados. | 10 | 4 | 28 | 42 | 14 | 30° | 40 | 92 | — | charge |
| Aéreo neutro | **Torbellino de Humo** — Gira dentro de su propia cola. | 5 | 10 | 16 | 31 | 8 | auto | 25 | 85 | 7 |  |
| Aéreo delante | **Garra Descendente** — Zarpazo vertical frontal. | 7 | 3 | 18 | 28 | 10 | 45° | 30 | 90 | 8 |  |
| Aéreo atrás | **Coz del Lobo** — Patada trasera explosiva. | 7 | 3 | 18 | 28 | 12 | auto | 25 | 100 | 9 |  |
| Aéreo arriba | **Mordisco al Cielo** — Mordisco hacia arriba. | 5 | 4 | 16 | 25 | 9 | 85° | 30 | 94 | 6 |  |
| Aéreo abajo | **Caída Nocturna** — Cae en picado con las garras. | 10 | 5 | 24 | 39 | 11 | 270° | 20 | 80 | 12 | spike |
| Especial neutro | **Esquirla de Amatista** — Lanza un cristal que se clava y estalla. | 13 | 40 | 22 | 75 | 6 | 45° | 35 | 55 | — | projectile |
| Especial lateral | **Paso de Sombra** — Se hunde en su sombra y emerge detrás del rival con un zarpazo. | 14 | 4 | 26 | 44 | 10 | 40° | 50 | 75 | — | teleport, backstab |
| Especial arriba | **Ascenso de Humo** — Se disuelve en humo y se recompone arriba con un mordisco. | 8 | 18 | 26 | 52 | 8 | 85° | 45 | 60 | — | recovery |
| Especial abajo | **Eclipse** — Oscurece el área: dentro, Umbra es invisible para el rival. | 16 | 240 | 22 | 278 | 0 | 0° | 0 | 0 | — | zone |
| SÚPER | **Noche Sin Luna** — La pantalla se vuelve negra salvo dos ojos violeta; se oyen siete zarpazos y al volver la luz el rival sale despedido. | 6 | 8 | 60 | 74 | 38 | 45° | 95 | 85 | — | super, cinematic |
| Agarre | **Fauces** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Mordisco** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Embestida** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Sombra Trasera** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Aullido** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Presa** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Luna Nueva (Común) · Ceniza (Común) · Ronin de la Niebla (Raro) · Lobo Boreal (Épico) · Eclipse Dorado (Legendario) · Devorador de Lunas (Mítico)

**Entrada:** Una sombra cruza el suelo, se levanta en humo y forma al lobo, que aúlla.  
**Victoria:** «…» / «La noche es mía.» / «Duerme.»  
**Derrota:** Agacha las orejas y se disuelve en humo.

**Voz/SFX:** Aullidos lejanos, cristal que vibra y humo que sisea. · **Animación:** Movimientos de cazador: pausas largas de acecho y explosiones de 1-2 frames. Postura baja con piernas digitígradas. Humo constante en cola y melena.

---

### 18 · TORQUE — *El Ingeniero de Asedio*

**Arquetipo:** Gadgets · **Peso:** pesado (110) · **Elemento:** vapor · **Paleta:** #b8862e #3a3a44 #ff8a1e #6a4a2a #9aa3b2 #3fff8a

> Maestro ingeniero de una ciudad-fortaleza minera. Cuando la guerra llegó a sus túneles, Torque se encerró en un exotraje de latón y vapor de su invención y salió a demostrar que la ingeniería también gana guerras.

**Personalidad:** Metódico, gruñón e imperturbable. Responde a todo con datos y con una llave de dos metros.  
**Silueta:** Guerrero robusto dentro de un exotraje de latón con calderas a la espalda, brazo derecho mecánico con pistones, gafas de soldador sobre el casco, barba trenzada y una llave-martillo enorme.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■□□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■■■□□□□ |

Andar 0.8 · Correr 1.5 · Dash 1.55 · Aire 0.92 (acel. 0.05) · Gravedad 0.11 · Caída 1.75/2.7 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.12

**Pasiva — Calderas:** Las calderas tienen presión (100). Mantener salto en el aire la usa para volar (25/s). Se recarga en el suelo (20/s) y al golpear con la llave (+8).

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Llavazo** — Golpe con la llave. | 5 | 2 | 13 | 20 | 3 | 75° | 25 | 28 | — |  |
| Jab 2 | **Revés** — Revés con la llave. | 5 | 2 | 14 | 21 | 3 | 75° | 25 | 28 | — |  |
| Jab 3 | **Pistón** — El brazo mecánico golpea con un pistón. | 8 | 3 | 22 | 33 | 6.5 | 40° | 55 | 80 | — |  |
| Tilt lateral | **Brazo Extensible** — El brazo mecánico golpea lejos. | 10 | 4 | 22 | 36 | 10 | 38° | 40 | 86 | — |  |
| Tilt arriba | **Válvula** — Chorro de vapor por encima. | 7 | 5 | 18 | 30 | 8 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Remache** — Dispara un remache a ras de suelo. | 8 | 3 | 18 | 29 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Carga de Caldera** — Embestida con impulso de vapor. | 10 | 8 | 26 | 44 | 10 | 45° | 60 | 75 | — |  |
| Smash lateral | **Martillo Neumático** — Un pistón enorme sale del brazo. | 18 | 5 | 36 | 59 | 19 | 40° | 40 | 100 | — | charge |
| Smash arriba | **Cohete de Vapor** — Lanza una carga hacia arriba que explota. | 15 | 8 | 34 | 57 | 17 | 90° | 35 | 98 | — | charge |
| Smash abajo | **Perforadora** — Taladra el suelo: chispas a ambos lados. | 14 | 12 | 34 | 60 | 15 | 30° | 40 | 90 | — | charge, multihit |
| Aéreo neutro | **Engranaje** — Gira la llave alrededor. | 7 | 10 | 22 | 39 | 9 | auto | 25 | 86 | 10 |  |
| Aéreo delante | **Llave Aérea** — Llavazo descendente frontal. | 10 | 4 | 24 | 38 | 12 | 45° | 30 | 92 | 12 |  |
| Aéreo atrás | **Escape** — Llamarada de las calderas hacia atrás. | 9 | 6 | 22 | 37 | 12 | auto | 25 | 96 | 11 |  |
| Aéreo arriba | **Rotor** — Saca un rotor de las calderas. | 7 | 10 | 20 | 37 | 9 | 85° | 30 | 92 | 9 | multihit |
| Aéreo abajo | **Yunque** — Suelta un yunque hacia abajo. | 14 | 6 | 28 | 48 | 13 | 270° | 20 | 82 | 18 | spike |
| Especial neutro | **Mortero** — Dispara una granada de latón que rebota y explota. | 16 | 60 | 24 | 100 | 7 | 50° | 40 | 55 | — | projectile |
| Especial lateral | **Autómata** — Suelta un autómata de latón que avanza y explota. | 20 | 240 | 26 | 286 | 11 | 50° | 45 | 70 | — | minion |
| Especial arriba | **Vuelo de Vapor** — Vuelo dirigido que gasta presión. | 6 | 60 | 24 | 90 | 4 | 80° | 30 | 30 | — | recovery |
| Especial abajo | **Torreta** — Despliega una torreta que dispara remaches (máx. 1). | 24 | 300 | 24 | 348 | 1.5 | 40° | 10 | 10 | — | turret |
| SÚPER | **Coloso de Asedio** — Torque se monta en un gólem de asedio de latón y aplasta el escenario con un puñetazo-cohete. | 10 | 40 | 70 | 120 | 40 | 45° | 100 | 85 | — | super, cinematic |
| Agarre | **Pinza Mecánica** — Agarre con la pinza. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Ajuste** — Aprieta la pinza. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Catapulta** — Lanza hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Tuerca Inversa** — Gira y lanza atrás. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Despegue** — Lo lanza con vapor hacia arriba. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Prensa** — Lo aplasta con el pistón. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Ingeniero de Asedio (Común) · Acero Pavonado (Común) · Minero Jefe (Raro) · Reactor Verde (Épico) · Patente de Oro (Legendario) · Titán de Vapor (Mítico)

**Entrada:** Baja con las calderas rugiendo, aterriza haciendo saltar chispas y se ajusta las gafas.  
**Victoria:** «Funciona. Como siempre.» / «Ingeniería, chaval.» / «Apunta esto: el latón gana.»  
**Derrota:** Golpea el exotraje, que suelta un chorro de vapor, y gruñe.

**Voz/SFX:** Vapor, pistones, engranajes y golpes de llave. · **Animación:** Pesado y mecánico: los pistones se comprimen al aterrizar, las calderas escupen vapor en cada golpe fuerte. Los gadgets se despliegan con resortes y overshoot.

---

### 19 · RAÍZ — *El Maestro del Bonsái Eterno*

**Arquetipo:** Contraataques · **Peso:** pesado (120) · **Elemento:** naturaleza · **Paleta:** #7a9a5a #5b3f2a #ffa8c8 #e9e0cc #a82e2e #8a6440

> Una tortuga maestra de quinientos años que dirige el Dojo del Bonsái en lo alto de la montaña. Sobre su caparazón crece un cerezo que florece cada vez que un alumno aprende de verdad. Su bastón ha roto más arrogancias que huesos.

**Personalidad:** Sabio, paciente y socarrón. Parece dormido hasta que contraataca.  
**Silueta:** Anciano tortuga encorvado de piel verde oliva arrugada, caparazón enorme con un cerezo en flor, cejas y barba blancas largas, gi gastado con fajín rojo y bastón nudoso.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■□□□□□□□□ | ■■■■■■■■■□ | ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■■■■□□ |

Andar 0.7 · Correr 1.3 · Dash 1.4 · Aire 0.85 (acel. 0.045) · Gravedad 0.1 · Caída 1.7/2.6 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.13

**Pasiva — Paciencia del Bonsái:** Su contraataque (especial abajo) devuelve 1,5× el daño recibido. Cada contraataque con éxito hace florecer el bonsái: +5 % de velocidad hasta perder un stock (máx. 3 flores).

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Palmada** — Palma abierta lenta pero firme. | 4 | 2 | 14 | 20 | 3 | 75° | 25 | 28 | — |  |
| Jab 2 | **Bastonazo** — Golpe con el bastón. | 5 | 2 | 15 | 22 | 3.5 | 75° | 25 | 28 | — |  |
| Jab 3 | **Lección** — Golpe de bastón que lanza con pétalos. | 8 | 3 | 22 | 33 | 6 | 40° | 55 | 82 | — |  |
| Tilt lateral | **Rama Larga** — Estocada de bastón con alcance. | 9 | 4 | 20 | 33 | 10 | 38° | 40 | 86 | — |  |
| Tilt arriba | **Floración** — El bonsái suelta pétalos cortantes arriba. | 8 | 8 | 20 | 36 | 9 | 90° | 35 | 92 | — | multihit |
| Tilt abajo | **Raíz Profunda** — Una raíz brota del suelo delante. | 9 | 4 | 20 | 33 | 8 | 80° | 45 | 60 | — |  |
| Ataque en carrera | **Caparazón Rodante** — Se mete en el caparazón y patina. | 10 | 12 | 26 | 48 | 10 | 45° | 60 | 72 | — |  |
| Smash lateral | **Palma del Viejo Roble** — Palma con toda la fuerza de quinientos años. | 18 | 4 | 36 | 58 | 20 | auto | 45 | 100 | — | charge |
| Smash arriba | **Cerezo Ascendente** — Las ramas del bonsái crecen de golpe hacia arriba. | 15 | 8 | 34 | 57 | 17 | 90° | 35 | 98 | — | charge |
| Smash abajo | **Terremoto Ancestral** — Pisotón que levanta raíces a ambos lados. | 15 | 5 | 36 | 56 | 16 | 30° | 45 | 94 | — | charge |
| Aéreo neutro | **Peonza** — Gira dentro del caparazón. | 7 | 12 | 24 | 43 | 9 | auto | 30 | 86 | 10 |  |
| Aéreo delante | **Bastón Descendente** — Golpe vertical con el bastón. | 11 | 4 | 26 | 41 | 12 | 45° | 30 | 92 | 12 |  |
| Aéreo atrás | **Caparazón Atrás** — Golpe de caparazón hacia atrás. | 9 | 4 | 24 | 37 | 14 | auto | 25 | 100 | 11 |  |
| Aéreo arriba | **Pétalos al Viento** — El bonsái azota hacia arriba. | 8 | 6 | 22 | 36 | 10 | 85° | 30 | 94 | 10 |  |
| Aéreo abajo | **Piedra del Estanque** — Cae como una roca con el caparazón abajo. | 16 | 10 | 32 | 58 | 14 | 270° | 25 | 82 | 20 | spike |
| Especial neutro | **Semilla Errante** — Lanza una semilla que germina en un arbusto que bloquea. | 18 | 200 | 24 | 242 | 6 | 60° | 40 | 50 | — | projectile, wall |
| Especial lateral | **Bastón Bumerán** — Lanza el bastón girando; vuelve. | 16 | 50 | 26 | 92 | 9 | 45° | 40 | 65 | — | projectile |
| Especial arriba | **Vuelo de la Semilla** — Una semilla-hélice lo lleva hacia arriba. | 10 | 30 | 30 | 70 | 5 | 80° | 30 | 40 | — | recovery |
| Especial abajo | **Contra del Maestro** — Postura de espera: si le golpean, contraataca con 1,5× el daño. | 5 | 26 | 30 | 61 | 1.5 | auto | 60 | 80 | — | counter |
| SÚPER | **Mil Años de Primavera** — Raíz medita; el escenario se llena de cerezos en flor que crecen en segundos y una tormenta de pétalos atraviesa al rival. | 10 | 60 | 60 | 130 | 38 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Mano Sabia** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Coscorrón** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Empujón de Palma** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Proyección** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Brote** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Plantar** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Primavera (Común) · Otoño (Común) · Ermitaño (Raro) · Pino Nevado (Épico) · Árbol del Oro (Legendario) · Isla Tortuga (Mítico)

**Entrada:** Ya estaba allí, meditando; abre un ojo, se levanta crujiendo y gira el bastón.  
**Victoria:** «La paciencia es la raíz de la victoria.» / «Vuelve cuando florezcas.» / «Hmm. Aceptable.»  
**Derrota:** Se inclina con respeto: hay algo que aprender.

**Voz/SFX:** Campanas de templo, madera hueca y viento entre hojas. · **Animación:** Lento y encorvado en todo salvo en el contraataque, que es instantáneo. La barba y el cerezo se mecen con muelle. Camina apoyándose en el bastón.

---

### 20 · KOMETA — *La Corredora Estelar*

**Arquetipo:** Velocista · **Peso:** pluma (68) · **Elemento:** estrellas · **Paleta:** #eef0fa #2a2f5a #5ad0ff #ff4f8b #ffe066 #9a8fff

> Exploradora de élite de una flota estelar que perdió su nave en el borde de una nebulosa. Kometa cruzó el vacío corriendo sobre la estela de un cometa y llegó a la arena más rápida que la luz de la que huía.

**Personalidad:** Hiperactiva, confiada y competitiva. No soporta estar quieta ni perder una carrera.  
**Silueta:** Corredora atlética en traje de vuelo blanco con placas aerodinámicas, casco con largas antenas aletas tipo orejas, visor de estrella, botas propulsoras y una larga estela de luz.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■□□□□□□□ | ■■■■■■■■■■ | ■■□□□□□□□□ | ■■■□□□□□□□ | ■■■■■■■□□□ | ■■■■■■■□□□ |

Andar 1.25 · Correr 2.55 · Dash 2.6 · Aire 1.22 (acel. 0.09) · Gravedad 0.13 · Caída 2.05/3.2 · Saltos 2 · Salto 3.8/1.6 · Jumpsquat 3f · Tracción 0.13

**Pasiva — Velocidad Terminal:** Corriendo sin parar llena el Impulso (hasta 3 niveles, uno por segundo). Cada nivel: +6 % de velocidad y +5 % de daño. Recibir un golpe o usar el escudo lo reinicia.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Toque Rápido** — Golpe de guante relámpago. | 2 | 2 | 10 | 14 | 1.8 | 80° | 15 | 20 | — |  |
| Jab 2 | **Doble Toque** — El otro guante, aún más rápido. | 2 | 2 | 11 | 15 | 1.8 | 80° | 15 | 20 | — |  |
| Jab 3 | **Patada Turbo** — Patada con la bota que da un pequeño chispazo. | 4 | 2 | 18 | 24 | 4 | 45° | 45 | 70 | — |  |
| Tilt lateral | **Talonazo Cohete** — Patada lateral con el propulsor encendido. | 5 | 3 | 16 | 24 | 7 | 35° | 30 | 85 | — |  |
| Tilt arriba | **Orejas Cortantes** — Sacude las orejas en arco por encima de la cabeza. | 4 | 6 | 14 | 24 | 6 | 95° | 35 | 90 | — |  |
| Tilt abajo | **Barrido de Pista** — Barrido rasante, dispara hacia arriba para encadenar. | 4 | 3 | 12 | 19 | 5 | 80° | 50 | 60 | — |  |
| Ataque en carrera | **Salida de Boxes** — Se lanza con las dos botas por delante. | 6 | 6 | 20 | 32 | 8 | 50° | 60 | 70 | — |  |
| Smash lateral | **Supernova** — Gira sobre sí misma y patea con el propulsor al máximo. | 12 | 3 | 30 | 45 | 15 | 38° | 35 | 95 | — | charge |
| Smash arriba | **Lluvia de Estrellas** — Voltereta hacia arriba con las orejas dejando polvo estelar. | 9 | 8 | 28 | 45 | 13 | 85° | 30 | 98 | — | charge, multihit |
| Smash abajo | **Breakdance Cósmico** — Gira sobre las manos con las botas encendidas. | 8 | 10 | 26 | 44 | 12 | 30° | 40 | 88 | — | charge |
| Aéreo neutro | **Rueda de Cometa** — Se hace bola y gira; hitbox duradera. | 3 | 12 | 14 | 29 | 7 | auto | 20 | 85 | 6 |  |
| Aéreo delante | **Doble Patada** — Dos patadas en el aire, la segunda lanza. | 5 | 8 | 18 | 31 | 9 | 45° | 30 | 80 | 8 | multihit |
| Aéreo atrás | **Coz** — Coz de conejo hacia atrás. Su mejor remate. | 6 | 3 | 18 | 27 | 11 | auto | 25 | 98 | 8 |  |
| Aéreo arriba | **Tijera de Orejas** — Tijeretazo con las orejas hacia arriba. | 4 | 4 | 16 | 24 | 7 | 85° | 30 | 95 | 6 |  |
| Aéreo abajo | **Pisotón Estelar** — Cae en picado con las dos botas. Meteórico en el centro. | 10 | 4 | 26 | 40 | 10 | 270° | 20 | 75 | 14 | spike |
| Especial neutro | **Polvo Estelar** — Lanza una estrella rápida que rebota una vez. | 11 | 60 | 20 | 91 | 4 | 45° | 30 | 30 | — | projectile |
| Especial lateral | **Estela Fugaz** — Se dispara en horizontal dejando una estela que daña. | 10 | 12 | 24 | 46 | 9 | 40° | 50 | 70 | — | dash |
| Especial arriba | **Ignición** — Las botas cohete la propulsan en la dirección elegida (8 direcciones). | 6 | 18 | 26 | 50 | 6 | 70° | 50 | 50 | — | recovery |
| Especial abajo | **Freno de Emergencia** — Clava los talones: refleja proyectiles y gana un nivel de Impulso. | 3 | 8 | 20 | 31 | 3 | auto | 40 | 40 | — | reflect |
| SÚPER | **Gran Premio Galáctico** — Atrapa al rival y da 10 vueltas al planeta en 2 segundos; lo suelta en la línea de meta con una explosión de confeti estelar. | 5 | 6 | 60 | 71 | 36 | 40° | 90 | 80 | — | super, cinematic |
| Agarre | **Lazo de Orejas** — Agarre estándar. | 6 | 2 | 30 | 38 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Pellizco** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.2 | auto | 30 | 0 | — |  |
| Lanz. delante | **Salida en Falso** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 7.2 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Vuelta de Honor** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 9 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Despegue** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 6.3 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Bache** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 5.4 | 75° | 70 | 40 | — |  |

**Skins:** Corredora Estelar (Común) · Eclipse (Común) · Piloto de Carreras (Raro) · Supernova (Épico) · Estrella de Oro (Legendario) · Velocidad de la Luz (Mítico)

**Entrada:** Una estrella fugaz cruza el cielo y frena en seco dejando un surco de luz: es ella.  
**Victoria:** «¡Demasiado lenta!» / «Otra vuelta al sistema solar y vuelvo.» / «¡Récord!»  
**Derrota:** Golpea el suelo con el puño y se quita el casco, frustrada.

**Voz/SFX:** Silbidos de cohete, campanitas estelares y derrapes. · **Animación:** Nunca quieta: rebota en el sitio, estira, mira al horizonte. Patadas de capoeira y aceleraciones con estela de post-imágenes. Las aletas del casco llevan muelle.

<!-- ROSTER:END -->
