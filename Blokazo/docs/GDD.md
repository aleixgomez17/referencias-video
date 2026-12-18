# BLOKAZO! — Game Design Document

> Versión 0.1 · Fase 0 · Documento vivo. La sección **Plantel** (§9) se regenera con `npm run docs`
> a partir de `shared/src/characters/*.ts`, que son la única fuente de verdad de stats y frame data.

## 1. Nombre

Se valoraron cinco nombres. Criterios: corto, pronunciable en ES/EN, que comunique *voxel* + *golpe*, sin parecerse a ninguna marca existente, logo fuerte en mayúsculas.

| Candidato | Pros | Contras |
|---|---|---|
| **BLOKAZO!** | «Bloque» + «-azo» (golpe fuerte en español): dice voxel y tortazo en una palabra. 7 letras, se grita. La «K» y la «!» dan un logo con mucha personalidad. | En inglés hay que aprender la palabra (pero se pronuncia sin esfuerzo). |
| Tumble Titans | Aliteración, comunica caída del escenario. | Genérico; suena a juego móvil; no dice voxel. |
| Kubo Klash | Cubo + choque. | «Klash/Clash» está muy usado en títulos de lucha y móviles. |
| Voxelvania Brawl | Muy descriptivo. | Largo, técnico, poco gritable. |
| Figurines Fury | Comunica el estilo «figura de colección». | Difícil de pronunciar en español; tono infantil. |

**Elegido: BLOKAZO!** — se escribe siempre en mayúsculas con exclamación; en textos corridos, «Blokazo».

## 2. Visión

Un *platform fighter* 2.5D de 2–4 jugadores en el que los personajes parecen **figuras de colección de vinilo hechas de vóxeles**: chibis con cabeza grande, ojos expresivos y materiales que brillan, chocan y se deforman con un *game feel* de primera. Se juega en el navegador a 60 FPS, en local con mandos/teclado/táctil y online con rollback.

### Pilares
1. **Cada golpe se siente.** Anticipación, hitlag, shake direccional, partículas y sonido en cada contacto. Si un golpe no «suena» visualmente, está mal.
2. **Lectura instantánea.** Silueta, color y pose cuentan quién es quién y qué va a hacer, incluso en un escenario caótico a 4 jugadores.
3. **Fácil de tocar, profundo de dominar.** Un botón de ataque, uno de especial, dirección = movimiento. Debajo: DI, parry, cancels de aterrizaje, buffer, ledge game.
4. **Juguete coleccionable.** Las skins se sienten como figuras: rarezas con brillo, peana, giros en la vitrina. Nunca dinero real; todo se gana jugando.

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
- Unidades: 1 unidad = 1 «metro de figura» (≈ 20 vóxeles). Un personaje medio mide 1,6 u.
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
Velocidad de lanzamiento = KB · 0.03 u/f   ·   Hitstun = floor(KB · 0.4) f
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

### 4.7 Objetos (activables, frecuencia Nada/Baja/Media/Alta)
| Objeto | Efecto |
|---|---|
| Bloque Bomba | Se lanza; explota al tocar (15 %, KB alto). |
| Martillo de Juguete | 8 s de golpes potentes automáticos; no puede saltar dos veces. |
| Batido Curativo | −30 %. |
| Muelle | Se coloca; rebota a quien lo pisa. |
| Estrella de Vinilo | 8 s invencible + velocidad. |
| Cubo Misterio | Puede dar cualquier objeto… o explotar. |
| Esfera Súper | Al romperla (3 golpes) llena la barra de súper. |
| Pato Lanzable | Se lanza en parábola; aturde 30 f. |
| Imán de Monedas | En modos con monedas: 2× monedas 15 s. |
| Fragmento Arcoíris | Otorga 5 fragmentos de skin al ganar la partida (solo online/bots). |

## 5. Escenarios
Diez escenarios originales. Cada uno tiene **eventos** activables (desactivarlos no cambia la geometría) y una **versión Torneo**: plataforma única plana con bordes, mismas medidas (ancho 14 u), mismo fondo sin eventos.

| # | Escenario | Tema / personaje vinculado | Geometría | Eventos |
|---|---|---|---|---|
| 1 | **Forja del Volcán** | Volkan | Principal + 2 plataformas de rejilla | Ríos de lava suben por un lado (aviso 3 s); yunques caen del techo. |
| 2 | **Picos de Escarcha** | Escarcha | Principal resbaladiza + carámbano central | Ventisca empuja lateralmente; el carámbano cae y se rompe. |
| 3 | **Templo del Sol** | Scarabeo | Pirámide escalonada con 3 alturas | Eclipse: oscuridad 8 s (solo se ven contornos); arena movediza en los bordes. |
| 4 | **Pastelería Colosal** | Glaseado, Tentachef | Tarta de 3 pisos + bandejas móviles | Batidora gigante gira; la nata convierte suelos en trampolines 10 s. |
| 5 | **Dojo del Bonsái** | Raíz | Tejados a dos aguas + puente | Floración: pétalos ralentizan el aire; el bonsái gigante deja caer frutos curativos. |
| 6 | **Arrecife Abisal** | Abisal, Marejada | Arrecife con plataformas de coral | Marea sube y baja (zona de agua con flotación); una ballena-farol cruza el fondo y empuja con su ola. |
| 7 | **Servidor Corrupto** | Glitch | Plataformas que aparecen/desaparecen en patrón | Glitches: la gravedad se invierte 5 s, píxeles muertos se convierten en paredes. |
| 8 | **Gran Carpa** | Prisma | Pista circular + trapecios móviles | Cañón humano dispara a un jugador al azar; foco que deslumbra. |
| 9 | **Bosque Champiñón** | Morilla, Espinal | Setas gigantes rebotadoras | Esporas: niebla que esconde el % del HUD; setas crecen y menguan. |
| 10 | **Estación Orbital Cometa** | Kometa, Nébulo, Turbo | Anillo de plataformas en gravedad baja | Lluvia de meteoritos; la estación rota y cambia la vista 90°. |

Más tarde (no en el alcance de las fases F0–F12): editor de escenarios.

## 6. Modos de juego
| Modo | Descripción |
|---|---|
| **Combate rápido** | 2–4 jugadores locales y/o bots (nivel 1–9). Reglas configurables. |
| **Bots** | IA con 9 niveles: 1–3 casual (reacción 30+ f, sin parry), 4–6 intermedia (combos básicos, recuperación, DI), 7–9 experta (parry, ledge-trap, castigos de *whiff*, lectura de patrones). |
| **Online** | Salas con código, emparejamiento casual, rollback netcode (hasta 8 f de predicción, delay adaptativo 1–3 f). |
| **Entrenamiento** | Hitboxes visibles, frame data en pantalla, %, velocidad 1/4–1×, CPU grabable, reset de posición. |
| **Torneo** | Brackets de 4–16 jugadores (locales + bots), eliminación simple/doble. |
| **Supervivencia** | Oleadas de bots con modificadores crecientes; récords. |
| **Misiones diarias** | 3 misiones al día (ej.: «gana 2 partidas con un pesado», «haz 3 parries») → monedas y fragmentos. |
| **Repeticiones** | Se guardan como entradas + semilla (KB por partida); cámara libre, cámara lenta, exportar clip WebM. |
| **Tutorial** | 8 lecciones interactivas: mover, atacar, especiales, escudo/parry, agarres, recuperación, bordes, súper. |

## 7. Economía (solo skins, sin dinero real)
- **Monedas** se ganan jugando: 50 por partida, +25 victoria, +10 por KO (máx. 5), misiones diarias 100–300, primera victoria del día +200.
- **Cápsulas**: 1 tirada = 100 monedas; x10 = 900 monedas.
- **Probabilidades** (por tirada): Común 60 % · Raro 28 % · Épico 9 % · Legendario 2,7 % · Mítico 0,3 %. Se muestran siempre en la pantalla de cápsulas.
- **Garantías**: cada x10 garantiza al menos un Épico; **pity**: Legendario garantizado en la tirada 80 sin Legendario (el contador se muestra).
- **Duplicados → fragmentos**: Común 5, Raro 15, Épico 50, Legendario 150, Mítico 400. Con fragmentos se compra cualquier skin directamente (Común 40, Raro 120, Épico 400, Legendario 1200, Mítico 3200).
- **Nunca** hay compra con dinero real, ni monedas premium, ni anuncios.

### Escalera de rarezas por personaje (6 skins cada uno, 120 en total)
| Rareza | Qué cambia |
|---|---|
| Común (×2) | Recolor de paleta. |
| Raro | Recolor + accesorios (sombreros, capas, armas alternativas). |
| Épico | Nuevo material + **elemento** de golpes y estela (fuego → hielo, etc.). |
| Legendario | Modelo dorado/especial + aura permanente + sonido de golpe único. |
| Mítico | Transformación completa + **entrada animada** propia + KO-effect propio. |

## 8. Presentación y flujo
`Pantalla de título (logo 3D animado)` → `Menú principal` → `Selección de personaje` (vitrina giratoria por jugador, skins) → `Selección de escenario` (miniatura animada, toggle eventos/Torneo) → `Pantalla VS` (poses y frases) → `3-2-1-¡BLOKAZO!` → **combate** → `Resultados` (podio de figuras, stats, monedas) → revancha / volver.

- **HUD**: retrato + nombre + % grande (se tiñe de blanco → amarillo → rojo y tiembla con cada golpe), stocks como mini-figuras, barra de súper con chispa al llenarse.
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
| 5 | **TENTACHEF** | Trampas | 96 | 6 | 4 | 6 | 8 | 6 | 8 | Aceite Hirviendo |
| 6 | **GLITCH** | Teletransporte | 80 | 5 | 8 | 3 | 5 | 8 | 9 | Frame Perdido |
| 7 | **BAJO** | Ondas de sonido | 92 | 6 | 5 | 5 | 7 | 6 | 7 | Al Ritmo |
| 8 | **MAREJADA** | Pesado de alcance | 118 | 9 | 3 | 8 | 9 | 4 | 5 | Coraza de Coral |
| 9 | **MORILLA** | Estados alterados | 82 | 5 | 5 | 4 | 7 | 6 | 8 | Mezcla Inestable |
| 10 | **PRISMA** | Ilusiones | 90 | 5 | 6 | 5 | 7 | 6 | 9 | Mutis |
| 11 | **RODABLO** | Embestidas | 112 | 7 | 6 | 8 | 4 | 5 | 4 | Caparazón de Competición |
| 12 | **TRUENA** | Aérea | 88 | 6 | 6 | 4 | 7 | 10 | 6 | Señora de los Cielos |
| 13 | **NÉBULO** | Gravedad | 94 | 6 | 4 | 6 | 8 | 8 | 7 | Órbita |
| 14 | **ABISAL** | Escurridizo | 70 | 4 | 6 | 2 | 8 | 9 | 7 | Cuerpo Etéreo |
| 15 | **SCARABEO** | Defensivo | 115 | 7 | 3 | 10 | 8 | 4 | 5 | Égida Solar |
| 16 | **GLASEADO** | Rebotes | 100 | 6 | 5 | 7 | 7 | 7 | 4 | Cuerpo Elástico |
| 17 | **UMBRA** | Sigilo | 92 | 7 | 8 | 4 | 5 | 6 | 7 | Acecho |
| 18 | **TURBO** | Gadgets | 110 | 7 | 4 | 7 | 6 | 8 | 6 | Depósito de Combustible |
| 19 | **RAÍZ** | Contraataques | 120 | 7 | 2 | 9 | 6 | 5 | 8 | Paciencia del Bonsái |
| 20 | **KOMETA** | Velocista | 68 | 3 | 10 | 2 | 3 | 7 | 7 | Velocidad Terminal |

### 01 · VOLKAN — *El Yunque Viviente*

**Arquetipo:** Peso pesado · **Peso:** superpesado (132) · **Elemento:** fuego · **Paleta:** #2a2233 #41364f #ff6a1a #ffc23a #5d626e #d19a3c

> Un gólem de obsidiana que despertó dentro de la forja de un volcán. Lleva el horno encendido en el pecho y un yunque fundido por corazón; cada golpe que da aviva el fuego.

**Personalidad:** Lento, orgulloso y sorprendentemente tierno. Golpea como un herrero: con ritmo y paciencia.  
**Silueta:** Barril ancho de hombros, cabeza cuadrada sin cuello, chimenea humeante a la espalda y un brazo-martillo enorme.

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

**Skins:** Obsidiana (Común) · Azufre (Común) · Maestro Herrero (Raro) · Forja Glacial (Épico) · Yunque de Oro (Legendario) · Titán del Núcleo (Mítico)

**Entrada:** Sale del suelo partiendo la roca y golpea su martillo contra el puño: chispas.  
**Victoria:** «¡Forjado a fuego!» / «Otro trabajo bien templado.» / «El yunque nunca falla.»  
**Derrota:** Aplaude despacio, soltando humo por la chimenea.

**Voz/SFX:** Golpes de yunque metálicos, siseo de vapor y crepitar de brasas. · **Animación:** Todo pesa: anticipaciones largas, impactos que hunden el suelo, recuperación lenta con vapor. Camina como un herrero cansado; al correr se inclina mucho y la chimenea echa más humo.

---

### 02 · ESCARCHA — *Filo del Glaciar*

**Arquetipo:** Espadachín ligero · **Peso:** ligero (84) · **Elemento:** hielo · **Paleta:** #1f2740 #f3f7ff #ffa62b #9fe6ff #5fb8e8 #e8c04a

> Pingüino samurái del Glaciar Eterno. Forjó su katana con el carámbano más antiguo del polo y juró no desenvainarla en vano… aunque la desenvaina mucho.

**Personalidad:** Solemne, disciplinado y muy teatral. Hace reverencias antes y después de cada combate.  
**Silueta:** Cuerpo de huevo con casco de cuernos lunares de hielo, capa de nieve y una katana curva y brillante más larga que él.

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

**Skins:** Ronin Polar (Común) · Hielo Sakura (Común) · Shōgun (Raro) · Filo de Obsidiana (Épico) · Emperador Dorado (Legendario) · Espíritu del Kirin Helado (Mítico)

**Entrada:** Se desliza sobre la barriga hasta el centro, se levanta y hace una reverencia.  
**Victoria:** «El acero frío no duda.» / «Una reverencia para el vencido.» / «El invierno siempre llega.»  
**Derrota:** Aplaude con las aletas, con una reverencia digna.

**Voz/SFX:** Desenvainar cristalino, crujidos de hielo y viento helado. · **Animación:** Movimientos de iaido: quietud total → corte instantáneo (1 frame) → pose congelada larga. Camina de lado a lado como pingüino; corre patinando sobre la barriga si mantiene el dash.

---

### 03 · LUMINA — *Farolera del Crepúsculo*

**Arquetipo:** Zoner · **Peso:** ligero (78) · **Elemento:** luz · **Paleta:** #fff0d4 #bfa2ff #ffc94a #ffb347 #5ee6d0 #9d7bff

> Polilla guardiana que enciende las estrellas cada noche con su farol. Sus alas son vidrieras de una catedral que nunca existió.

**Personalidad:** Soñadora, educada y algo despistada. Se distrae con cualquier luz… incluida la suya.  
**Silueta:** Bola de pelusa con cuello de borla, cuatro alas de vidriera enormes y antenas plumosas; farol colgando de un báculo curvo.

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

**Skins:** Farolera (Común) · Luna Pálida (Común) · Bibliotecaria (Raro) · Eclipse (Épico) · Reliquia Dorada (Legendario) · Fénix de Cristal (Mítico)

**Entrada:** Baja planeando en espiral siguiendo su propio farol.  
**Victoria:** «La luz siempre encuentra el camino.» / «¡Oh! ¿Ya hemos acabado?» / «Que tus noches sean estrelladas.»  
**Derrota:** Aplaude suavemente, con las alas cayendo.

**Voz/SFX:** Campanillas de cristal, aleteos de terciopelo y zumbido cálido de farol. · **Animación:** Flota siempre un poco; las alas tienen 2 velocidades (reposo lento, ataque en ráfaga). El farol es un péndulo con física. Anticipaciones suaves y follow-through largo de pelusa y antenas.

---

### 04 · ESPINAL — *El Campeón del Desierto*

**Arquetipo:** Rushdown · **Peso:** medio (98) · **Elemento:** arena · **Paleta:** #3fae4f #2a7f3a #ff5fa8 #e3b06e #ffcc33 #d9343a

> Cactus saguaro que se entrenó a puñetazos contra las tormentas de arena. Campeón invicto de la Copa Oasis tres años seguidos (nadie más se presentó).

**Personalidad:** Fanfarrón, noble y con corazón de flor. Saluda al público antes de cada asalto.  
**Silueta:** Tronco musculoso en forma de barril con brazos de saguaro alzados, guantes de arenisca gigantes y una flor rosa en la coronilla.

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

**Skins:** Campeón (Común) · Nopal (Común) · Luchador Enmascarado (Raro) · Cactus de Cuarzo (Épico) · Cinturón de Oro (Legendario) · Espíritu de la Tormenta de Arena (Mítico)

**Entrada:** Suena una campana; entra boxeando a la sombra y saluda al público.  
**Victoria:** «¡Y SIGUE SIENDO CAMPEÓN!» / «¿Quién es el siguiente?» / «Nada pincha como la victoria.»  
**Derrota:** Aplaude de verdad: respeta a un buen rival.

**Voz/SFX:** Golpes de cuero acolchado, campana de ring y crujir de arena. · **Animación:** Siempre en guardia de boxeo, rebotando sobre las puntas. Golpes con rotación de cadera clara (anticipación en la cadera, no en el brazo). La flor tiene follow-through en cada golpe.

---

### 05 · TENTACHEF — *Maestro de los Seis Fogones*

**Arquetipo:** Trampas · **Peso:** medio (96) · **Elemento:** aceite · **Paleta:** #8a4fd1 #b98cf0 #ffb4d6 #fffaf0 #e23a4e #c8d0dc

> Pulpo cocinero con tres estrellas de mar Michelin. Cocina con seis tentáculos a la vez y pelea igual: el escenario es su cocina y tú eres el ingrediente.

**Personalidad:** Exigente, dramático y apasionado. Grita «¡Servido!» cada vez que remata.  
**Silueta:** Cabeza-manto bulbosa coronada por un gorro de chef enorme, bigote rizado y seis tentáculos que sostienen utensilios en abanico.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■□□□□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■■■□□□□ | ■■■■■■■■□□ |

Andar 0.85 · Correr 1.5 · Dash 1.6 · Aire 0.92 (acel. 0.05) · Gravedad 0.105 · Caída 1.65/2.6 · Saltos 2 · Salto 3.2/1.4 · Jumpsquat 4f · Tracción 0.09

**Pasiva — Aceite Hirviendo:** Algunos ataques dejan charcos de aceite (máx. 3, 8 s). Los rivales resbalan en ellos (sin tracción) y sus ataques de fuego los incendian.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Cucharón** — Golpe con el cucharón. | 4 | 2 | 12 | 18 | 2.5 | 70° | 20 | 25 | — |  |
| Jab 2 | **Batidora** — Batidor en remolino, multigolpe. | 4 | 10 | 14 | 28 | 0.8 | 80° | 10 | 10 | — | multihit |
| Jab 3 | **¡Servido!** — Sartenazo final que lanza. | 6 | 3 | 20 | 29 | 5 | 45° | 55 | 75 | — |  |
| Tilt lateral | **Rodillo** — Barrido largo con el rodillo. | 8 | 4 | 20 | 32 | 9 | 40° | 35 | 85 | — |  |
| Tilt arriba | **Salto de Sartén** — Voltea la sartén por encima. | 7 | 5 | 18 | 30 | 8 | 90° | 40 | 85 | — |  |
| Tilt abajo | **Derrame** — Barrido de tentáculo que deja un charco de aceite. | 7 | 4 | 18 | 29 | 6 | 30° | 40 | 50 | — | trap |
| Ataque en carrera | **Plato del Día** — Se desliza con una bandeja por delante. | 9 | 8 | 22 | 39 | 8 | 55° | 55 | 65 | — |  |
| Smash lateral | **Gran Sartenazo** — Sartén de hierro fundido a dos tentáculos. | 16 | 4 | 34 | 54 | 17 | 40° | 40 | 100 | — | charge |
| Smash arriba | **Flambeado** — Llamarada de cocina hacia arriba. | 13 | 8 | 30 | 51 | 15 | 90° | 35 | 95 | — | charge |
| Smash abajo | **Seis Fogones** — Los seis tentáculos golpean el suelo en círculo. | 12 | 8 | 32 | 52 | 14 | 30° | 40 | 90 | — | charge, multihit |
| Aéreo neutro | **Remolino de Cocina** — Gira con todos los utensilios. | 6 | 14 | 20 | 40 | 9 | auto | 25 | 85 | 9 | multihit |
| Aéreo delante | **Cuchillada de Espátula** — Espatulazo frontal. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 10 |  |
| Aéreo atrás | **Tenedor Trasero** — Pincha hacia atrás con el tenedor. | 9 | 3 | 22 | 34 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Lanzapanqueques** — Sartén arriba con un panqueque que también golpea. | 7 | 6 | 18 | 31 | 8 | 85° | 30 | 92 | 8 |  |
| Aéreo abajo | **Ablandador** — Cae con el rodillo hacia abajo. | 14 | 5 | 28 | 47 | 12 | 270° | 20 | 80 | 15 | spike |
| Especial neutro | **Sopa del Chef** — Lanza un cucharón de sopa hirviendo en arco; deja charco. | 14 | 40 | 22 | 76 | 7 | 60° | 40 | 50 | — | projectile, trap |
| Especial lateral | **Tinta de Calamar** — Escupe un chorro de tinta que ciega la cámara del rival 1 s. | 12 | 12 | 26 | 50 | 4 | 45° | 30 | 30 | — | projectile, status |
| Especial arriba | **Hélice de Tentáculos** — Gira los tentáculos como una hélice y asciende. | 7 | 24 | 26 | 57 | 2 | 80° | 30 | 20 | — | recovery, multihit |
| Especial abajo | **Olla a Presión** — Coloca una olla que explota a los 3 s. | 18 | 180 | 20 | 218 | 14 | 70° | 50 | 85 | — | trap |
| SÚPER | **Menú Degustación** — El escenario se convierte en cocina: el rival es cortado, salteado, flambeado y emplatado en 7 platos. | 6 | 10 | 60 | 76 | 40 | 60° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo de Ocho** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Ventosa** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Al Horno** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **A la Plancha** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Salteado** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Machacado** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Chef Ejecutivo (Común) · Pulpo Coral (Común) · Itamae (Raro) · Cocina Volcánica (Épico) · Estrella Dorada (Legendario) · Kraken Gourmet (Mítico)

**Entrada:** Sale de una cloche de plata gigante que se levanta con vapor.  
**Victoria:** «¡Servido!» / «Un plato… exquisito.» / «¡A la mesa siete!»  
**Derrota:** Aplaude con seis tentáculos, de mala gana.

**Voz/SFX:** Chisporroteo de aceite, campanilla de cocina y ventosas. · **Animación:** Cada tentáculo con desfase (overlap) — nunca se mueven todos a la vez. Camina sobre dos tentáculos con ondulación. Los utensilios rebotan con muelle al golpear.

---

### 06 · GLITCH — *Error 404: Gato no Encontrado*

**Arquetipo:** Teletransporte · **Peso:** ligero (80) · **Elemento:** datos · **Paleta:** #17151f #26232f #22f0ff #ff2bd6 #8dff3a #8890a6

> Un gato negro que se coló en un servidor y salió convertido en código. Existe en dos sitios a la vez, pero solo cuando nadie mira.

**Personalidad:** Travieso, sarcástico y aburrido de la realidad. Se ríe con un «nya» comprimido.  
**Silueta:** Gato estilizado con orejas puntiagudas, visor holográfico en franja y una cola larga en tres segmentos con punta luminosa.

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

**Skins:** Gato Negro (Común) · Terminal Ámbar (Común) · Hacker (Raro) · Virus (Épico) · Gato de la Suerte (Legendario) · Singularidad Felina (Mítico)

**Entrada:** Se carga con una barra de progreso que se atasca en el 99 % y salta al 100 %.  
**Victoria:** «GG EZ. Nya.» / «Has sido desconectado.» / «¿Has probado a apagarlo y encenderlo?»  
**Derrota:** Aplaude en bucle, como un GIF.

**Voz/SFX:** Bitcrush, ruido de módem y bips de 8 bits. · **Animación:** Animación «a saltos»: algunas poses se mantienen 2 frames y saltan (stepped) para sentirse digital. Los teletransportes dejan 2-3 fantasmas pixelados. La cola es lo único con física suave.

---

### 07 · BAJO — *DJ de las Profundidades*

**Arquetipo:** Ondas de sonido · **Peso:** medio (92) · **Elemento:** sonido · **Paleta:** #ff9ec7 #ffe2ee #2b2350 #2bf5ff #ff3db8 #ffe14a

> Ajolote DJ residente de la Discoteca Abisal. Sus branquias son un ecualizador vivo y su mochila, dos altavoces que hacen temblar el fondo del lago.

**Personalidad:** Relajado, positivo y obsesionado con el ritmo. Todo lo convierte en un baile.  
**Silueta:** Cabeza ancha y plana con seis branquias-ecualizador, sonrisa enorme, mochila de dos altavoces y cola gruesa con aleta.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■□□□ |

Andar 0.95 · Correr 1.65 · Dash 1.7 · Aire 0.98 (acel. 0.06) · Gravedad 0.11 · Caída 1.7/2.7 · Saltos 2 · Salto 3.3/1.45 · Jumpsquat 4f · Tracción 0.1

**Pasiva — Al Ritmo:** Suena un metrónomo a 120 BPM (las branquias parpadean). Atacar en el pulso (±4 frames) da +15 % de daño y deja una nota que se acumula: con 4 notas, el siguiente especial es doble.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Scratch** — Golpe con la palma como quien rasca un vinilo. | 3 | 2 | 12 | 17 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Rewind** — Rasca hacia atrás. | 3 | 2 | 12 | 17 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 3 | **Drop** — Onda de bajo frontal. | 6 | 4 | 20 | 30 | 5 | 40° | 55 | 72 | — |  |
| Tilt lateral | **Bajo Profundo** — Patada con onda de graves. | 7 | 4 | 18 | 29 | 9 | 38° | 35 | 85 | — |  |
| Tilt arriba | **Hi-Hat** — Palmada por encima con chispas. | 5 | 5 | 15 | 25 | 7 | 92° | 35 | 88 | — |  |
| Tilt abajo | **Bombo** — Golpe de cola al suelo que hace vibrar. | 6 | 3 | 16 | 25 | 6 | 70° | 45 | 55 | — |  |
| Ataque en carrera | **Moonwalk Inverso** — Se desliza bailando con el hombro por delante. | 8 | 8 | 22 | 38 | 8 | 50° | 55 | 70 | — |  |
| Smash lateral | **Subwoofer** — Los altavoces giran al frente y escupen una onda brutal. | 15 | 5 | 32 | 52 | 16 | auto | 40 | 98 | — | charge |
| Smash arriba | **Fuegos de Escenario** — Columnas de luz y sonido hacia arriba. | 12 | 8 | 30 | 50 | 15 | 90° | 30 | 96 | — | charge, multihit |
| Smash abajo | **Breakbeat** — Gira sobre la cabeza con ondas a ambos lados. | 11 | 8 | 30 | 49 | 14 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Vinilo** — Gira como un disco. | 5 | 12 | 18 | 35 | 8 | auto | 25 | 85 | 8 |  |
| Aéreo delante | **Crossfader** — Barrido frontal con la mano. | 7 | 4 | 18 | 29 | 9 | 45° | 30 | 88 | 8 |  |
| Aéreo atrás | **Coletazo** — Cola gruesa hacia atrás. | 8 | 3 | 20 | 31 | 12 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Branquias Láser** — Las branquias disparan un pulso hacia arriba. | 6 | 5 | 18 | 29 | 8 | 85° | 30 | 92 | 7 |  |
| Aéreo abajo | **Bass Drop** — Cae con una onda sónica hacia abajo; meteórico. | 13 | 5 | 26 | 44 | 11 | 275° | 25 | 80 | 14 | spike |
| Especial neutro | **Onda Sónica** — Dispara un anillo de sonido que crece con la distancia. | 12 | 40 | 22 | 74 | 7 | 45° | 40 | 55 | — | projectile |
| Especial lateral | **Muro de Altavoces** — Planta un altavoz que emite pulsos 4 s. | 16 | 240 | 22 | 278 | 3 | 60° | 40 | 30 | — | trap |
| Especial arriba | **Cohete de Graves** — Los altavoces apuntan al suelo y lo impulsan con una onda. | 8 | 16 | 26 | 50 | 8 | 80° | 50 | 60 | — | recovery |
| Especial abajo | **Cambio de Pista** — Cambia el BPM (90/120/150): más rápido, menos daño por nota. | 10 | 1 | 16 | 27 | 0 | 0° | 0 | 0 | — | utility |
| SÚPER | **Fiesta Final** — Bajo pincha en una cabina gigante; el escenario se convierte en discoteca y cada beat es una explosión. | 8 | 80 | 50 | 138 | 36 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo de Pista** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Beat** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Pase de Baile** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Giro Vuelta** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Al Escenario** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Mosh Pit** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** DJ Rosa (Común) · Leucístico (Común) · Disco 78 (Raro) · Lo-Fi Lluvioso (Épico) · Disco de Oro (Legendario) · Frecuencia Cósmica (Mítico)

**Entrada:** Cae de techo sobre una plataforma con focos, hace scratch y suena un drop.  
**Victoria:** «¡Eso es lo que yo llamo un DROP!» / «Gracias, ¡buenas noches, abismo!» / «¡Otra! ¡Otra!»  
**Derrota:** Aplaude al ritmo, sin perder el compás.

**Voz/SFX:** Scratches, bombos, efectos de filtro y burbujas. · **Animación:** Todo sincronizado al BPM: el idle rebota al pulso, los ataques acaban en el beat. Cabeceo constante. Las branquias se animan como barras de ecualizador (escala, no rotación).

---

### 08 · MAREJADA — *Capitán del Arrecife*

**Arquetipo:** Pesado de alcance · **Peso:** pesado (118) · **Elemento:** agua · **Paleta:** #5d7b96 #e6edf2 #ff6b4a #e9dcc0 #ffc93d #4a4e58

> Tiburón martillo capitán de un galeón hundido. Lleva una armadura de coral que le creció encima en cien años de naufragio y un ancla atada a una cadena.

**Personalidad:** Bravucón, leal a su tripulación y supersticioso. Canta saloma mientras pelea.  
**Silueta:** Cabeza en martillo inconfundible con ojos en los extremos, aleta dorsal atravesando una capa-vela remendada y un ancla gigante con cadena.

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

**Skins:** Capitán (Común) · Tiburón Tigre (Común) · Almirante (Raro) · Galeón Fantasma (Épico) · Tesoro Maldito (Legendario) · Leviatán (Mítico)

**Entrada:** Llega en una barca de remos que naufraga a sus pies; él sale caminando del agua.  
**Victoria:** «¡Al fondo con todos!» / «¡Ron para la tripulación!» / «El mar siempre se lo cobra.»  
**Derrota:** Aplaude con un golpe de ancla en el suelo.

**Voz/SFX:** Cadenas, crujir de madera, olas y campana de barco. · **Animación:** Peso y balanceo marinero: camina con la pata de palo cojeando. El ancla tiene inercia enorme (la anticipación de los smash es el ancla tomando vuelo). La vela ondea siempre.

---

### 09 · MORILLA — *Bruja del Sotobosque*

**Arquetipo:** Estados alterados · **Peso:** ligero (82) · **Elemento:** esporas · **Paleta:** #8e3fd6 #f6e8ff #ffe6d1 #5f9b3a #6bff8a #ff5fd2

> Seta bruja que nació en un círculo de hadas. Destila pociones con rocío y esporas; algunas curan, otras convierten a sus rivales en rana (por unos segundos).

**Personalidad:** Misteriosa, cotilla y muy despistada con las etiquetas de sus pociones. Se ríe con un «jijiji» húmedo.  
**Silueta:** Sombrero-seta enorme y caído en punta, cuerpo pequeño envuelto en túnica de musgo y un caldero colgando.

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

**Skins:** Amanita Púrpura (Común) · Matamoscas (Común) · Boticaria (Raro) · Bioluminiscente (Épico) · Trufa Dorada (Legendario) · Reina del Micelio (Mítico)

**Entrada:** Brota del suelo como una seta, se sacude la tierra y se ajusta el sombrero.  
**Victoria:** «Jijiji… ¿quién quiere probar otra?» / «La etiqueta decía «tónico».» / «El bosque siempre gana.»  
**Derrota:** Aplaude y una seta le brota en la cabeza.

**Voz/SFX:** Burbujeo de caldero, «plop» de setas y cristal tintineante. · **Animación:** Flota muy poco (la túnica roza el suelo). El sombrero tiene un retraso enorme y la punta se dobla. Todo con aire de cuento: arcos amplios, poses teatrales de bruja.

---

### 10 · PRISMA — *El Gran Ilusionista*

**Arquetipo:** Ilusiones · **Peso:** medio (90) · **Elemento:** prisma · **Paleta:** #ff5a5a #ffd04a #4ae07a #4aa8ff #b04aff #1c1a2b

> Camaleón mago cuyas escamas son cristales que descomponen la luz. Su número estrella: desaparecer en mitad de un combate… y reaparecer detrás de ti.

**Personalidad:** Elegante, vanidoso y teatral. Hace una reverencia con la chistera ante cada aplauso, incluso los que no existen.  
**Silueta:** Camaleón erguido con chistera alta, ojos de torreta que miran cada uno a un lado, cola en espiral y varita.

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

**Skins:** Ilusionista (Común) · Cine Mudo (Común) · Maestro de Pista (Raro) · Laberinto de Espejos (Épico) · Gran Gala (Legendario) · Quimera Prismática (Mítico)

**Entrada:** La chistera cae del cielo, rebota… y Prisma sale de ella.  
**Victoria:** «¡Y para mi próximo truco…!» / «Gracias, gracias, sois un público maravilloso.» / «¿Dónde está? Exacto.»  
**Derrota:** Aplaude y desaparece de vergüenza en una nube de humo.

**Voz/SFX:** Redobles, «tachán» de metales, cristales y confeti. · **Animación:** Movimientos de mago de escenario: manos abiertas, pausas dramáticas antes del truco (hold de 4-6 frames). Cada ojo se anima por separado. Las transiciones de invisibilidad usan un dithering arcoíris.

---

### 11 · RODABLO — *El Pleno Perfecto*

**Arquetipo:** Embestidas · **Peso:** pesado (112) · **Elemento:** impacto · **Paleta:** #2a5bd7 #5b8cff #e0ab8a #b98a6e #ffb02e #ff4a5a

> Armadillo campeón de la liga de bolos subterránea. Su caparazón es una bola de bolos de competición con gemas de ámbar incrustadas. Nunca ha fallado un pleno… ni un placaje.

**Personalidad:** Bonachón, competitivo y supersticioso con su toalla de la suerte. Habla de sí mismo en tercera persona.  
**Silueta:** Bola azul brillante con tres agujeros como espalda, hocico largo con orejas grandes, cinta en la frente y zapatillas de bolos bicolores.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■□□□□□□ | ■■■■■□□□□□ | ■■■■□□□□□□ |

Andar 0.85 · Correr 1.75 · Dash 1.85 · Aire 0.9 (acel. 0.05) · Gravedad 0.12 · Caída 1.9/2.9 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.09

**Pasiva — Caparazón de Competición:** Mientras rueda (especial lateral, ataque en carrera o roll) bloquea todos los proyectiles frontales. Encadenar 3 golpes rodando da un «Pleno»: +10 % al siguiente ataque.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Zarpa** — Zarpazo corto. | 4 | 2 | 13 | 19 | 3 | 75° | 20 | 28 | — |  |
| Jab 2 | **Hocicazo** — Golpe con el hocico. | 4 | 2 | 14 | 20 | 3 | 75° | 20 | 28 | — |  |
| Jab 3 | **Bolazo** — Se hace bola un instante y embiste. | 7 | 4 | 22 | 33 | 6 | 40° | 55 | 80 | — |  |
| Tilt lateral | **Lanzamiento** — Gesto de lanzar una bola: golpe bajo de largo recorrido. | 9 | 4 | 20 | 33 | 10 | 35° | 40 | 85 | — |  |
| Tilt arriba | **Orejas Arriba** — Sacudida de orejas y caparazón hacia arriba. | 7 | 5 | 18 | 30 | 9 | 92° | 40 | 92 | — |  |
| Tilt abajo | **Bolo Bajo** — Coletazo a ras de suelo. | 6 | 3 | 16 | 25 | 7 | 70° | 45 | 55 | — |  |
| Ataque en carrera | **Strike** — Rueda hacia delante como bola: bloquea proyectiles. | 6 | 16 | 24 | 46 | 10 | 45° | 60 | 75 | — | armor-projectile |
| Smash lateral | **Pleno** — Embestida de caparazón con el impulso de todo el cuerpo. | 16 | 5 | 34 | 55 | 19 | 40° | 40 | 98 | — | charge |
| Smash arriba | **Bola al Aire** — Salta como una bola hacia arriba. | 13 | 6 | 32 | 51 | 16 | 88° | 35 | 98 | — | charge |
| Smash abajo | **Bolera** — Gira sobre la espalda golpeando a los dos lados. | 12 | 10 | 32 | 54 | 15 | 30° | 40 | 92 | — | charge, multihit |
| Aéreo neutro | **Bola Aérea** — Se enrosca en el aire. Hitbox enorme. | 6 | 14 | 20 | 40 | 9 | auto | 25 | 88 | 8 |  |
| Aéreo delante | **Garras** — Zarpazo aéreo doble. | 8 | 6 | 20 | 34 | 10 | 45° | 30 | 88 | 10 |  |
| Aéreo atrás | **Colaplazo** — Cola blindada hacia atrás. | 9 | 3 | 22 | 34 | 13 | auto | 25 | 98 | 10 |  |
| Aéreo arriba | **Voltereta** — Voltereta con el caparazón arriba. | 7 | 6 | 20 | 33 | 10 | 85° | 30 | 95 | 9 |  |
| Aéreo abajo | **Bola de Demolición** — Cae como una bola de bolos. | 12 | 20 | 28 | 60 | 13 | 270° | 25 | 80 | 18 | spike |
| Especial neutro | **Bolo Bomba** — Lanza un bolo que rueda y explota al tocar algo. | 16 | 60 | 24 | 100 | 9 | 50° | 45 | 65 | — | projectile |
| Especial lateral | **Rodada Cargada** — Carga girando en el sitio y sale disparado. Dirigible, bloquea proyectiles. | 10 | 40 | 26 | 76 | 13 | 40° | 55 | 80 | — | charge, armor-projectile |
| Especial arriba | **Rebote de Pista** — Rebota hacia arriba enroscado tres veces. | 6 | 24 | 28 | 58 | 8 | 80° | 45 | 55 | — | recovery, multihit |
| Especial abajo | **Bolos en Pie** — Coloca tres bolos que bloquean y caen sobre quien los golpee. | 18 | 240 | 20 | 278 | 7 | 60° | 40 | 50 | — | trap |
| SÚPER | **Pleno Galáctico** — El escenario se convierte en una pista de bolos interminable; Rodablo rueda a velocidad cósmica y el rival vuela con los diez bolos. | 8 | 30 | 60 | 98 | 38 | 45° | 90 | 85 | — | super, cinematic |
| Agarre | **Abrazo de Bola** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Hocicazo** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Lanzamiento Perfecto** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Efecto** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Bola Alta** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Al Canal** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Bola Azul (Común) · Rubí (Común) · Liga del 75 (Raro) · Bola de Lava (Épico) · Bola de Oro 300 (Legendario) · Planetoide (Mítico)

**Entrada:** Entra rodando por una pista de bolos y derriba diez bolos al frenar.  
**Victoria:** «¡Rodablo hace PLENO!» / «Trescientos puntos. Como siempre.» / «Que alguien me pase la toalla.»  
**Derrota:** Aplaude con resignación deportiva.

**Voz/SFX:** Estruendo de bolos, rodar sobre madera y aplausos de bolera. · **Animación:** Transiciones constantes de bípedo a bola: el enroscado dura 3 frames y se ve como un muelle. Mucho squash al rebotar. Las orejas rebotan con retraso.

---

### 12 · TRUENA — *Dragona de la Tormenta*

**Arquetipo:** Aérea · **Peso:** medio (88) · **Elemento:** rayo · **Paleta:** #eef2fa #5f6f9c #3b4460 #ffe94a #7cf3ff #8fa0c8

> Dragona serpiente nacida dentro de una tormenta de verano. Cuando se enfada llueve; cuando se ríe, caen rayos. Odia el suelo: dice que es «demasiado plano».

**Personalidad:** Orgullosa, juguetona y caprichosa como el tiempo. Cambia de humor de golpe.  
**Silueta:** Cuerpo de nube en forma de S flotando, cabeza de dragón con cuernos de rayo en zigzag, bigotes larguísimos y cola que termina en relámpago.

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

**Skins:** Tormenta de Verano (Común) · Atardecer (Común) · Monzón (Raro) · Ventisca (Épico) · Sol Tras la Lluvia (Legendario) · Diosa del Tifón (Mítico)

**Entrada:** Cae un rayo en el centro; de la nube de humo emerge Truena enroscándose.  
**Victoria:** «¿Ves? Nunca toques el suelo.» / «Hoy: soleado. Para mí.» / «¡Ja! ¡Truenos y centellas!»  
**Derrota:** Aplaude con los bigotes chisporroteando de rabia.

**Voz/SFX:** Truenos lejanos, chispazos y viento. · **Animación:** Movimiento continuo en onda sinusoidal por los segmentos (cada uno con desfase). Nunca está quieta. Los ataques son látigos: el cuerpo transmite la energía de la cabeza a la cola.

---

### 13 · NÉBULO — *El Astrónomo de Medianoche*

**Arquetipo:** Gravedad · **Peso:** medio (94) · **Elemento:** gravedad · **Paleta:** #2c2a72 #d9ccff #ffc04a #ffcf5a #7a2fae #c04aa8

> Búho sabio que cartografió todas las estrellas del cielo… y luego inventó unas cuantas. Su capa es un trozo de galaxia que tomó prestado y nunca devolvió.

**Personalidad:** Erudito, pausado y con un humor muy seco. Corrige la pronunciación de sus rivales.  
**Silueta:** Esfera de plumas índigo con disco facial claro, dos penachos-oreja, monóculo dorado, capa de galaxia hasta el suelo y un telescopio bajo el ala.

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

**Skins:** Medianoche (Común) · Búho Nival (Común) · Catedrático (Raro) · Erupción Solar (Épico) · Astrolabio de Oro (Legendario) · Arquitecto del Cosmos (Mítico)

**Entrada:** Una estrella fugaz cae, se abre como un pétalo de luz y Nébulo se ajusta el monóculo.  
**Victoria:** «Elemental, mi querido rival.» / «Según mis cálculos… gané.» / «Las estrellas ya lo sabían.»  
**Derrota:** Aplaude con dos toques secos de ala, ajustándose el monóculo.

**Voz/SFX:** Campanas de cristal, mecanismos de relojería y zumbidos cósmicos. · **Animación:** Movimientos económicos y precisos. La cabeza gira hasta 180° (¡búho!) en la mirada. La capa flota como si no hubiera gravedad. Las estrellas orbitan siempre.

---

### 14 · ABISAL — *El Farol de las Profundidades*

**Arquetipo:** Escurridizo · **Peso:** pluma (70) · **Elemento:** bioluminiscencia · **Paleta:** #7fe9ff #b388ff #ff7ad9 #d2a8ff #fff2a0 #2b2f6e

> Una medusa fantasma que guía a los barcos perdidos… hacia el fondo. Es tan translúcida que a veces ni ella sabe si está ahí.

**Personalidad:** Tímida, curiosa y un poco espeluznante sin querer. Ríe en burbujas.  
**Silueta:** Campana translúcida flotante con un núcleo rosa brillando dentro, volantes ondulantes y tentáculos larguísimos con faroles.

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

**Skins:** Farol (Común) · Medusa Ámbar (Común) · Velero Fantasma (Raro) · Carabela Tóxica (Épico) · Perla Dorada (Legendario) · Medusa Inmortal (Mítico)

**Entrada:** Sube flotando desde abajo de la pantalla con su farol encendido.  
**Victoria:** «Blub… gané… creo.» / «Sigue la luz…» / «El fondo es muy acogedor.»  
**Derrota:** Aplaude con dos tentáculos, que hacen un «plic» húmedo.

**Voz/SFX:** Burbujas, ecos submarinos y campanillas de vidrio. · **Animación:** Todo en ciclos de pulso: la campana se contrae (anticipación) y se expande (acción) en cada ataque. Los tentáculos con retraso largo y ondas. Nunca toca el suelo.

---

### 15 · SCARABEO — *Guardián del Sol Naciente*

**Arquetipo:** Defensivo · **Peso:** pesado (115) · **Elemento:** sol · **Paleta:** #e6b422 #2fbf71 #1f8f8a #2346a8 #ffa31a #f3e7c8

> Escarabajo sagrado que empuja el sol cada mañana por el cielo del desierto. Lleva tres mil años en el puesto sin un solo día libre y defiende el Templo del Sol con lanza y escudo.

**Personalidad:** Estoico, ceremonioso y paciente. Nunca ataca primero; siempre golpea último.  
**Silueta:** Caparazón dorado iridiscente con cuerno, cuatro brazos (lanza, escudo y dos libres) y un disco solar flotando tras la cabeza.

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

**Skins:** Guardián (Común) · Jade (Común) · Faraón (Raro) · Guardián Lunar (Épico) · Tesoro de la Tumba (Legendario) · Avatar de Ra (Mítico)

**Entrada:** El sol sale detrás del escenario y su silueta aparece empujándolo.  
**Victoria:** «El sol sale para todos. Hoy, para mí.» / «Paciencia: tres mil años de práctica.» / «El templo sigue en pie.»  
**Derrota:** Aplaude con los cuatro brazos, solemne.

**Voz/SFX:** Gongs, arena que corre y zumbido solar. · **Animación:** Movimientos rituales, simétricos y pesados. Los cuatro brazos nunca se mueven igual: los inferiores acompañan con retraso. El disco solar gira despacio siempre.

---

### 16 · GLASEADO — *Caballero de la Gelatina*

**Arquetipo:** Rebotes · **Peso:** medio (100) · **Elemento:** azúcar · **Paleta:** #ff3b5c #ff8fc8 #d9a05b #ff2a4a #f2c57a #5fd3ff

> Un cubo de gelatina de fresa que juró defender la Pastelería Colosal. Su casco es un dónut glaseado y su lanza, un bastón de caramelo afilado. Tiembla de valentía.

**Personalidad:** Valiente, cursi y caballeroso hasta el ridículo. Recita votos de caballería con la boca llena.  
**Silueta:** Cubo translúcido rojo con trozos de fruta dentro, dónut rosa con virutas por casco, lanza de caramelo en espiral y escudo de galleta.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■□□□□ | ■■■■■□□□□□ | ■■■■■■■□□□ | ■■■■■■■□□□ | ■■■■■■■□□□ | ■■■■□□□□□□ |

Andar 0.95 · Correr 1.6 · Dash 1.65 · Aire 1 (acel. 0.06) · Gravedad 0.115 · Caída 1.75/2.7 · Saltos 2 · Salto 3.4/1.5 · Jumpsquat 4f · Tracción 0.08

**Pasiva — Cuerpo Elástico:** Rebota en suelos y paredes cuando sale despedido (tech automático suave) y recibe un 12 % menos de knockback. Al rebotar puede actuar 6 frames antes.

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Bamboleo** — Golpe de cuerpo gelatinoso. | 4 | 2 | 12 | 18 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 2 | **Contra-Bamboleo** — Rebote hacia el otro lado. | 4 | 2 | 13 | 19 | 2.5 | 75° | 20 | 25 | — |  |
| Jab 3 | **Lanzada Dulce** — Estocada de caramelo. | 6 | 3 | 20 | 29 | 5 | 40° | 55 | 72 | — |  |
| Tilt lateral | **Estocada de Caramelo** — Estocada larga con punta fuerte. | 9 | 3 | 20 | 32 | 10 | 38° | 35 | 88 | — |  |
| Tilt arriba | **Fuente de Virutas** — El casco dispara virutas hacia arriba. | 6 | 6 | 16 | 28 | 7 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Charco Rosa** — Se aplasta y golpea con la base. | 6 | 3 | 16 | 25 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Justa** — Carga de caballero con la lanza. | 10 | 8 | 24 | 42 | 10 | 40° | 60 | 75 | — |  |
| Smash lateral | **Lanzazo de Azúcar** — Gran estocada con el cuerpo estirado como muelle. | 16 | 4 | 32 | 52 | 17 | auto | 40 | 98 | — | charge |
| Smash arriba | **Tarta Volcánica** — Salta como un muelle con la lanza arriba. | 12 | 6 | 30 | 48 | 15 | 88° | 35 | 98 | — | charge |
| Smash abajo | **Temblor de Gelatina** — Se aplasta y la onda sale a ambos lados. | 11 | 4 | 30 | 45 | 13 | 30° | 40 | 90 | — | charge |
| Aéreo neutro | **Rebote Total** — Se infla como un balón. | 5 | 8 | 18 | 31 | 8 | auto | 25 | 85 | 7 |  |
| Aéreo delante | **Lanza Aérea** — Estocada en el aire. | 8 | 4 | 20 | 32 | 10 | 45° | 30 | 90 | 9 |  |
| Aéreo atrás | **Galleta Trasera** — Escudo de galleta hacia atrás. | 8 | 3 | 20 | 31 | 11 | auto | 25 | 96 | 9 |  |
| Aéreo arriba | **Donut Giratorio** — El casco-dónut gira como una sierra. | 6 | 8 | 18 | 32 | 8 | 85° | 30 | 92 | 7 | multihit |
| Aéreo abajo | **Flan Caído** — Cae plano como un flan; rebota si acierta. | 12 | 8 | 24 | 44 | 11 | 270° | 20 | 75 | 12 | spike, bounce |
| Especial neutro | **Lluvia de Virutas** — Dispara virutas de colores que rebotan. | 12 | 40 | 20 | 72 | 2 | 50° | 20 | 25 | — | projectile, multihit |
| Especial lateral | **Carga del Pastel** — Rebota en horizontal como una pelota de goma; dirigible. | 12 | 30 | 26 | 68 | 11 | 45° | 55 | 70 | — | bounce |
| Especial arriba | **Muelle de Gelatina** — Se comprime y sale disparado hacia arriba. | 8 | 10 | 26 | 44 | 9 | 85° | 50 | 60 | — | recovery |
| Especial abajo | **Escudo de Galleta** — Planta la galleta como muro: bloquea proyectiles y hace rebotar. | 12 | 180 | 20 | 212 | 0 | 0° | 0 | 0 | — | wall |
| SÚPER | **Banquete Real** — Aparece una tarta gigante; Glaseado salta desde lo alto con la lanza y la tarta explota en nata y virutas. | 8 | 30 | 60 | 98 | 37 | 70° | 90 | 85 | — | super, cinematic |
| Agarre | **Atrapar en Gelatina** — Agarre estándar. | 7 | 2 | 30 | 39 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Ñam** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.3 | auto | 30 | 0 | — |  |
| Lanz. delante | **Rebote** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 8 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Revés Dulce** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 10 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Cereza del Pastel** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Aplastado** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6 | 75° | 70 | 40 | — |  |

**Skins:** Fresa (Común) · Lima-Limón (Común) · Paladín del Merengue (Raro) · Gominola de Cola (Épico) · Postre Real (Legendario) · Gran Pastel Arcoíris (Mítico)

**Entrada:** Cae dentro de un molde de flan, se desmolda temblando y alza la lanza.  
**Victoria:** «¡Por el honor de la Pastelería!» / «Dulce victoria, ¡ja!» / «Un caballero nunca se derrite.»  
**Derrota:** Aplaude temblando de pies a casco.

**Voz/SFX:** Bloops gelatinosos, crujir de galleta y cascabeles de azúcar. · **Animación:** Jiggle constante: todo movimiento rápido deja un temblor amortiguado de 10-15 frames (squash & stretch máximo del roster). Aterriza aplastándose al 60 % y recupera con overshoot.

---

### 17 · UMBRA — *Aullido de la Luna Nueva*

**Arquetipo:** Sigilo · **Peso:** medio (92) · **Elemento:** sombra · **Paleta:** #3a2f66 #5b4b94 #b35cff #e0a8ff #fff2b0 #4a3a78

> Un lobo hecho de humo y sombra que solo existe entre el atardecer y el alba. Las amatistas de su lomo guardan la luz de la luna que robó.

**Personalidad:** Silencioso, orgulloso y protector con los débiles. Solo habla para decir una frase al final.  
**Silueta:** Lobo bípedo encorvado con melena de humo, cristales de amatista en hombros y lomo, cola de humo enorme y una luna creciente en la frente.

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
**Derrota:** Agacha las orejas y da dos palmadas silenciosas.

**Voz/SFX:** Aullidos lejanos, cristal que vibra y humo que sisea. · **Animación:** Movimientos de cazador: pausas largas de acecho y explosiones de 1-2 frames. Postura baja y encorvada. Humo constante en cola y melena; los dashes dejan siluetas de humo.

---

### 18 · TURBO — *El Inventor Imperturbable*

**Arquetipo:** Gadgets · **Peso:** pesado (110) · **Elemento:** mecánico · **Paleta:** #9a6a43 #ff8a1e #ffd83a #aab3c2 #e8343f #2f8fff

> Capibara mecánica del taller del Dojo. Inventa cosas absurdas con latas y tornillos, y nada en el mundo le quita la calma. Su patito Remache nunca se separa de su cabeza.

**Personalidad:** Tranquilo, imperturbable y genial a su manera. Responde a todo con un «vale» y sigue trabajando.  
**Silueta:** Bloque marrón con hocico cuadrado, mono naranja de trabajo, gafas en la frente, patito amarillo en la coronilla, mochila-jetpack de tres latas y llave inglesa gigante.

| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |
|---|---|---|---|---|---|
| ■■■■■■■□□□ | ■■■■□□□□□□ | ■■■■■■■□□□ | ■■■■■■□□□□ | ■■■■■■■■□□ | ■■■■■■□□□□ |

Andar 0.8 · Correr 1.5 · Dash 1.55 · Aire 0.92 (acel. 0.05) · Gravedad 0.11 · Caída 1.75/2.7 · Saltos 2 · Salto 3/1.3 · Jumpsquat 5f · Tracción 0.12

**Pasiva — Depósito de Combustible:** El jetpack tiene una barra de combustible (100). Mantener salto en el aire lo usa para volar (25/s). Se recarga en el suelo (20/s) y al golpear con la llave (+8).

| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|
| Jab 1 | **Llavazo** — Golpe con la llave inglesa. | 5 | 2 | 13 | 20 | 3 | 75° | 25 | 28 | — |  |
| Jab 2 | **Contra-Llave** — Revés con la llave. | 5 | 2 | 14 | 21 | 3 | 75° | 25 | 28 | — |  |
| Jab 3 | **Ajuste Final** — Giro de llave que lanza. | 8 | 3 | 22 | 33 | 6.5 | 40° | 55 | 80 | — |  |
| Tilt lateral | **Brazo Extensible** — Un brazo mecánico con muelle golpea lejos. | 10 | 4 | 22 | 36 | 10 | 38° | 40 | 86 | — |  |
| Tilt arriba | **Patito Sorpresa** — Remache hace «cuac» y suelta una onda. | 7 | 5 | 18 | 30 | 8 | 90° | 35 | 90 | — |  |
| Tilt abajo | **Tornillo Suelto** — Lanza un tornillo a ras de suelo. | 8 | 3 | 18 | 29 | 6 | 70° | 40 | 55 | — |  |
| Ataque en carrera | **Turbo-Placaje** — Mini-impulso del jetpack. | 10 | 8 | 26 | 44 | 10 | 45° | 60 | 75 | — |  |
| Smash lateral | **Martillo Neumático** — Un pistón enorme sale del mono. | 18 | 5 | 36 | 59 | 19 | 40° | 40 | 100 | — | charge |
| Smash arriba | **Cohete de Lata** — Una lata sale disparada hacia arriba y explota. | 15 | 8 | 34 | 57 | 17 | 90° | 35 | 98 | — | charge |
| Smash abajo | **Taladro** — Taladra el suelo: chispas a ambos lados. | 14 | 12 | 34 | 60 | 15 | 30° | 40 | 90 | — | charge, multihit |
| Aéreo neutro | **Engranaje** — Gira la llave alrededor. | 7 | 10 | 22 | 39 | 9 | auto | 25 | 86 | 10 |  |
| Aéreo delante | **Llave Aérea** — Llavazo descendente frontal. | 10 | 4 | 24 | 38 | 12 | 45° | 30 | 92 | 12 |  |
| Aéreo atrás | **Escape** — Llamarada del jetpack hacia atrás. | 9 | 6 | 22 | 37 | 12 | auto | 25 | 96 | 11 |  |
| Aéreo arriba | **Hélice** — Saca una hélice del jetpack. | 7 | 10 | 20 | 37 | 9 | 85° | 30 | 92 | 9 | multihit |
| Aéreo abajo | **Yunque de Bolsillo** — Suelta un yunque pequeño hacia abajo. | 14 | 6 | 28 | 48 | 13 | 270° | 20 | 82 | 18 | spike |
| Especial neutro | **Lanzapatitos** — Dispara patitos de goma que rebotan y explotan. | 16 | 60 | 24 | 100 | 7 | 50° | 40 | 55 | — | projectile |
| Especial lateral | **Robot Tostadora** — Suelta un robot que camina hacia el rival y explota. | 20 | 240 | 26 | 286 | 11 | 50° | 45 | 70 | — | minion |
| Especial arriba | **Jetpack** — Vuelo dirigido que gasta combustible; con depósito lleno sube muchísimo. | 6 | 60 | 24 | 90 | 4 | 80° | 30 | 30 | — | recovery |
| Especial abajo | **Torreta Plegable** — Despliega una torreta que dispara tornillos (máx. 1). | 24 | 300 | 24 | 348 | 1.5 | 40° | 10 | 10 | — | turret |
| SÚPER | **Megatrón de Latas** — Turbo se monta en un robot gigante hecho de latas y chatarra y aplasta el escenario con un puñetazo-cohete. | 10 | 40 | 70 | 120 | 40 | 45° | 100 | 85 | — | super, cinematic |
| Agarre | **Pinza Mecánica** — Agarre estándar. | 8 | 2 | 30 | 40 | 0 | 0° | 0 | 0 | — | grab |
| Golpe agarrado | **Ajuste** — Golpe rápido al agarrado. | 1 | 1 | 6 | 8 | 1.5 | auto | 30 | 0 | — |  |
| Lanz. delante | **Catapulta** — Lanzamiento hacia delante. | 12 | 1 | 18 | 31 | 9 | 45° | 55 | 70 | — |  |
| Lanz. atrás | **Tuerca Inversa** — Lanzamiento hacia atrás, el que más mata. | 14 | 1 | 20 | 35 | 11.2 | 135° | 60 | 78 | — |  |
| Lanz. arriba | **Despegue** — Lanzamiento vertical para malabares. | 12 | 1 | 22 | 35 | 7.8 | 90° | 65 | 72 | — |  |
| Lanz. abajo | **Prensa** — Lanzamiento al suelo para iniciar combos. | 16 | 1 | 18 | 35 | 6.7 | 75° | 70 | 40 | — |  |

**Skins:** Mono de Taller (Común) · Turno de Noche (Común) · Ingeniera Espacial (Raro) · Vapor y Latón (Épico) · Patente de Oro (Legendario) · Capi-Mecha Omega (Mítico)

**Entrada:** Baja lentamente con el jetpack chisporroteando, aterriza y dice «vale».  
**Victoria:** «Vale.» / «Funcionó. Más o menos.» / «Remache, apunta esto.»  
**Derrota:** Aplaude despacio; el patito aplaude más fuerte.

**Voz/SFX:** Llaves, resortes, «cuac» de goma y motores de lata. · **Animación:** Calma absoluta en reposo (casi inmóvil, parpadeo lento). Los gadgets se despliegan con resortes y overshoot exagerado. El patito tiene muelle y reacciona a todo con retraso.

---

### 19 · RAÍZ — *Maestro del Bonsái Eterno*

**Arquetipo:** Contraataques · **Peso:** pesado (120) · **Elemento:** naturaleza · **Paleta:** #8fb46a #5b3f2a #ffa8c8 #f1e6d0 #c23b3b #8a6440

> Tortuga maestra de quinientos años que dirige el Dojo del Bonsái. Sobre su caparazón crece un cerezo que florece cada vez que alguien aprende algo. Este año ha florecido poco.

**Personalidad:** Sabio, paciente y con un humor de abuelo socarrón. Se duerme a mitad de frase… y despierta contraatacando.  
**Silueta:** Caparazón enorme con un bonsái en flor encima, cuerpo encorvado con gi y fajín rojo, cejas blancas larguísimas y barba de raíces colgante; bastón nudoso.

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

**Entrada:** Ya estaba allí, sentado meditando; abre un ojo y se levanta crujiendo.  
**Victoria:** «La paciencia es la raíz de la victoria.» / «Ah… ¿ya ha terminado? Me he dormido.» / «Vuelve cuando florezcas.»  
**Derrota:** Aplaude con calma y una sonrisa: hay algo que aprender.

**Voz/SFX:** Campanas de templo, madera hueca y viento entre hojas. · **Animación:** Lento y encorvado en todo salvo en el contraataque, que es instantáneo (1 frame de transición). La barba de raíces y el bonsái se mecen con muelle. Camina apoyándose en el bastón.

---

### 20 · KOMETA — *La Estela Imparable*

**Arquetipo:** Velocista · **Peso:** pluma (68) · **Elemento:** polvo estelar · **Paleta:** #d8c4ff #eef0fa #2fe0ff #ff3d9a #ff3b4e #fff07a

> Una coneja piloto que bajó de una lluvia de estrellas con unas botas cohete robadas. Nadie la ha visto llegar segunda… porque nadie la ha visto.

**Personalidad:** Impaciente, chulita y encantadora. Nunca está quieta: rebota, mira el reloj y se ríe de todo.  
**Silueta:** Cabeza enorme con dos orejas larguísimas que dejan estela, cuerpo pequeño y botas cohete gigantes.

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

**Skins:** Piloto Estelar (Común) · Menta Fresca (Común) · Rally Retro (Raro) · Aurora (Épico) · Trofeo Dorado (Legendario) · Singularidad (Mítico)

**Entrada:** Cae del cielo como un meteorito, derrapa y se sopla el polvo de las botas.  
**Victoria:** «¿Ya? ¡Si ni había calentado!» / «Récord de vuelta. Otra vez.» / «¡Pídeme un autógrafo… si me alcanzas!»  
**Derrota:** Aplaude con desgana mirando su reloj.

**Voz/SFX:** Silbidos de cohete, campanitas estelares y derrapes. · **Animación:** Todo es rebote y anticipación mínima: arranca en 2-3 frames, frena derrapando con chispas, las orejas siempre van con retraso (follow-through exagerado). Corre inclinada al 30° con los brazos hacia atrás estilo ninja.

<!-- ROSTER:END -->
