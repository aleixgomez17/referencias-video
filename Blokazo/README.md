# BRINKFALL — *Al borde del abismo*

*Platform fighter* 2.5D para navegador: 20 héroes originales esculpidos al 100 % por código (SDF → malla
con rig y físicas secundarias), 10 escenarios con eventos, 10 objetos, combate determinista a 60 Hz,
2–4 jugadores locales (2 teclados + 4 mandos + táctil), bots de nivel 1–9, online con *rollback*,
repeticiones y una economía **solo de skins, sin dinero real**.

## Requisitos
**Node 22.6+** (el servidor y las herramientas ejecutan TypeScript directamente con `--experimental-strip-types`) y npm.

```bash
npm install
npm run dev          # juego en http://localhost:5173
npm run server       # servidor online en :2567 (en otra terminal) — necesario solo para jugar en línea
npm test             # Vitest (simulación, combate, IA, gacha, rollback, repeticiones, servidor real)
npm run typecheck
npm run build        # client/dist (build normal, ~3 MB + chunks)
npm run build:single # client/dist-single/index.html — el juego entero en un único HTML que funciona desde file://
npm start            # build + servidor: juego y online en http://localhost:2567
```

## Modos
Combate (1–4 jugadores, CPU, equipos, vidas/tiempo, objetos), Entrenamiento (cajas de golpe, frame data,
velocidad), Tutorial interactivo, Torneo (escalera de 6), Supervivencia, Misiones diarias, En línea
(sala con código o partida rápida, hasta 4), Repeticiones (visor con cámara libre y exportación de clip),
Cápsulas y Colección (120 skins: Común 60 % · Raro 28 % · Épico 9 % · Legendario 2,7 % · Mítico 0,3 %;
×10 con Épico garantizado; Legendario garantizado a las 80; duplicados → fragmentos para fabricar).
Las monedas se ganan jugando; no hay compras.

## Controles (remapeables en Ajustes)
| | Jugador 1 | Jugador 2 | Mando |
|---|---|---|---|
| Mover | W A S D | Flechas | Stick / cruceta |
| Saltar | Espacio | Ctrl dcho. / Num 0 | A / Y |
| Ataque | F | K / Num 1 | X |
| Especial | G | L / Num 2 | B |
| Escudo (+dirección: esquiva) | H | Ñ / Num 3 | LT / RT |
| Agarre | R | O / Num . | LB / RB |
| Súper (medidor lleno) | T | P / Num 4 | X + B |
| Smash (ataque fuerte) | V | I / Num 5 | stick derecho |
| Pausa | Esc | Intro | Start |

Menús: flechas/WASD, Intro/F para aceptar, Esc/G para volver. En móvil aparecen controles táctiles.

## Jugar en línea
El servidor (`server/src/index.ts`, Node + `ws`) gestiona salas, retransmite entradas, **re-simula de forma
autoritativa** las entradas confirmadas para detectar desincronías (y reenvía el estado exacto al cliente que
diverge), permite reconectar durante 20 s y sirve el cliente compilado. Rechaza clientes cuya simulación sea de
otra versión (huella `shared/simhash.mjs`). `GET /health` devuelve el estado en JSON.

El cliente se conecta a `/ws` en su mismo origen (o a `ws://<host>:2567/ws` en desarrollo); `?server=wss://…/ws`
fuerza otro servidor.

### Desplegar
**Docker** (un contenedor sirve juego + WebSocket):
```bash
docker build -t brinkfall .
docker run -p 8080:8080 brinkfall          # http://localhost:8080
```
**Sin Docker**, en cualquier VPS con Node 22:
```bash
npm ci && npm run build
PORT=8080 npm start -w server               # o un servicio systemd/pm2 con ese comando
```
Detrás de un proxy inverso con HTTPS (necesario para `wss://`), reenvía también la mejora a WebSocket. Nginx:
```nginx
location / {
  proxy_pass http://127.0.0.1:8080;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_read_timeout 3600s;
}
```
Sirve en Render, Railway, Fly.io o cualquier PaaS con WebSockets (puerto en `$PORT`). Si alojas el cliente en
otro sitio (por ejemplo el HTML único en un CDN), ábrelo con `?server=wss://tu-servidor/ws`.

## Modelos GLB opcionales (Meshy / Tripo + Mixamo)
El arte se genera por código, pero cualquier personaje puede sustituirse por un modelo externo:

1. Genera el modelo en **Meshy** o **Tripo** (texto o imagen → 3D) con pose en A o T y exporta en GLB/FBX.
2. Súbelo a **Mixamo**, autorriguéalo y descárgalo *sin animación* (FBX, *T-pose*). Conviértelo a GLB (Blender: File → Export → glTF 2.0).
3. Renombra los huesos a los del esqueleto de BRINKFALL (`hips, spine, chest, neck, head, jaw, armL, foreL, handL, fingL, thumbL, thighL, shinL, footL, toeL` y sus `R`, más `weapon` como hijo de `handR`). En Blender basta con el *script* de renombrado `mixamorig:Hips → hips`, `mixamorig:LeftArm → armL`, etc.
4. Guarda el archivo como `client/public/assets/models/<id>.glb` (por ejemplo `volkan.glb`). Al cargar, el juego lo usa en lugar del modelo procedural; las animaciones del juego se aplican por nombre de hueso.
5. Las licencias de los modelos generados son responsabilidad de quien los añade: no uses personajes de otras franquicias.

## Estructura
Ver `CLAUDE.md` (mapa del código y reglas) y `docs/` (GDD, biblias de arte y animación, plan).
