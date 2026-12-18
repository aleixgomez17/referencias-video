# BRINKFALL — Biblia de arte

> Dirección: **héroes estilizados premium**, tono épico y maduro. Referencia de calidad: «¿podría salir esto
> en el tráiler de un juego de lucha de consola?». Si no, se itera.
> **Prohibido**: aspecto vóxel, de cubitos o pixelado en personajes, escenarios o UI; personajes, nombres,
> logos, sonidos o música de otras franquicias.

## 1. Proporciones y silueta
- Cabeza = **1/5 – 1/6** de la altura (`prop.head` 0,15–0,17). Nada de chibi.
- Alturas de 1,8 u (ágiles) a 2,4 u (colosos). Hombros anchos en pesados (`shoulder` 0,13–0,145), cintura marcada en ágiles.
- Cada personaje tiene **una forma dominante** legible en silueta a 120 px: martillo-yunque de Volkan, sombrero de seta de Morilla, alas de Truena, campana de Abisal, disco solar de Scarabeo, calderas de Torque…
- Asimetría deliberada (hombrera de un lado, coral en otro, brazo mecánico) para que la pose de perfil se lea.

## 2. Modelado 100 % por código (pipeline)
| Paso | Implementación |
|---|---|
| Esculpido | `client/src/art/characters/<id>.ts`: primitivas SDF (esfera, cápsula cónica, elipsoide, caja redondeada, toro, cilindro, cuña) combinadas con **unión suave** (`k`), resta e intersección. Cada primitiva pertenece a un **hueso** y a una **zona de material**. |
| Anatomía | `art/anatomy.ts`: torso, cuello, brazos, manos (puño/abiertas/garras/agarre), piernas (plantígradas o digitígradas), pies, cara con landmarks (cráneo, pómulos, arco ciliar, cuencas almendradas, nariz, labios, mandíbula) parametrizada (`Build`, `Face`). |
| Malla | `sdf/mesh.ts`: *surface nets* por pieza con proyección de Newton al isosuperficie y normales suaves del gradiente. |
| Decimación | `sdf/decimate.ts`: QEM con colapso de semiaristas, chequeo de inversión y condición de enlace, penalización de bordes y de fronteras de hueso. Presupuesto por pieza (cuerpo 36k tris, cabeza 16k, manos 7k, resto 4–9k). |
| Pesos | Pesos de piel suavizados por distancia al hueso (σ = 0,035 u en cuerpo); piezas rígidas pesan 1 a su hueso. |
| Caché | Horneado en *workers* (máx. 4) + IndexedDB por `id:hash` (el hash incluye el código de esculpido, anatomía y versión). 1–4 s por personaje la primera vez; instantáneo después. |
| Rig | `THREE.SkinnedMesh` con 32 huesos base (raíz, cadera, columna, pecho, cuello, cabeza, mandíbula, cejas, clavículas, brazos, antebrazos, manos, dedos, pulgares, muslos, espinillas, pies, dedos del pie, arma) + **cadenas extra** por personaje (colas, alas, capas, trenzas, tentáculos, brazos extra). |
| Props | Armas y accesorios rígidos biselados en el espacio de su hueso (`rigid(..., { local, attachRot })`). |
| Ojos | Globo con iris, pupila (redonda o rendija), brillo especular y **párpados** que parpadean; estilos `human`, `beast`, `insect`, `glow`, `none`. |
| Expresiones | `normal`, `ira`, `dolor`, `victoria` mediante cejas, mandíbula, apertura de párpados y mirada. |
| GLB opcional | Si existe `client/public/assets/models/<id>.glb` con el mismo esqueleto/nombres de hueso, sustituye al modelo procedural (ver README). |

## 3. Materiales
Un único `MeshPhysicalMaterial` extendido (`art/material.ts`) con hasta **14 zonas** por personaje. Cada zona define:
color base y secundario, **patrón procedural** (`plain, skin, cloth, leather, metal, hammered, rock, scales, fur, crystal, chitin, wood, feather, liquid, gel, energy, magma`), escala, rugosidad, metalicidad, **desgaste** en aristas/cavidades, **SSS** por *wrap lighting*, emisivo con flujo animado y alfa.
- Relieve por derivadas (sin texturas), atenuado con la distancia y con antialiasing de patrón (`fwidth`).
- Oclusión ambiental horneada en el vértice (curvatura/profundidad del SDF).
- Rim fresnel coloreado por jugador y destello de impacto (`uFlash`).
- Emisivo **≤ 5 %** de la superficie visible salvo personajes de energía (Glitch, Abisal); el *bloom* es selectivo (umbral 1,05).
- Contorno opcional (*inverted hull*) fino en cuerpo y manos, nunca en la cara.

## 4. Paletas
Profundas y saturadas en un solo acento: base oscura/media + material dominante + **un** color de acento emisivo. Sin negro ni blanco puros (mín. 0x101010, máx. 0xf8f8f8). Las skins comunes recolorean por reglas HSV (`SkinDef.recolor`).

## 5. Iluminación y post
- Entorno **PMREM** procedural (cúpula + softboxes) para reflejos.
- **Key** direccional cálida con sombras **VSM** suaves, **fill** fría, dos **rim** de color por debajo del horizonte (no iluminan el suelo), hemisférica.
- Post: N8AO (SSAO) → bloom selectivo → **ACES** → *color grade* por escenario (lift/gamma/gain + saturación) → viñeta → aberración leve → SMAA.

## 6. Escenarios
Geometría esculpida (SDF) y props biselados, PBR, **4–6 capas de parallax**, niebla de altura, partículas ambientales y reflejos en suelos pulidos. La zona jugable se distingue del fondo por valor (fondo más oscuro y desaturado) y por un borde iluminado.

## 7. UI
Tipografía agresiva (Cinzel para títulos, Teko para números, Barlow Condensed para texto), paneles de **metal biselado** con chaflanes (`.metal`), retratos renderizados del modelo real, pantalla VS con splash diagonal. Nada de esquinas redondeadas infantiles ni píxeles.

## 8. Lista de verificación por personaje
1. Silueta reconocible en negro a 120 px. 2. Cabeza 1/5–1/6. 3. Cara sin efecto «muñeco»: ojos hundidos, párpados, nariz con puente. 4. Material dominante con desgaste. 5. Arma en la mano correcta y orientada. 6. Sin artefactos (agujeros, puntos, *z-fighting*). 7. Pose de guardia con peso (no A-pose rígida). 8. Lectura en la galería y en combate a 4 jugadores.
