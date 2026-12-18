import { CharacterDef } from './types.ts';
import { P, Vox, eye, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, mouth, INK } from './kit.ts';
import { hslToHex } from '../voxel/material.ts';

const HAT = 0x1c1a2b, BAND = 0x9a3cff, WHITE = 0xfafaff, BOW = 0xff3d7f, GOLD = 0xffcf4a;

/** Rainbow crystal scales: hue flows along the body, cell borders darker, some cells glassy. */
const prism = (seed: number, sat = 0.75) => (x: number, y: number, z: number) => {
  const cell = 3;
  const row = Math.floor(y / cell);
  const u = ((((x + z) + (row & 1) * 1.5) % cell) + cell) % cell;
  const vv = ((y % cell) + cell) % cell;
  // slow hue sweep up the body (teal → violet → pink) so the silhouette reads as one creature
  const hue = (150 + (y + seed * 2) * 4.5 + x * 0.8 + 3600) % 360;
  const c = hslToHex(hue, sat, 0.6);
  if (u === 0 || vv === 0) return gloss(hslToHex(hue, sat, 0.42));
  return ((x * 31 + y * 17 + z * 7) % 23 === 0) ? glassGlow(hslToHex(hue, 0.9, 0.75)) : gloss(c);
};

function turretEye(sx: number) {
  return (v: Vox) => {
    // cone-shaped chameleon eye turret with an eye at the tip
    v.ell(0, 0, 0, 3.4, 3.4, 3.4, prism(sx > 0 ? 3 : 5));
    const e = new Vox();
    eye({ w: 2.5, h: 2.5, iris: 0xffb020, iris2: 0xfff2a0, sclera: 0xffffff, depth: 2 })(e);
    v.stamp(e, 0, 0, 4);
  };
}

export const prisma: CharacterDef = {
  id: 'prisma', num: 10, name: 'PRISMA', epithet: 'El Gran Ilusionista',
  archetype: 'Ilusiones', weightClass: 'medio',
  bio: 'Camaleón mago cuyas escamas son cristales que descomponen la luz. Su número estrella: desaparecer en mitad de un combate… y reaparecer detrás de ti.',
  personality: 'Elegante, vanidoso y teatral. Hace una reverencia con la chistera ante cada aplauso, incluso los que no existen.',
  silhouette: 'Camaleón erguido con chistera alta, ojos de torreta que miran cada uno a un lado, cola en espiral y varita.',
  palette: [0xff5a5a, 0xffd04a, 0x4ae07a, 0x4aa8ff, 0xb04aff, HAT],
  rim: 0xff8af0, element: 'prisma', trail: 0xffffff,
  stats: { weight: 90, walk: 0.95, run: 1.7, dashInitial: 1.75, air: 1.0, airAccel: 0.065, gravity: 0.115, fall: 1.75, fastFall: 2.7, jumps: 2, jumpH: 3.4, hopH: 1.45, jumpsquat: 4, traction: 0.1 },
  ratings: { power: 5, speed: 6, defense: 5, range: 7, recovery: 6, difficulty: 9 },
  passive: { name: 'Mutis', desc: 'Tras cualquier esquiva (en el sitio, roll o aérea) se vuelve invisible 45 frames: sigue pudiendo atacar y su primer golpe desde la invisibilidad hace +20 %.' },
  moves: {
    jab1: mv('Abracadabra', 'Golpe con la varita.', 3, 2, 12, 2.2, 75, 20, 25),
    jab2: mv('Pase Mágico', 'Revés con la chistera.', 4, 2, 13, 2.5, 75, 20, 25),
    jab3: mv('¡Tachán!', 'Lengüetazo-látigo que lanza.', 6, 4, 20, 5, 45, 50, 72),
    ftilt: mv('Lengua Prensil', 'Lengüetazo de largo alcance.', 9, 4, 22, 8, 40, 35, 80),
    utilt: mv('Paloma', 'Una paloma de luz sale de la chistera hacia arriba.', 7, 6, 18, 7, 90, 35, 88),
    dtilt: mv('Cola Espiral', 'Barrido con la cola enroscada.', 6, 3, 16, 6, 70, 40, 55),
    dash: mv('Capa Ilusoria', 'Pasa a través del rival dejando chispas.', 8, 8, 22, 8, 50, 55, 70),
    fsmash: mv('Cortina Arcoíris', 'Abre una cortina de luz de 7 colores.', 15, 4, 32, 16, 361, 40, 96, { tags: ['charge'] }),
    usmash: mv('Fuegos Artificiales', 'Lanza un cohete de luz que estalla arriba.', 13, 8, 30, 15, 90, 30, 98, { tags: ['charge'] }),
    dsmash: mv('Dos Prismas', 'Aparecen dos clones a los lados y golpean.', 12, 4, 30, 13, 30, 40, 90, { tags: ['charge'] }),
    nair: mv('Girándula', 'Gira con la varita encendida.', 5, 10, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Lengüetazo Aéreo', 'Lengua al frente con punto dulce en la punta.', 8, 4, 20, 10, 45, 30, 90, { ll: 9 }),
    bair: mv('Coletazo Prismático', 'Cola hacia atrás.', 8, 3, 20, 11, 361, 25, 96, { ll: 9 }),
    uair: mv('Chisteraso', 'Golpe con la chistera hacia arriba.', 6, 4, 18, 8, 85, 30, 92, { ll: 7 }),
    dair: mv('Conejo Pesado', 'Saca un yunque-conejo de la chistera y lo suelta.', 14, 6, 26, 12, 270, 20, 80, { ll: 14, tags: ['spike'] }),
    nspec: mv('Carta Mágica', 'Lanza 3 cartas de luz en abanico.', 12, 40, 22, 3, 40, 25, 35, { tags: ['projectile'] }),
    sspec: mv('Doble Ilusión', 'Crea un clon que camina hacia delante; si lo golpean, explota.', 18, 120, 24, 8, 50, 45, 60, { tags: ['clone', 'trap'] }),
    uspec: mv('Desaparición', 'Se esfuma en confeti y reaparece en la dirección elegida.', 10, 4, 22, 0, 0, 0, 0, { tags: ['recovery', 'teleport'] }),
    dspec: mv('Espejo', 'Panel de cristal que refleja proyectiles y devuelve +50 %.', 5, 18, 22, 0, 0, 0, 0, { tags: ['reflect'] }),
    super: mv('El Gran Truco', 'Mete al rival en una caja, la atraviesa con espadas de luz y la caja estalla en un arcoíris.', 6, 6, 60, 37, 60, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Lengua Pegajosa', pummel: 'Chispa', f: 'Elige una Carta', b: 'Desaparecido', u: 'Levitación', d: 'Serrar en Dos' }),
  },
  model: {
    hip: 13,
    parts: [
      { name: 'pelvis', at: [0, 13, 0], build: (v) => {
        v.ell(0, 0, 0, 6, 4, 5.5, prism(1));
        v.box(-6, -2, -6, 6, 1, 6, P.stripes('y', 2, HAT, shade(HAT, 1.4)), 'paint');
      } },
      { name: 'tail', parent: 'pelvis', at: [0, -1, -5], spring: { k: 50, d: 0.22, amt: 1.5, max: 0.4 }, build: (v) => {
        // spiral curl
        for (let i = 0; i <= 40; i++) {
          const t = i / 40, a = t * Math.PI * 3.2, r = 9 * (1 - t) + 1.2;
          v.sph(0, -2 - Math.sin(a) * r + 2, -4 - Math.cos(a) * r * 0.9 - t * 4 + 2, 2.4 * (1 - t * 0.6), prism(7));
        }
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], build: (v) => {
        v.rbox(0, 5, 0, 6, 6.5, 5, 2.4, prism(2));
        // tailcoat
        v.rbox(0, 5, -1, 6.6, 6.6, 4.8, 2.6, P.stripes('y', 6, HAT, shade(HAT, 1.3)), 'add');
        v.box(-3, -1, 2, 3, 12, 6, 0, 'sub');
        v.rbox(0, 5, 1, 5, 6, 4, 2.4, WHITE, 'under');
        v.sym(() => { v.tube(3, 10, 4, 6, 3, 5, 1, 0.8, HAT); });
        for (const y of [2, 5, 8]) v.set(0, y, 5, metal(GOLD));
        // bow tie
        v.sym(() => { v.box(1, 10, 5, 3, 12, 6, BOW); });
        v.set(0, 11, 6, gloss(shade(BOW, 0.8)));
        // tails of the coat
        v.sym(() => { v.box(1, -6, -6, 5, 1, -5, HAT); });
      } },
      { name: 'head', parent: 'torso', at: [0, 12, 0.5], build: (v) => {
        // chameleon casque head, pointing forward
        v.rbox(0, 5, 1, 8.5, 6.5, 9, 2.3, prism(4));
        v.tube(0, 9, -3, 0, 15, -7, 5, 1.5, prism(6));
        v.ell(0, 2, 7, 6, 2.6, 4, (x, y) => gloss(hslToHex(170 + y * 3, 0.35, 0.82)));
        // big showman grin with teeth
        for (let x = -5; x <= 5; x++) { const yy = 2 + (Math.abs(x) > 3 ? 1 : 0); v.set(x, yy, 10, INK); if (Math.abs(x) <= 3) v.set(x, yy - 1, 10, INK); if (Math.abs(x) <= 3 && Math.abs(x) % 2 === 1) v.set(x, yy, 10, WHITE); }
      } },
      { name: 'eyeL', parent: 'head', at: [6.5, 7, 4], rot: [0, 0.7, 0], build: turretEye(1), tags: ['eye', 'blink'] },
      { name: 'eyeR', parent: 'head', at: [-6.5, 7, 4], rot: [0, -0.7, 0], build: turretEye(-1), tags: ['eye', 'blink'] },
      { name: 'hat', parent: 'head', at: [0, 11, 0], rot: [-0.15, 0, -0.12], spring: { k: 80, d: 0.3, amt: 1.2, max: 0.25 }, build: (v) => {
        v.cyl('y', 0, 0, 0, 9, 0, 1, gloss(HAT), 'add', 8.5);
        v.cyl('y', 0, 0, 0, 6, 1, 13, P.tones(HAT, 3, 0.08), 'add', 5.6);
        v.cyl('y', 0, 0, 0, 6.3, 2, 4, P.stripes('x', 3, BAND, shade(BAND, 1.3)), 'add', 5.9);
        v.sym(() => v.set(6, 3, 2, glow(0xffffff)));
        v.cyl('y', 0, 0, 0, 6.4, 13, 13, gloss(shade(HAT, 1.3)), 'add', 6);
      } },
      { name: 'armL', parent: 'torso', at: [6, 9, 0], rot: [0, 0, 0.35], build: (v) => { v.tube(0, 0, 0, 0.5, -5, 0, 2, 1.7, P.stripes('y', 4, HAT, shade(HAT, 1.3))); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0.5, 1.7, 1.5, prism(9)); v.cyl('y', 0, 0, 0, 2.2, -1, 0, WHITE); v.rbox(0, -5, 1, 2.2, 1.8, 2.2, 2.6, WHITE); } },
      { name: 'armR', parent: 'torso', at: [-6, 9, 0], rot: [-0.6, 0, -0.35], build: (v) => { v.tube(0, 0, 0, -0.5, -5, 0, 2, 1.7, P.stripes('y', 4, HAT, shade(HAT, 1.3))); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -5, 0], rot: [-0.7, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 1.7, 1.5, prism(10)); v.cyl('y', 0, 0, 0, 2.2, -1, 0, WHITE); v.rbox(0, -5, 1, 2.2, 1.8, 2.2, 2.6, WHITE);
      } },
      { name: 'weapon', parent: 'foreR', at: [0, -5, 2], rot: [1.3, 0, 0], build: (v) => {
        v.cyl('y', 0, 0, 0, 0.7, -2, 10, gloss(HAT));
        v.box(0, 10, 0, 0, 12, 0, hot(0xffffff)); v.set(0, 13, 0, glow(0xffffff));
      } },
      { name: 'legL', parent: 'pelvis', at: [3.5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 1, 2.2, 1.8, P.stripes('y', 4, HAT, shade(HAT, 1.3))); } },
      { name: 'shinL', parent: 'legL', at: [0, -4, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, -1, 1.8, 1.6, prism(11)); v.rbox(0, -5, 1, 2.6, 1.5, 3.6, 2.5, gloss(0x16141f)); v.box(-2, -5, 3, 2, -4, 4, WHITE, 'paint'); } },
      { name: 'legR', parent: 'pelvis', at: [-3.5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 1, 2.2, 1.8, P.stripes('y', 4, HAT, shade(HAT, 1.3))); } },
      { name: 'shinR', parent: 'legR', at: [0, -4, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, -1, 1.8, 1.6, prism(12)); v.rbox(0, -5, 1, 2.6, 1.5, 3.6, 2.5, gloss(0x16141f)); v.box(-2, -5, 3, 2, -4, 4, WHITE, 'paint'); } },
    ],
    sockets: { wand: { part: 'weapon', at: [0, 13, 0] }, hat: { part: 'hat', at: [0, 14, 0] } },
  },
  idle: {
    style: 'stand', breathRate: 0.5, breath: 0.03, bob: 0.5, sway: 0.03, armSpread: 0.2, gestureEvery: 5, gesture: 'bow', blinkEvery: 2.5,
    loops: [{ part: 'eyeL', axis: 'y', amp: 0.6, speed: 0.31 }, { part: 'eyeR', axis: 'y', amp: 0.6, speed: 0.23, phase: 2 }, { part: 'eyeL', axis: 'x', amp: 0.3, speed: 0.17 }, { part: 'eyeR', axis: 'x', amp: 0.3, speed: 0.21, phase: 1 }],
  },
  fx: [
    { socket: 'wand', kind: 'sparkles', color: 0xff8af0, color2: 0x8affff, rate: 8, size: 0.08, speed: 0.2, spread: 1, life: 1, gravity: 0.1 },
    { socket: 'hat', kind: 'glitter', color: 0xffe066, color2: 0x9a3cff, rate: 2, size: 0.05, speed: 0.15, spread: 1, life: 1.2 },
  ],
  skins: [
    { id: 'prisma_base', name: 'Ilusionista', rarity: 'comun', desc: 'Frac negro, chistera y escamas arcoíris.' },
    { id: 'prisma_noir', name: 'Cine Mudo', rarity: 'comun', desc: 'Escamas en blanco y negro con varita roja.', recolor: [{ minSat: 0.2, sat: 0.05 }] },
    { id: 'prisma_circo', name: 'Maestro de Pista', rarity: 'raro', desc: 'Casaca roja de circo, látigo de luz y megáfono.' },
    { id: 'prisma_espejo', name: 'Laberinto de Espejos', rarity: 'epico', element: 'espejo', desc: 'Cuerpo de espejo cromado: sus clones son reflejos exactos.' },
    { id: 'prisma_oro', name: 'Gran Gala', rarity: 'legendario', aura: 0xffd24a, desc: 'Frac de lentejuelas doradas y chistera con diamantes.' },
    { id: 'prisma_quimera', name: 'Quimera Prismática', rarity: 'mitico', aura: 0xff8af0, element: 'luz pura', desc: 'Se transforma en un dragón de cristal hecho de luz refractada; entra saliendo de su propia chistera.' },
  ],
  voice: { pitch: 1.0, timbre: 'suave', sfx: 'Redobles, «tachán» de metales, cristales y confeti.' },
  quotes: { intro: 'La chistera cae del cielo, rebota… y Prisma sale de ella.', victory: ['¡Y para mi próximo truco…!', 'Gracias, gracias, sois un público maravilloso.', '¿Dónde está? Exacto.'], defeat: 'Aplaude y desaparece de vergüenza en una nube de humo.' },
  animNotes: 'Movimientos de mago de escenario: manos abiertas, pausas dramáticas antes del truco (hold de 4-6 frames). Cada ojo se anima por separado. Las transiciones de invisibilidad usan un dithering arcoíris.',
};
