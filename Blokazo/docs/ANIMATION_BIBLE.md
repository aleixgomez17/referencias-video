# BLOKAZO! — Biblia de Animación y Game Feel

> Regla de oro: **ningún movimiento empieza ni termina en seco.** Todo tiene anticipación, acción, contacto y recuperación, y todo tiene peso.
> Implementación: `client/src/anim/easing.ts`, `client/src/anim/idle.ts`, `client/src/render/rig.ts` (springs), y desde F2 el animador de combate.

## 1. Principios (aplicados a figuras vóxel)
| Principio | Cómo se aplica en Blokazo |
|---|---|
| Anticipación | 2–6 f de «carga» en sentido contrario antes de cada ataque (más en smashes). El *startup* del frame data **es** la anticipación. |
| Acción rápida | Los frames activos se mueven en 1–3 f con *easing* `outExpo`: el ojo solo ve el antes y el después + el smear. |
| Contacto | Hitlag congela ambos personajes; el golpeado se deforma (squash en la dirección del golpe) y vibra. |
| Recuperación | `outBack`/`outElastic` hacia la pose de guardia; el endlag nunca es una pose estática. |
| Squash & stretch | Escala que preserva volumen (`sy · sx · sz ≈ 1`). Aterrizar: 0,8/1,12. Salto: 1,15/0,93. Gelatinas y personajes blandos ×2. |
| Overlap y follow-through | Orejas, colas, capas, barbas, accesorios y armas llevan **muelles** (`SpringDef {k, d, amt, max}`) alimentados por la aceleración del padre. |
| Arcos | Las extremidades rotan sobre pivotes en cadena (hombro→codo, cadera→rodilla): las trayectorias son arcos naturales. |
| Exageración | Poses clave 20–30 % más allá de lo realista; las poses de victoria más todavía. |
| Pose clara | Cada pose clave se lee en silueta; las de ataque muestran el arma lejos del cuerpo. |
| Personalidad | Idle, caminar y victoria únicos por personaje (ver `animNotes` en cada ficha). |

## 2. Curvas (easing)
| Uso | Curva |
|---|---|
| Golpe (activo) | `outExpo` (rápido y frena) |
| Anticipación | `inBack` / `inOutSine` |
| Vuelta a guardia | `outBack(1.7)` |
| Rebote/aterrizaje | `outElastic` amortiguado o `outBounce` en blandos |
| Movimiento de cámara | `damp` exponencial (independiente del framerate), λ 4–6 |
| UI | `outBack` 250–350 ms; *hover* con resorte `cubic-bezier(.3,1.6,.5,1)` |
| Prohibido | Lineal en cualquier cosa visible salvo rotaciones continuas (discos solares, engranajes). |

## 3. Idle (implementado en F0)
El `IdleAnimator` mezcla capas procedurales — ningún personaje está quieto nunca:
1. **Respiración** (`breathRate`, `breath`): torso escala y sube; hombros acompañan con retraso.
2. **Bob** (`bob`) y **sway** (`sway`): balanceo del cuerpo; la cabeza lo sigue con *overlap* (retraso de fase).
3. **Estilo** (`stand / hover / bounce / slither / float`): define el ciclo base (flotar en seno, rebotar con squash, reptar con ondas…).
4. **Loops** propios (`loops[]`): rotaciones/posiciones periódicas por parte (colas, discos, aletas, tentáculos).
5. **Parpadeo** (`blinkEvery`, parte con tag `blink`): 120 ms, a veces doble.
6. **Gestos** (`gestureEvery`, `gesture`): biblioteca compartida (hammerTap, wave, stretch, lookAround, spinTrick, hop, flex, bow, shake, twirl, pulse, glitch, dance, meditate, punchCombo, readStars, stir) con envolvente anticipación→acción→recuperación.
7. **Muelles** secundarios en todas las partes con `spring`.

## 4. Timings de referencia (60 FPS)
| Acción | Frames | Notas |
|---|---|---|
| Jumpsquat | 3–5 | Squash 0,8 → stretch 1,15 en el despegue |
| Aterrizaje | 4 (normal) | Squash 0,8 + polvo; en aéreos se usa su *landing lag* |
| Dash inicial | 8 | Inclinación 15° hacia delante; el pelo/capa va hacia atrás |
| Giro | 6 | Cruzar los brazos sobre el cuerpo en el frame 3 |
| Jab | 2–5 inicio | Brazo vuelve con `outBack` |
| Tilt | 5–10 inicio | |
| Smash | 12–20 inicio (+60 f de carga máx.) | Carga: vibración creciente, destello en f 30 y 60 |
| Aéreos | 4–12 inicio | |
| Especiales | 8–20 inicio | Cada uno con pose firma |
| Súper | Cinemática 120–180 f | Cámara propia, ver §7 |
| Hitlag | 3–15 | `clamp(floor(daño·0,65+3), 3, 15)` |
| Hitstun | `KB · 0,4` | Pose de «tumble» si KB > 80: giro sobre sí mismo |
| Parry | 20 f de castigo al atacante | Destello blanco 3 f + campana |

## 5. Aspecto por tipo de ataque
| Tipo | Lectura visual |
|---|---|
| Golpe rápido (jab) | Smear corto, chispa pequeña, sin shake. |
| Golpe pesado (smash, martillos) | Anticipación larga y exagerada, smear grueso de 8+ segmentos, onda en el suelo, shake de cámara direccional 6–10 px, aberración cromática 2 px, *hitlag* largo. |
| Corte (espadas, garras) | Arco de luz del color `trail`, 3–4 f de vida, afilado en la punta. |
| Proyectil | Estela + destello de salida en el *socket* del arma; impacto con anillo. |
| Agarre | Las manos «abrazan» (antebrazos rotan hacia dentro), el agarrado se aplasta un 10 %. |
| Lanzamiento | El lanzador rota todo el cuerpo (follow-through de 15 f), el lanzado deja estela. |
| Meteoro (spike) | Golpe hacia abajo con estela vertical + anillo de impacto en el suelo si rebota. |
| Contraataque | Pose de guardia + destello de cristal; si activa, *freeze* de 10 f y cámara con *zoom* rápido. |
| Súper | Ver §7. |

## 6. Game feel (sistemas)
- **Hitlag** + **vibración** del golpeado en la dirección del golpe (amplitud ∝ daño).
- **Shake de cámara direccional**: impulso en la dirección del golpe con muelle (no ruido aleatorio). Escalable 0–100 % en accesibilidad.
- **Flash de golpe**: el material del golpeado pasa a blanco 2 f (`uFlash`) y luego a su color de rim 3 f.
- **Squash del golpeado**: 0,85 en la dirección del golpe durante el hitlag.
- **Freeze-frame de KO**: 6 f de pausa global + zoom 5 % hacia el KO cuando es el último stock.
- **Ralentización** en el KO final de la partida: 0,25× durante 45 f.
- **Buffer 6 f**, **coyote 4 f**, **input leniency** de smash 3 f (dirección+ataque no simultáneos).
- **Partículas de contacto** en cada aterrizaje, dash y frenada; huellas en escenarios de nieve/arena.
- **Sonido** sincronizado al frame de contacto (no al de inicio); tono ligeramente aleatorio ±5 % para evitar repetición.

## 7. Súper (cinemática)
1. Frame 0: el ataque inicial conecta → *freeze* 8 f, pantalla al color del personaje, letras con el nombre de la súper entran con `outBack`.
2. f 8–40: cámara dedicada (corte), fondo de partículas del elemento, pose firma del personaje con DOF.
3. f 40–150: secuencia propia (descrita en el `desc` de `super` de cada personaje).
4. Golpe final: hitlag máximo (15 f), shake fuerte, aberración 3 px, ralentización 0,3× durante 20 f, vuelta a la cámara de juego.

## 8. Animaciones únicas por personaje
Cada ficha (`shared/src/characters/<id>.ts`) define `animNotes` con su forma de moverse (ver GDD §9). Requisitos mínimos por personaje en F2–F5:
- Idle, caminar, correr, salto (subida/apex/caída), aterrizaje, agarrado al borde, escudo, esquiva, 26 ataques, recibir golpe (débil/fuerte/tumble), victoria ×3, derrota, entrada.
- Al menos **una** cualidad física única (ej.: Glaseado tiembla, Umbra deja humo, Raíz se apoya en el bastón, Kometa deja post-imágenes, Truena ondula su cuerpo de nube).

## 9. Checklist de revisión (vídeo a 60 FPS, frame a frame)
- [ ] Ninguna pose «T» ni rígida en ningún frame.
- [ ] Hay anticipación visible antes de cada golpe.
- [ ] Partes con muelle se mueven con retraso y se asientan sin temblor infinito.
- [ ] El squash conserva el volumen (no «encoge»).
- [ ] Se lee la diferencia de peso entre un pluma y un superpesado en el mismo salto.
- [ ] El idle no se repite de forma evidente en 10 s (capas con periodos no múltiplos).
