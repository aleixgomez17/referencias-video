# BLOKAZO! — Biblia de Arte

> Objetivo: que cada personaje parezca una **figura de vinilo de colección construida con vóxeles**, fotografiada en un estudio con luz de producto. Nunca «Minecraft plano»; siempre «juguete premium».
> Implementación de referencia: `shared/src/voxel/*`, `shared/src/characters/kit.ts`, `client/src/render/*`, `client/src/gallery/stage.ts`.

## 1. Pilares visuales
1. **Silueta primero.** Cada personaje se reconoce en negro puro a 64 px de alto. Una forma dominante (martillo, caparazón, sombrero, alas, cubo…) por personaje.
2. **Cabeza grande, ojos que hablan.** La cara es lo primero que se mira; los ojos son el elemento con más contraste del modelo.
3. **Material = personalidad.** Obsidiana con lava, gelatina translúcida, metal iridiscente, humo, coral… El tipo de material se lee antes que el color.
4. **Color con jerarquía.** 60 % color base, 30 % secundario, 10 % acento (normalmente el que brilla).
5. **Luz de producto.** Clave cálida + rim de color del personaje + oclusión ambiental fuerte en las juntas. Sombras suaves y contacto con el suelo siempre visibles.

## 2. Proporciones chibi
Medidas en vóxeles (1 vóxel = 0,05 u; un personaje medio ≈ 32–40 vóxeles ≈ 1,6–2,0 u).

| Parte | Proporción |
|---|---|
| Cabeza | 35–45 % de la altura total (≈ 2,5 cabezas de alto). Más grande en ligeros, menor en superpesados. |
| Torso | 25–30 %, forma de pera o barril; nunca recto como una caja. |
| Piernas | 20–30 %, cortas y gruesas; pies grandes (zapato = 1,3× ancho de pierna). |
| Manos | Puños grandes (≈ 0,7× el ancho de la cabeza en pesados, 0,45× en ligeros). Las manos expresan. |
| Ojos | 2–4 vóxeles de alto; separación ≥ 1 ojo; a 55–60 % de la altura de la cabeza. |

Pesos visuales: **pluma/ligero** = cabeza 45 %, extremidades finas · **medio** = 40 % · **pesado/superpesado** = 35 %, hombros y puños enormes, cabeza hundida.

## 3. Reglas del vóxel
- **Densidad alta**: 1 vóxel = 0,05 u. Suficiente para dedos, dientes y brillos de ojo; insuficiente para ruido de superficie → los detalles se pintan, no se esculpen.
- **Modelado por SDF**: las formas se construyen con primitivas suaves (`ell`, `rbox` superelipsoide, `tube` cónico, `torus`, `cyl`, `cone`) en modo `add / sub / paint / under`, simetría con `sym`. Nunca bloques sueltos a mano salvo en caras (ojos, boca).
- **Vóxeles pintados**: color por vóxel con «pinceles» deterministas (`P.tones`, `speckle`, `veins`, `stripes`, `scales`, `seam`, `rings`, `dirtBelow`…). Toda superficie grande lleva al menos variación de tono (±8 %) para no verse plástica.
- **Sin píxeles huérfanos**: ningún detalle de 1 vóxel aislado salvo brillos de ojo y chispas.
- **Contorno implícito**: los bordes se separan por AO y por cambio de valor; para piezas finas sobre fondo del mismo valor se usa un borde un 25 % más oscuro (costuras, `INK = #1b1226`, nunca negro puro).
- **Greedy meshing** con AO por vértice (curva `[0.48, 0.66, 0.84, 1.0]`); solo se fusionan caras con mismo material y AO uniforme → las esquinas interiores siempre se oscurecen.
- **Piezas articuladas**: cada parte (pelvis, torso, cabeza, brazos, antebrazos, piernas, accesorios, ojos) es una malla separada con pivote propio. Las juntas se solapan 1–2 vóxeles para que no se abran al rotar.

### 3.1 Materiales (`Kind`)
| Tipo | Emisivo | Metal | Rugosidad | Uso |
|---|---|---|---|---|
| MATTE | 0 | 0 | 0,62 | Piel, tela, pelo. Por defecto. |
| GLOSS | 0 | 0,05 | 0,18 | Vinilo pulido, caramelo, armaduras lacadas, ojos. |
| METAL | 0 | 0,85 | 0,32 | Metales, oro, herramientas. |
| GLASS | 0,05 | 0,1 | 0,12 | Translúcido (gelatina, hielo). Pasada alfa, 62 % opacidad. |
| GLOW | 1,15 | 0 | 0,5 | Ojos brillantes, runas, luces: dispara el bloom suave. |
| HOT | 2,3 | 0 | 0,5 | Lava, plasma, núcleos: bloom fuerte. **Máximo 5 % de la superficie.** |
| GLASSGLOW | 1,0 | 0 | 0,2 | Cristales translúcidos que emiten (medusas, amatistas). |

## 4. Paleta
- Cada personaje tiene **6 colores** en su ficha (`palette`) + un **color de rim** (`rim`) que también tiñe su peana, su estela y su luz de contorno.
- **Saturación alta pero no neón** en superficies grandes (S 55–80 %, L 40–65 %). Los neones (S 90–100 %) solo en emisivos.
- **Sin negro ni blanco puros** en superficies grandes: negro → `#1b1226` / blanco → `#f3f0fa`.
- Contraste de valor entre cara y cuerpo ≥ 20 % de luminancia; ojos ≥ 50 % respecto a la piel.
- Los 20 personajes cubren la rueda de color sin repetir combinación dominante (ver la tabla de paletas en el GDD).

### Paleta de la interfaz
| Token | Valor | Uso |
|---|---|---|
| `--ink` | `#140c26` | Contornos de UI, sombras duras de botones, texto sobre dorado |
| `--panel` / `--panel-hi` | `rgba(22,15,44,.78)` / `rgba(64,46,120,.55)` | Paneles translúcidos sobre la escena |
| `--text` / `--muted` | `#f4efff` / `#b4a9d6` | Texto principal / secundario |
| Dorado acción | `#ffd23a → #ff8a1e` | Botón activo, selección, retrato activo |
| `--accent` | `#ff7a2a` (por defecto; se sustituye por el `rim` del personaje) | Acentos contextuales |
| Rarezas | Común `#b9c2d0` · Raro `#47a7ff` · Épico `#b65cff` · Legendario `#ffc531` · Mítico `#ff4f8b` | Etiquetas y bordes de skins |

## 5. Iluminación (vitrina y combate)
| Luz | Valor de referencia |
|---|---|
| Entorno | `RoomEnvironment` PMREM, intensidad 0,35 (reflejos de producto en GLOSS/METAL) |
| Hemisférica | cielo `#c4ccff`, suelo `#3a2638`, 0,5 |
| Clave | Direccional `#fff0dc`, 2,3, desde arriba-derecha-delante; sombras PCF suaves 2048² |
| Rim | Direccional del color del personaje, 3,2, desde atrás-izquierda-arriba |
| Relleno | Puntual `#8fb0ff`, 3, a contraluz bajo |
| Rim en shader | Fresnel (exp 1,5) limitado a caras orientadas hacia arriba-atrás en espacio mundo; evita «halo» en todos los bordes |

El combate usa el mismo esquema con la clave orientada por el escenario y el rim de cada jugador en su color de equipo cuando hay equipos.

## 6. Post-proceso
Orden (pmndrs `postprocessing`, buffers HalfFloat):
1. **Bloom** mipmap, umbral 1,0, suavizado 0,35, intensidad 0,85, radio 0,6 → solo brilla lo emisivo (HOT/GLOW), nunca la ropa blanca.
2. **Hue/Saturation** +0,12 · **Brillo/Contraste** +0,06.
3. **Tone mapping ACES Filmic**.
4. **Viñeta** suave.
5. **Aberración cromática** a 0 en reposo; pulso de 1–3 px en impactos fuertes (F4).
6. **SMAA** en pasada separada.
7. (F4) **DOF** solo en cinemáticas de súper y pantalla VS.

Niveles de calidad: **Baja** (sin bloom/SMAA, sombras 1024, pixelRatio 1) · **Media** (bloom, sombras 1024) · **Alta** (todo, 2048) · **Ultra** (pixelRatio 2, DOF en menús).

## 7. Escenarios
- **Tres planos**: juego (2,5D, profundidad ±1 u), medio (props con parallax 0,5×), fondo (skybox/pintura con parallax 0,1×).
- El plano de juego tiene **valor medio y saturación baja** para que los personajes resalten. Los colores fuertes se reservan al fondo lejano (desaturado por niebla atmosférica) y a los eventos.
- Bordes de plataforma siempre con **labio claro** (2 vóxeles más claros) para leer dónde agarrarse.
- Eventos peligrosos telegrafiados con **rojo/naranja pulsante** 3 s antes.

## 8. VFX
| Efecto | Regla |
|---|---|
| Chispas de golpe | Forma según elemento del atacante (fuego: brasas; hielo: cristales; sonido: notas…). Tamaño ∝ daño. 2–6 f de vida en la parte «flash», 20–40 f en partículas. |
| Estelas (smears) | En el arma o extremidad activa durante los frames activos; color `trail` del personaje; 6–10 segmentos, alfa decreciente. |
| Polvo | Al aterrizar, dash, giro y frenada. Color del suelo del escenario. |
| Lanzamiento | Estela de humo/estrellas detrás del lanzado, densidad ∝ KB. Al superar KB 120: rayas de velocidad en pantalla. |
| KO | Columna de luz del color del jugador desde el punto de salida + estrella brillante si es KO por arriba. |
| Partículas ambientales | Cada personaje emite su firma desde *sockets* (brasas, nieve, notas, esporas, pétalos, humo…) a baja tasa en reposo. |

Sistema: dos *pools* `Points` (aditivo y alfa) con atlas de sprites dibujado en canvas (soft, square, star, ring, note, petal, spark, puff). Las partículas «cuadradas» refuerzan el estilo vóxel; las «soft» se usan solo para brillo y humo.

## 9. UI y tipografía
- **Display**: *Lilita One* (titulares, nombres, números de %). Siempre con contorno `--ink` de 3–6 px y sombra dura desplazada 4 px abajo → aspecto de pegatina/juguete.
- **Texto**: *Nunito* 700/900 (cuerpo, descripciones). Mínimo 13 px a 720p.
- **Botones**: forma de píldora, borde `--ink` 3 px, brillo interior arriba, sombra dura 4 px. Hover: sube 2 px con *overshoot*; pulsado: baja 3 px.
- **Paneles**: esquinas 22 px, gradiente violeta oscuro, borde 2 px con el color del contexto.
- **Animaciones de UI**: entradas con `outBack` 250–350 ms; nunca lineal.
- **Logo BLOKAZO!**: letras en Lilita One con extrusión de 3 capas (naranja → rojo → tinta), «!» rojo inclinado 8°. En F1 se convierte en logo 3D vóxel animado.
- Iconografía: tipo «pegatina» con contorno grueso; retratos de personaje pre-renderizados (`npm run portraits`) con la cara en primer plano a 3/4.

## 10. Checklist de calidad por personaje (revisión de director de arte)
- [ ] Silueta reconocible en negro a 64 px.
- [ ] Cara legible a 3/4 y de frente; ojos con brillo; expresión acorde a la personalidad.
- [ ] Máximo 3 materiales dominantes; emisivo ≤ 5 % de superficie.
- [ ] Ninguna superficie grande de color plano (variación de tono o patrón).
- [ ] El arma/accesorio principal se ve desde la cámara de combate.
- [ ] Partículas de firma visibles pero no tapan la cara.
- [ ] Se distingue de los otros 19 en la vista «Los 20».
