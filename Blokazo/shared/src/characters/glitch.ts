import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, INK } from './kit.ts';

const BLACK = 0x17151f, BLACK_L = 0x26232f, CYAN = 0x22f0ff, MAG = 0xff2bd6, LIME = 0x8dff3a, STEEL = 0x8890a6;

/** PCB traces: axis-aligned neon lines with solder nodes. */
const circuit = (seed: number) => (x: number, y: number, z: number) => {
  const h = (n: number) => ((n * 2654435761) >>> 0) % 7;
  const lineY = (y % 5 === 0) && h(Math.floor((x + z + 40) / 6) + seed) < 3;
  const lineX = ((x + z) % 7 === 0) && h(Math.floor((y + 40) / 4) + seed) < 3;
  if (lineY || lineX) return glow((x + y) % 2 ? CYAN : CYAN);
  if ((x * 7 + y * 13 + z * 3 + seed) % 61 === 0) return glow(MAG);
  return ((x + y + z) & 3) === 0 ? BLACK_L : BLACK;
};

export const glitch: CharacterDef = {
  id: 'glitch', num: 6, name: 'GLITCH', epithet: 'Error 404: Gato no Encontrado',
  archetype: 'Teletransporte', weightClass: 'ligero',
  bio: 'Un gato negro que se coló en un servidor y salió convertido en código. Existe en dos sitios a la vez, pero solo cuando nadie mira.',
  personality: 'Travieso, sarcástico y aburrido de la realidad. Se ríe con un «nya» comprimido.',
  silhouette: 'Gato estilizado con orejas puntiagudas, visor holográfico en franja y una cola larga en tres segmentos con punta luminosa.',
  palette: [BLACK, BLACK_L, CYAN, MAG, LIME, STEEL],
  rim: 0x2ff0ff, element: 'datos', trail: 0xff2bd6,
  stats: { weight: 80, walk: 1.1, run: 2.1, dashInitial: 2.2, air: 1.1, airAccel: 0.08, gravity: 0.12, fall: 1.85, fastFall: 2.9, jumps: 2, jumpH: 3.5, hopH: 1.5, jumpsquat: 3, traction: 0.1 },
  ratings: { power: 5, speed: 8, defense: 3, range: 5, recovery: 8, difficulty: 9 },
  passive: { name: 'Frame Perdido', desc: 'Cada 10 s se carga un «frame perdido»: el siguiente golpe que reciba lo atraviesa sin efecto (se pixela). Un icono en el HUD indica cuándo está listo.' },
  moves: {
    jab1: mv('Zarpazo.exe', 'Arañazo rápido.', 3, 2, 11, 2, 70, 15, 22),
    jab2: mv('Zarpazo.bak', 'Arañazo duplicado.', 3, 2, 12, 2, 70, 15, 22),
    jab3: mv('Ctrl+Z', 'Retrocede un paso dejando un eco que golpea.', 5, 3, 18, 5, 45, 50, 70),
    ftilt: mv('Lag Spike', 'Patada que aparece 3 frames tarde (mixup).', 7, 3, 18, 8, 40, 35, 85),
    utilt: mv('Orejas de Antena', 'Descarga eléctrica entre las orejas.', 5, 5, 15, 7, 90, 35, 88),
    dtilt: mv('Cola de Cable', 'Barrido con la cola.', 5, 3, 14, 6, 75, 40, 55),
    dash: mv('Paquete Perdido', 'Se pixela y reaparece tras el rival golpeando.', 9, 6, 22, 8, 50, 55, 70),
    fsmash: mv('Sobrecarga', 'Zarpazo con un arco de datos que distorsiona.', 13, 4, 30, 15, 361, 40, 96, { tags: ['charge'] }),
    usmash: mv('Subida de Firmware', 'Columna de píxeles hacia arriba.', 11, 6, 28, 14, 90, 30, 98, { tags: ['charge'] }),
    dsmash: mv('Pantallazo Azul', 'Dos réplicas golpean a ambos lados a la vez.', 10, 4, 28, 13, 30, 40, 90, { tags: ['charge'] }),
    nair: mv('Bucle Infinito', 'Gira como un icono de carga.', 4, 10, 16, 7, 361, 20, 85, { ll: 7 }),
    fair: mv('Corte de Datos', 'Zarpazo aéreo con estela de código.', 6, 3, 18, 9, 45, 30, 88, { ll: 8 }),
    bair: mv('Retro-compatible', 'Coz digital hacia atrás.', 7, 3, 19, 11, 361, 25, 98, { ll: 9 }),
    uair: mv('Antena Wi-Fi', 'Volteretas con ondas de señal.', 5, 6, 16, 7, 85, 30, 92, { ll: 6 }),
    dair: mv('Descarga', 'Cae en vertical en forma de flecha de descarga.', 10, 6, 24, 9, 270, 20, 75, { ll: 12, tags: ['spike'] }),
    nspec: mv('Bola de Pelo.zip', 'Escupe una bola de píxeles que se descomprime al impactar.', 13, 50, 22, 6, 50, 35, 50, { tags: ['projectile'] }),
    sspec: mv('Teletransporte', 'Desaparece y reaparece a 6 unidades (dirigible). Si aparece dentro del rival, lo golpea.', 8, 4, 22, 6, 45, 50, 60, { tags: ['teleport'] }),
    uspec: mv('Salto de Línea', 'Doble teletransporte vertical dirigible.', 6, 4, 24, 0, 0, 0, 0, { tags: ['recovery', 'teleport'] }),
    dspec: mv('Punto de Guardado', 'Deja un checkpoint; al volver a pulsar, vuelve a él (y a su % de entonces −5 %).', 10, 1, 20, 0, 0, 0, 0, { tags: ['utility'] }),
    super: mv('Reinicio del Sistema', 'La pantalla se rompe en píxeles; Glitch aparece en 9 sitios a la vez y el escenario se «reinicia» sobre el rival.', 8, 6, 60, 37, 60, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Captura de Pantalla', pummel: 'Ping', f: 'Enviar', b: 'Papelera', u: 'Subir a la Nube', d: 'Formatear' }),
  },
  model: {
    hip: 14,
    parts: [
      { name: 'pelvis', at: [0, 14, 0], build: (v) => { v.ell(0, 0, 0, 5, 3.5, 4.5, circuit(1)); v.box(-5, 1, -5, 5, 1, 5, metal(STEEL), 'paint'); } },
      { name: 'tail1', parent: 'pelvis', at: [0, 0, -4], rot: [-0.9, 0, 0], spring: { k: 60, d: 0.2, amt: 1.5, max: 0.5 }, build: (v) => { v.tube(0, 0, 0, 0, 0, -7, 1.6, 1.4, circuit(2)); } },
      { name: 'tail2', parent: 'tail1', at: [0, 0, -7], rot: [-0.7, 0, 0], spring: { k: 45, d: 0.18, amt: 2, max: 0.7 }, build: (v) => { v.tube(0, 0, 0, 0, 0, -6, 1.4, 1.2, circuit(3)); } },
      { name: 'tail3', parent: 'tail2', at: [0, 0, -6], rot: [-0.6, 0, 0], spring: { k: 35, d: 0.15, amt: 2.5, max: 0.9 }, build: (v) => {
        v.tube(0, 0, 0, 0, 0, -4, 1.2, 1, circuit(4));
        v.box(-1, -1, -7, 1, 1, -5, hot(MAG)); v.set(0, 0, -8, hot(0xffffff));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], build: (v) => {
        v.rbox(0, 5, 0, 5.5, 6, 4.5, 2.4, circuit(5));
        // hoodie-ish chest plate
        v.rbox(0, 5, 3, 4, 4, 2, 3, metal(0x2e3040));
        v.box(-1, 3, 5, 1, 7, 5, glow(MAG));
        v.box(-2, 5, 5, 2, 5, 5, glow(MAG));
      } },
      { name: 'head', parent: 'torso', at: [0, 11, 0.5], build: (v) => {
        v.rbox(0, 7, 0, 10.5, 8.5, 9, 2.3, circuit(6));
        v.sym(() => { v.ell(8, 3, 3, 3.5, 3, 4, circuit(7)); });
        // muzzle
        v.ell(0, 3, 8, 3, 2, 2, BLACK_L);
        v.set(0, 4, 10, gloss(MAG));
        v.sym(() => { v.set(1, 2, 10, INK); v.set(2, 3, 10, INK); });
        // whiskers (neon)
        v.sym(() => { v.box(4, 3, 9, 9, 3, 9, glow(CYAN)); v.box(4, 1, 9, 8, 1, 8, glow(CYAN)); });
        // holo visor band
        v.box(-10, 6, 9, 10, 10, 10, glassGlow(MAG));
        v.sym(() => v.box(10, 6, -1, 11, 10, 9, metal(0x2e3040)));
        v.sym(() => v.cyl('x', 11, 8, 4, 2.5, 11, 12, glow(CYAN)));
      } },
      ...eyes('head', 4.5, 8, 9.3, { w: 3, h: 2.5, iris: LIME, iris2: 0xe0ff9a, sclera: null, glowIris: true }, 0.1),
      { name: 'earL', parent: 'head', at: [5.5, 14, 0], rot: [0, 0, -0.25], spring: { k: 80, d: 0.3, amt: 1.5, max: 0.4 }, build: (v) => {
        for (let y = 0; y <= 9; y++) { const w = Math.round(4 * (1 - y / 10)); v.box(-w, y, -2, w, y, 1, circuit(8)); }
        for (let y = 1; y <= 6; y++) { const w = Math.round(2.4 * (1 - y / 7)); v.box(-w, y, 2, w, y, 2, glow(MAG)); }
      } },
      { name: 'earR', parent: 'head', at: [-5.5, 14, 0], rot: [0, 0, 0.25], spring: { k: 80, d: 0.3, amt: 1.5, max: 0.4 }, build: (v) => {
        for (let y = 0; y <= 9; y++) { const w = Math.round(4 * (1 - y / 10)); v.box(-w, y, -2, w, y, 1, circuit(9)); }
        for (let y = 1; y <= 6; y++) { const w = Math.round(2.4 * (1 - y / 7)); v.box(-w, y, 2, w, y, 2, glow(MAG)); }
      } },
      { name: 'armL', parent: 'torso', at: [5.5, 9, 0], rot: [0, 0, 0.3], build: (v) => { v.tube(0, 0, 0, 0.5, -5, 0, 1.8, 1.5, circuit(10)); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 0.5, 1.5, 1.4, circuit(11)); v.rbox(0, -6, 1, 2.4, 2, 2.4, 2.5, metal(0x2e3040)); v.sym(() => v.set(1, -7, 3, hot(CYAN))); } },
      { name: 'armR', parent: 'torso', at: [-5.5, 9, 0], rot: [0, 0, -0.3], build: (v) => { v.tube(0, 0, 0, -0.5, -5, 0, 1.8, 1.5, circuit(12)); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 0.5, 1.5, 1.4, circuit(13)); v.rbox(0, -6, 1, 2.4, 2, 2.4, 2.5, metal(0x2e3040)); v.sym(() => v.set(1, -7, 3, hot(CYAN))); } },
      { name: 'legL', parent: 'pelvis', at: [3, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 1, 2.2, 1.8, circuit(14)); } },
      { name: 'shinL', parent: 'legL', at: [0, -5, 1], build: (v) => { v.tube(0, 0, 0, 0, -5, -1, 1.8, 1.6, circuit(15)); v.rbox(0, -6, 1.5, 2.6, 1.6, 3.6, 2.5, metal(0x2e3040)); v.box(-2, -7, 4, 2, -7, 4, glow(CYAN)); } },
      { name: 'legR', parent: 'pelvis', at: [-3, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 1, 2.2, 1.8, circuit(16)); } },
      { name: 'shinR', parent: 'legR', at: [0, -5, 1], build: (v) => { v.tube(0, 0, 0, 0, -5, -1, 1.8, 1.6, circuit(17)); v.rbox(0, -6, 1.5, 2.6, 1.6, 3.6, 2.5, metal(0x2e3040)); v.box(-2, -7, 4, 2, -7, 4, glow(CYAN)); } },
    ],
    sockets: { tail: { part: 'tail3', at: [0, 0, -7] }, head: { part: 'head', at: [0, 8, 0] } },
  },
  idle: {
    style: 'stand', breathRate: 0.6, breath: 0.03, bob: 0.5, sway: 0.03, armSpread: 0.2, gestureEvery: 4, gesture: 'glitch', blinkEvery: 3,
    loops: [{ part: 'tail1', axis: 'y', amp: 0.35, speed: 0.5 }, { part: 'tail2', axis: 'y', amp: 0.3, speed: 0.5, phase: 0.8 }, { part: 'tail3', axis: 'y', amp: 0.3, speed: 0.5, phase: 1.6 }],
  },
  fx: [
    { socket: 'tail', kind: 'pixels', color: 0xff2bd6, color2: 0x22f0ff, rate: 6, size: 0.06, speed: 0.3, spread: 1, life: 0.9, gravity: 0 },
    { socket: 'head', kind: 'pixels', color: 0x22f0ff, color2: 0x8dff3a, rate: 3, size: 0.07, speed: 0.6, spread: 1.4, life: 0.5, gravity: 0 },
  ],
  skins: [
    { id: 'glitch_base', name: 'Gato Negro', rarity: 'comun', desc: 'Circuito cian, visor magenta.' },
    { id: 'glitch_ambar', name: 'Terminal Ámbar', rarity: 'comun', desc: 'Circuitos ámbar de monitor antiguo.', recolor: [{ hue: [170, 200], setHue: 35 }, { hue: [290, 330], setHue: 20 }] },
    { id: 'glitch_hacker', name: 'Hacker', rarity: 'raro', desc: 'Sudadera con capucha, auriculares y teclado en la cola.' },
    { id: 'glitch_virus', name: 'Virus', rarity: 'epico', element: 'corrupción', desc: 'Código rojo corrupto que deja zonas de lag tras de sí.', recolor: [{ hue: [170, 200], setHue: 0 }, { hue: [60, 120], setHue: 0 }] },
    { id: 'glitch_oro', name: 'Gato de la Suerte', rarity: 'legendario', aura: 0xffd24a, desc: 'Circuitos de oro y brazo que saluda (maneki).' },
    { id: 'glitch_ia', name: 'Singularidad Felina', rarity: 'mitico', aura: 0x22f0ff, element: 'holograma', desc: 'Cuerpo totalmente holográfico, 9 colas de datos y entrada descargándose desde un satélite.' },
  ],
  voice: { pitch: 1.25, timbre: 'ruido', sfx: 'Bitcrush, ruido de módem y bips de 8 bits.' },
  quotes: { intro: 'Se carga con una barra de progreso que se atasca en el 99 % y salta al 100 %.', victory: ['GG EZ. Nya.', 'Has sido desconectado.', '¿Has probado a apagarlo y encenderlo?'], defeat: 'Aplaude en bucle, como un GIF.' },
  animNotes: 'Animación «a saltos»: algunas poses se mantienen 2 frames y saltan (stepped) para sentirse digital. Los teletransportes dejan 2-3 fantasmas pixelados. La cola es lo único con física suave.',
};
