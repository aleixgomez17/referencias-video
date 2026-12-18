import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, INK } from './kit.ts';

const CLOUD = 0xeef2fa, CLOUD_S = 0xc9d2e6, STORM = 0x5b6680, STORM_D = 0x3b4460, BOLT = 0xffe94a, BOLT_C = 0x7cf3ff, SCALE = 0x8fa0c8;

/** Puffy cloud: lighter on top, storm-dark underneath (in part-local space). */
const cloud = (seed: number) => (x: number, y: number, z: number) => {
  if (y < -2) return (x + z + seed) % 5 === 0 ? STORM_D : STORM;
  if (y < 0) return CLOUD_S;
  return ((x * 3 + y * 5 + z * 7 + seed) % 11 === 0) ? 0xffffff : CLOUD;
};

/** Storm-slate hide under the white cloud puffs: gives the dragon a readable silhouette. */
const storm = (seed: number) => P.speckle(P.tones(0x5f6f9c, 2, 0.08, seed), 0x8494c2, 0.12, seed + 1);
const SNOUT = 0x8d9cc8;

function puff(v: Vox, x0: number, x1: number, len: number, r0: number, r1: number, seed: number) {
  v.tube(0, 0, 0, 0, 0, -len, r0, r1, storm(seed));
  for (let i = 0; i <= len; i += 3) {
    const r = r0 + (r1 - r0) * (i / len);
    v.sph(((i * 7 + seed) % 3) - 1, r * 0.75, -i, r * 0.6, cloud(seed + i));
  }
  // belly scales
  for (let i = 1; i < len; i += 2) v.box(-1, -Math.round(r0 + (r1 - r0) * (i / len)) + 0, -i, 1, -Math.round(r0 + (r1 - r0) * (i / len)) + 0, -i, gloss(SCALE));
  void x0; void x1;
}

function segment(name: string, parent: string, at: [number, number, number], rot: [number, number, number], len: number, r0: number, r1: number, seed: number, bolt = false): PartDef {
  return {
    name, parent, at, rot, spring: { k: 40, d: 0.2, amt: 1.5, max: 0.4 }, build: (v) => {
      puff(v, 0, 0, len, r0, r1, seed);
      if (bolt) {
        // lightning-bolt tail tip
        const pts = [[0, 0, -len], [3, 2, -len - 3], [-1, 3, -len - 6], [3, 6, -len - 10]];
        for (let i = 0; i < pts.length - 1; i++) v.tube(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], 1.4 - i * 0.3, 1.1 - i * 0.3, hot(BOLT));
      }
    },
  };
}

function horn(v: Vox, sx: number) {
  const pts = [[0, 0, 0], [sx * 2, 4, -1], [sx * 0, 6, -2], [sx * 3, 11, -4], [sx * 1, 13, -5]];
  for (let i = 0; i < pts.length - 1; i++) v.tube(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], 1.6 - i * 0.3, 1.4 - i * 0.3, i % 2 ? hot(BOLT) : glow(BOLT));
}

export const truena: CharacterDef = {
  id: 'truena', num: 12, name: 'TRUENA', epithet: 'Dragona de la Tormenta',
  archetype: 'Aérea', weightClass: 'medio',
  bio: 'Dragona serpiente nacida dentro de una tormenta de verano. Cuando se enfada llueve; cuando se ríe, caen rayos. Odia el suelo: dice que es «demasiado plano».',
  personality: 'Orgullosa, juguetona y caprichosa como el tiempo. Cambia de humor de golpe.',
  silhouette: 'Cuerpo de nube en forma de S flotando, cabeza de dragón con cuernos de rayo en zigzag, bigotes larguísimos y cola que termina en relámpago.',
  palette: [CLOUD, 0x5f6f9c, STORM_D, BOLT, BOLT_C, SCALE],
  rim: 0x7cf3ff, element: 'rayo', trail: 0xfff27a,
  stats: { weight: 88, walk: 0.9, run: 1.6, dashInitial: 1.65, air: 1.2, airAccel: 0.085, gravity: 0.08, fall: 1.4, fastFall: 2.4, jumps: 5, jumpH: 3.0, hopH: 1.3, jumpsquat: 4, traction: 0.09, float: true },
  ratings: { power: 6, speed: 6, defense: 4, range: 7, recovery: 10, difficulty: 6 },
  passive: { name: 'Señora de los Cielos', desc: '4 saltos aéreos y puede flotar 2 s manteniendo salto. Sus aéreos tienen 25 % menos de lag de aterrizaje.' },
  moves: {
    jab1: mv('Chispa', 'Zarpazo eléctrico.', 3, 2, 12, 2.2, 75, 20, 25),
    jab2: mv('Doble Chispa', 'Otro zarpazo.', 3, 2, 12, 2.2, 75, 20, 25),
    jab3: mv('Trueno', 'Coletazo con chispazo.', 5, 3, 20, 5, 45, 50, 72),
    ftilt: mv('Bigotes Látigo', 'Latigazo con los bigotes eléctricos.', 7, 4, 18, 8, 40, 35, 85),
    utilt: mv('Arco Voltaico', 'Arco de electricidad entre los cuernos.', 6, 6, 16, 8, 90, 35, 90),
    dtilt: mv('Niebla Baja', 'Barrido de cola de nube.', 6, 4, 16, 6, 70, 40, 55),
    dash: mv('Ráfaga', 'Serpentea hacia delante.', 8, 10, 22, 8, 55, 50, 70),
    fsmash: mv('Rayo Horizontal', 'Ruge un rayo frontal.', 15, 4, 32, 16, 361, 40, 96, { tags: ['charge'] }),
    usmash: mv('Pararrayos', 'Cae un rayo sobre sus cuernos.', 13, 6, 30, 16, 90, 30, 100, { tags: ['charge'] }),
    dsmash: mv('Tormenta Eléctrica', 'Descarga eléctrica alrededor.', 11, 8, 30, 13, 30, 40, 90, { tags: ['charge', 'multihit'] }),
    nair: mv('Remolino de Nubes', 'Se enrosca y gira.', 4, 14, 16, 8, 361, 25, 85, { ll: 5 }),
    fair: mv('Zarpa de Rayo', 'Zarpazo descendente frontal.', 7, 4, 18, 10, 45, 30, 90, { ll: 6 }),
    bair: mv('Coletazo de Trueno', 'La cola-relámpago hacia atrás.', 8, 3, 20, 12, 361, 25, 98, { ll: 7 }),
    uair: mv('Cuernos al Cielo', 'Embestida de cuernos arriba.', 6, 5, 16, 9, 85, 30, 95, { ll: 5 }),
    dair: mv('Granizo', 'Lluvia de granizo bajo ella; el último meteórico.', 9, 16, 22, 10, 270, 20, 70, { ll: 8, tags: ['spike', 'multihit'] }),
    nspec: mv('Bola de Plasma', 'Esfera eléctrica que persigue suavemente.', 14, 80, 22, 7, 50, 40, 50, { tags: ['projectile'] }),
    sspec: mv('Relámpago', 'Se convierte en rayo y cruza en línea recta.', 10, 8, 26, 10, 40, 50, 75, { tags: ['dash'] }),
    uspec: mv('Ascenso de Tormenta', 'Sube en espiral rodeada de nubes eléctricas.', 6, 26, 24, 8, 80, 45, 55, { tags: ['recovery', 'multihit'] }),
    dspec: mv('Nube de Lluvia', 'Deja una nube que llueve y electrifica el suelo.', 16, 240, 22, 2, 70, 20, 20, { tags: ['trap'] }),
    super: mv('Ojo del Huracán', 'Truena se eleva, el cielo se vuelve negro y un huracán con mil rayos atraviesa el escenario.', 8, 70, 60, 38, 80, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Enroscar', pummel: 'Calambre', f: 'Corriente', b: 'Remolino', u: 'Tromba', d: 'Rayo a Tierra' }),
  },
  model: {
    hip: 18,
    parts: [
      { name: 'pelvis', at: [0, 18, 0], build: (v) => { v.sph(0, 0, 0, 6.5, storm(1)); v.sph(3, 3, -2, 4, cloud(2)); v.sph(-3, 2, 2, 4, cloud(3)); } },
      segment('seg1', 'pelvis', [0, -1, -5], [0.5, 0.6, 0], 9, 6.5, 5.5, 4),
      segment('seg2', 'seg1', [0, 0, -9], [0.4, -1.1, 0], 9, 5.5, 4.5, 5),
      segment('seg3', 'seg2', [0, 0, -9], [-0.6, -1.2, 0], 8, 4.5, 3.5, 6),
      segment('seg4', 'seg3', [0, 0, -8], [-0.9, -0.5, 0.2], 7, 3.5, 2.2, 7, true),
      { name: 'torso', parent: 'pelvis', at: [0, 4, 2], rot: [-0.35, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, 12, 2, 6.5, 5, storm(8));
        for (let y = 1; y < 12; y += 3) v.sph(0, y, -4.5, 3.2, cloud(9 + y));
        for (let y = 1; y < 12; y += 2) v.box(-2, y, 5, 2, y, 6, gloss(SCALE));
      } },
      { name: 'head', parent: 'torso', at: [0, 13, 2], rot: [0.35, 0, 0], build: (v) => {
        v.rbox(0, 4, 1, 8, 6, 8, 2.4, storm(10));
        // snout
        v.rbox(0, 2, 9, 5.5, 3.5, 4.5, 2.4, P.tones(SNOUT, 2, 0.06));
        v.box(-4, 0, 9, 4, 0, 13, STORM_D);
        for (const x of [-3, 3]) v.set(x, 1, 13, 0xffffff);
        v.sym(() => v.set(2, 4, 14, STORM_D));
        // cloud mane
        for (const [x, y, z, r] of [[0, 10, -3, 5], [5, 8, -5, 4], [-5, 8, -5, 4], [0, 6, -8, 4], [6, 3, -4, 3.5], [-6, 3, -4, 3.5]]) v.sph(x, y, z, r, cloud(12 + x));
        v.sym(() => { const h = new Vox(); horn(h, 1); v.stamp(h, 5, 9, 0); });
      } },
      ...eyes('head', 4.2, 5.5, 8.6, { w: 2.5, h: 2, iris: BOLT_C, iris2: 0xffffff, sclera: null, glowIris: true, angry: 0.8 }, 0.3),
      { name: 'whiskL', parent: 'head', at: [5, 2, 12], rot: [0, 0.5, 0.2], spring: { k: 25, d: 0.12, amt: 3, max: 0.8 }, build: (v) => { v.tube(0, 0, 0, 8, -2, -2, 0.7, 0.5, glow(BOLT_C)); v.tube(8, -2, -2, 14, -6, -5, 0.5, 0.3, glow(BOLT_C)); } },
      { name: 'whiskR', parent: 'head', at: [-5, 2, 12], rot: [0, -0.5, -0.2], spring: { k: 25, d: 0.12, amt: 3, max: 0.8 }, build: (v) => { v.tube(0, 0, 0, -8, -2, -2, 0.7, 0.5, glow(BOLT_C)); v.tube(-8, -2, -2, -14, -6, -5, 0.5, 0.3, glow(BOLT_C)); } },
      { name: 'armL', parent: 'torso', at: [5, 6, 3], rot: [-0.6, 0, 0.6], build: (v) => { v.tube(0, 0, 0, 1, -5, 0, 2, 1.6, storm(20)); } },
      { name: 'foreL', parent: 'armL', at: [1, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 2, 1.6, 1.6, storm(21)); for (const x of [-1, 0, 1]) v.tube(x, -3, 2, x * 1.5, -5, 4, 0.6, 0.3, glow(BOLT)); } },
      { name: 'armR', parent: 'torso', at: [-5, 6, 3], rot: [-0.6, 0, -0.6], build: (v) => { v.tube(0, 0, 0, -1, -5, 0, 2, 1.6, storm(22)); } },
      { name: 'foreR', parent: 'armR', at: [-1, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 2, 1.6, 1.6, storm(23)); for (const x of [-1, 0, 1]) v.tube(x, -3, 2, x * 1.5, -5, 4, 0.6, 0.3, glow(BOLT)); v.sph(0, -6, 5, 2, P.speckle(hot(BOLT_C), glow(0xffffff), 0.3)); } },
    ],
    sockets: { orb: { part: 'foreR', at: [0, -6, 5] }, tail: { part: 'seg4', at: [3, 6, -17] }, body: { part: 'seg2', at: [0, -5, -4] } },
  },
  idle: {
    style: 'slither', breathRate: 0.6, breath: 0.03, bob: 2.0, sway: 0.05, armSpread: 0.1, gestureEvery: 6, gesture: 'lookAround', blinkEvery: 3.5,
    loops: [
      { part: 'seg1', axis: 'y', amp: 0.18, speed: 0.5 }, { part: 'seg2', axis: 'y', amp: 0.22, speed: 0.5, phase: 0.9 },
      { part: 'seg3', axis: 'y', amp: 0.26, speed: 0.5, phase: 1.8 }, { part: 'seg4', axis: 'y', amp: 0.3, speed: 0.5, phase: 2.7 },
      { part: 'seg2', axis: 'x', amp: 0.1, speed: 0.4, phase: 0.5 }, { part: 'torso', axis: 'z', amp: 0.06, speed: 0.5, phase: -0.9 },
    ],
  },
  fx: [
    { socket: 'tail', kind: 'sparks', color: 0xfff27a, color2: 0x7cf3ff, rate: 8, size: 0.06, speed: 0.8, spread: 1, life: 0.35, gravity: 0 },
    { socket: 'body', kind: 'rain', color: 0x9fd8ff, rate: 10, size: 0.06, speed: 1.5, spread: 0.1, life: 0.5, gravity: 3 },
    { socket: 'orb', kind: 'sparks', color: 0x7cf3ff, rate: 6, size: 0.05, speed: 0.6, spread: 1, life: 0.3 },
  ],
  skins: [
    { id: 'truena_base', name: 'Tormenta de Verano', rarity: 'comun', desc: 'Nubes blancas y rayos dorados.' },
    { id: 'truena_atardecer', name: 'Atardecer', rarity: 'comun', desc: 'Nubes rosadas y rayos violeta.', recolor: [{ hue: [40, 70], setHue: 290 }, { hue: [180, 240], setHue: 330, sat: 1.4 }] },
    { id: 'truena_monzon', name: 'Monzón', rarity: 'raro', desc: 'Sombrero de paja, cascabeles en los bigotes y un paraguas.' },
    { id: 'truena_ventisca', name: 'Ventisca', rarity: 'epico', element: 'hielo', desc: 'Nubes de nieve y rayos de escarcha azul.', recolor: [{ hue: [40, 70], setHue: 190 }] },
    { id: 'truena_oro', name: 'Sol Tras la Lluvia', rarity: 'legendario', aura: 0xffd24a, desc: 'Nubes doradas y un arcoíris que la sigue.' },
    { id: 'truena_tifon', name: 'Diosa del Tifón', rarity: 'mitico', aura: 0x7cf3ff, element: 'huracán', desc: 'Dragona colosal de huracán con el ojo de la tormenta en el pecho; entra con un trueno que apaga el escenario.' },
  ],
  voice: { pitch: 1.2, timbre: 'ruido', sfx: 'Truenos lejanos, chispazos y viento.' },
  quotes: { intro: 'Cae un rayo en el centro; de la nube de humo emerge Truena enroscándose.', victory: ['¿Ves? Nunca toques el suelo.', 'Hoy: soleado. Para mí.', '¡Ja! ¡Truenos y centellas!'], defeat: 'Aplaude con los bigotes chisporroteando de rabia.' },
  animNotes: 'Movimiento continuo en onda sinusoidal por los segmentos (cada uno con desfase). Nunca está quieta. Los ataques son látigos: el cuerpo transmite la energía de la cabeza a la cola.',
};
