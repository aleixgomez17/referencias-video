# BRINKFALL — Biblia de animación

> Todo el game feel se mantiene: la animación esquelética está al servicio de la lectura de frames.

## 1. Sistema
- **Clips esqueléticos por keyframes** (`client/src/anim/`): cada clave es una `Pose` (rotaciones por hueso en grados + desplazamiento de cadera) con **curvas bezier** por tramo (`easeIn`, `easeOut`, `back`, `snap`, personalizadas).
- Los clips de ataque se generan **desde el frame data** (inicio/activo/final): anticipación en el inicio, *smear* y pico en los frames activos, *overshoot* y *follow-through* en el final. Ningún golpe empieza ni acaba en lineal.
- **Mezcla sin saltos**: *crossfade* con curva suave (4–8 f) entre clips; transiciones instantáneas solo en hitstun (el golpe debe sentirse seco).
- Capas aditivas: respiración, inclinación en carrera (*lean*), mirada (*look-at* al rival), parpadeo aleatorio, expresiones.
- **Muelles (springs)** en cadenas secundarias: colas, capas, alas, trenzas, tentáculos, coletas (rigidez/amortiguación/gravedad por personaje).
- **IK de pies** en suelo y pendientes; **IK de manos** en el borde (ledge).

## 2. Guardias (`stancePose`)
| Tipo | Personajes | Rasgos |
|---|---|---|
| `brawler` | Volkan, Kometa, Cadencia | Puños altos, hombros adelantados. |
| `blade` | Escarcha, Prisma, Azogue, Scarabeo | Arma adelantada, pierna atrasada. |
| `caster` | Lumina, Morilla, Nébulo, Raíz | Mano libre abierta, arma/tomo baja. |
| `beast` | Umbra, Truena, Baluarte | Agachado, garras abiertas. |
| `heavy` | Marejada, Torque, Volkan (arma) | Arma apoyada, peso atrás. |
| `float` | Abisal, Glitch | Flota con vaivén; piernas relajadas. |

## 3. Reglas
1. **Anticipación** ≥ 2 f en todo ataque con inicio ≥ 5 f. 2. **Hitlag** congela la pose y la sacude (no la animación entera). 3. **Squash & stretch** solo en la raíz de la malla (escala del contenedor), nunca rompiendo proporciones. 4. Aterrizajes con compresión (2–4 f) proporcional a la velocidad de caída. 5. Tumble con rotación continua; *tech* con giro rápido. 6. Victoria/derrota: clip propio con expresión (victoria / dolor).
7. Siluetas claras en el frame activo: el miembro que golpea extendido al máximo y visible de perfil.

## 4. Expresiones
`normal` (neutra), `ira` (cejas abajo, mandíbula tensa, párpados entornados), `dolor` (cejas arriba en el centro, ojos casi cerrados, boca abierta), `victoria` (cejas arriba, sonrisa). Se activan por eventos de la simulación (ataque fuerte → ira; recibir golpe → dolor; KO rival / resultados → victoria).

## 5. Implementación (F2)
- **Autoría por intención**: las poses dicen *a dónde apunta* cada hueso (`d`), *hacia dónde mira la hoja* (`w`), *dónde van pies y manos* (`feet`/`hands`, IK) y giros locales (`r`). Espacio de modelo: +Z delante, +Y arriba, +X izquierda del personaje (el lado derecho, el del arma, mira a cámara).
- **Tiempos**: ataque = `[0 base] → [~55–70 % del startup: anticipación] → [startup: golpe, curva acelerada] → [startup+active: follow-through] → [30–45 % del endlag: asentamiento] → [total: base]`. Los smash cargados sostienen la anticipación en `startup-3`.
- **Familias**: `heavy` (martillo, hacha, ancla, llave), `blade` (katana, estoque, hojas, dagas), `pole` (lanza, asta, bastón), `fist` (puños, garras, tentáculos), `kick` (patadas), `caster` (tomo / guardia caster).
- **Revisión**: `node tools/animsheet.mjs out.png <id> "fsmash:0/10/16/20/30"`; en partida, `node tools/capture.mjs out.mp4 "?play&p1=a&p2=b" guion.json`.
