import { CharacterDef } from './types.ts';
import { P, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, mouth, blush, INK } from './kit.ts';

// Palette — lilac fur, white racing suit with cyan/magenta stripes, red rocket boots, stardust
const FUR = 0xd8c4ff, FUR_D = 0xb39be6, PINK = 0xff86c8, SUIT = 0xeef0fa, CYAN = 0x2fe0ff, MAG = 0xff3d9a;
const BOOT = 0xff3b4e, CHROME = 0xcfd8e6, STAR = 0xfff07a;

const fur = P.tones(FUR, 2.6, 0.09, 41);
const suit = P.stripes('x', 9, P.tones(SUIT, 3, 0.04, 42), CYAN, 2, 3);

function boot(v: import('../voxel/builder.ts').Vox) {
  v.tube(0, 0, 0, 0, -4, 0, 3, 3.4, fur);
  v.rbox(0, -6, 1.5, 4.5, 3.6, 6.5, 2.8, P.stripes('z', 5, gloss(BOOT), gloss(SUIT), 1, 2));
  v.box(-5, -10, -5, 5, -9, 8, metal(0x3a3d4a));
  v.rbox(0, -3, 0, 4.2, 1.2, 4.2, 3, metal(CHROME));
  // thruster on the heel
  v.cyl('z', 0, -6, 0, 2.4, -7, -5, metal(CHROME));
  v.cyl('z', 0, -6, 0, 1.5, -7, -7, hot(CYAN));
  v.set(0, -4, 7, glow(STAR));
}

export const kometa: CharacterDef = {
  id: 'kometa', num: 20, name: 'KOMETA', epithet: 'La Estela Imparable',
  archetype: 'Velocista', weightClass: 'pluma',
  bio: 'Una coneja piloto que bajó de una lluvia de estrellas con unas botas cohete robadas. Nadie la ha visto llegar segunda… porque nadie la ha visto.',
  personality: 'Impaciente, chulita y encantadora. Nunca está quieta: rebota, mira el reloj y se ríe de todo.',
  silhouette: 'Cabeza enorme con dos orejas larguísimas que dejan estela, cuerpo pequeño y botas cohete gigantes.',
  palette: [FUR, SUIT, CYAN, MAG, BOOT, STAR],
  rim: 0x47e6ff, element: 'polvo estelar', trail: 0x6ff0ff,
  stats: { weight: 68, walk: 1.25, run: 2.55, dashInitial: 2.6, air: 1.22, airAccel: 0.09, gravity: 0.13, fall: 2.05, fastFall: 3.2, jumps: 2, jumpH: 3.8, hopH: 1.6, jumpsquat: 3, traction: 0.13 },
  ratings: { power: 3, speed: 10, defense: 2, range: 3, recovery: 7, difficulty: 7 },
  passive: { name: 'Velocidad Terminal', desc: 'Corriendo sin parar llena el Impulso (hasta 3 niveles, uno por segundo). Cada nivel: +6 % de velocidad y +5 % de daño. Recibir un golpe o usar el escudo lo reinicia.' },
  moves: {
    jab1: mv('Toque Rápido', 'Golpe de guante relámpago.', 2, 2, 10, 1.8, 80, 15, 20),
    jab2: mv('Doble Toque', 'El otro guante, aún más rápido.', 2, 2, 11, 1.8, 80, 15, 20),
    jab3: mv('Patada Turbo', 'Patada con la bota que da un pequeño chispazo.', 4, 2, 18, 4, 45, 45, 70),
    ftilt: mv('Talonazo Cohete', 'Patada lateral con el propulsor encendido.', 5, 3, 16, 7, 35, 30, 85),
    utilt: mv('Orejas Cortantes', 'Sacude las orejas en arco por encima de la cabeza.', 4, 6, 14, 6, 95, 35, 90),
    dtilt: mv('Barrido de Pista', 'Barrido rasante, dispara hacia arriba para encadenar.', 4, 3, 12, 5, 80, 50, 60),
    dash: mv('Salida de Boxes', 'Se lanza con las dos botas por delante.', 6, 6, 20, 8, 50, 60, 70),
    fsmash: mv('Supernova', 'Gira sobre sí misma y patea con el propulsor al máximo.', 12, 3, 30, 15, 38, 35, 95, { tags: ['charge'] }),
    usmash: mv('Lluvia de Estrellas', 'Voltereta hacia arriba con las orejas dejando polvo estelar.', 9, 8, 28, 13, 85, 30, 98, { tags: ['charge', 'multihit'] }),
    dsmash: mv('Breakdance Cósmico', 'Gira sobre las manos con las botas encendidas.', 8, 10, 26, 12, 30, 40, 88, { tags: ['charge'] }),
    nair: mv('Rueda de Cometa', 'Se hace bola y gira; hitbox duradera.', 3, 12, 14, 7, 361, 20, 85, { ll: 6 }),
    fair: mv('Doble Patada', 'Dos patadas en el aire, la segunda lanza.', 5, 8, 18, 9, 45, 30, 80, { ll: 8, tags: ['multihit'] }),
    bair: mv('Coz', 'Coz de conejo hacia atrás. Su mejor remate.', 6, 3, 18, 11, 361, 25, 98, { ll: 8 }),
    uair: mv('Tijera de Orejas', 'Tijeretazo con las orejas hacia arriba.', 4, 4, 16, 7, 85, 30, 95, { ll: 6 }),
    dair: mv('Pisotón Estelar', 'Cae en picado con las dos botas. Meteórico en el centro.', 10, 4, 26, 10, 270, 20, 75, { ll: 14, tags: ['spike'] }),
    nspec: mv('Polvo Estelar', 'Lanza una estrella rápida que rebota una vez.', 11, 60, 20, 4, 45, 30, 30, { tags: ['projectile'] }),
    sspec: mv('Estela Fugaz', 'Se dispara en horizontal dejando una estela que daña.', 10, 12, 24, 9, 40, 50, 70, { tags: ['dash'] }),
    uspec: mv('Ignición', 'Las botas cohete la propulsan en la dirección elegida (8 direcciones).', 6, 18, 26, 6, 70, 50, 50, { tags: ['recovery'] }),
    dspec: mv('Freno de Emergencia', 'Clava los talones: refleja proyectiles y gana un nivel de Impulso.', 3, 8, 20, 3, 361, 40, 40, { tags: ['reflect'] }),
    super: mv('Gran Premio Galáctico', 'Atrapa al rival y da 10 vueltas al planeta en 2 segundos; lo suelta en la línea de meta con una explosión de confeti estelar.', 5, 6, 60, 36, 40, 90, 80, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Lazo de Orejas', pummel: 'Pellizco', f: 'Salida en Falso', b: 'Vuelta de Honor', u: 'Despegue', d: 'Bache' }),
  },
  model: {
    hip: 14,
    parts: [
      { name: 'pelvis', at: [0, 14, 0], build: (v) => {
        v.rbox(0, 0, 0, 6, 3.5, 5, 2.4, P.stripes('x', 9, SUIT, MAG, 2, 3));
        v.box(-7, 1, -6, 7, 2, 6, metal(CHROME), 'paint');
      } },
      { name: 'tail', parent: 'pelvis', at: [0, 1, -5], spring: { k: 90, d: 0.25, amt: 2, max: 0.6 }, build: (v) => {
        v.sph(0, 0, -2, 3.2, P.speckle(FUR, glow(STAR), 0.12, 44));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], build: (v) => {
        v.rbox(0, 6, 0, 6.5, 7, 5.2, 2.3, suit);
        v.box(-7, 1, -6, 7, 2, 6, MAG, 'paint');
        // collar
        v.torus('y', 0, 12, 0, 4.5, 1.4, P.stripes('x', 3, CYAN, SUIT));
        // star emblem
        const star = [[0, 9], [-1, 8], [0, 8], [1, 8], [-2, 7], [-1, 7], [0, 7], [1, 7], [2, 7], [-1, 6], [0, 6], [1, 6], [-1, 5], [1, 5]];
        for (const [x, y] of star) v.set(x, y, 6, glow(STAR));
      } },
      { name: 'scarf', parent: 'torso', at: [0, 11, -4], spring: { k: 60, d: 0.2, amt: 3, max: 0.9 }, build: (v) => {
        v.tube(0, 0, 0, 0, -3, -7, 2.4, 1.6, P.stripes('z', 3, MAG, shade(MAG, 0.8)));
        v.tube(0, -3, -7, 2, -6, -11, 1.6, 1, P.stripes('z', 3, MAG, shade(MAG, 0.8)));
      } },
      { name: 'head', parent: 'torso', at: [0, 13, 0.5], build: (v) => {
        v.rbox(0, 9, 0, 11.5, 10, 10, 2.25, fur);
        // cheek fluff
        v.sym(() => { v.ell(9, 4, 4, 4, 4, 4, fur); v.ell(11, 4, 2, 2.5, 3, 3, FUR); });
        // muzzle
        v.ell(0, 4.5, 8.5, 4.5, 3.2, 2.5, 0xffffff);
        v.ell(0, 6.5, 10.2, 1.5, 1, 1, gloss(PINK));
        mouth(v, 'smile', 0, 4, 10.5);
        v.box(-1, 2, 10, 0, 3, 10, 0xffffff); v.set(1, 2, 10, 0xffffff);
        // goggles on forehead
        v.box(-12, 14, -10, 12, 15, 10, P.stripes('x', 2, 0x31324a, 0x45465e), 'paint');
        v.sym(() => { v.cyl('z', 5, 15.5, 9, 3.2, 8, 11, metal(CHROME)); v.cyl('z', 5, 15.5, 9, 2.2, 11, 11, glassGlow(CYAN)); v.set(4, 16, 11, glow(0xffffff)); });
        // hair tuft
        v.tube(0, 18, 4, -2, 20, 7, 2, 0.8, FUR); v.tube(1, 18, 3, 3, 21, 5, 1.8, 0.7, FUR_D);
        blush(v, 7, 4, 8);
      } },
      ...eyes('head', 4.6, 7.5, 9.6, { w: 3, h: 4, iris: 0x8a4dff, iris2: 0x3ad7ff, sclera: null }, 0.2),
      // ears: two-segment spring chains, tips of stardust
      { name: 'earL', parent: 'head', at: [4, 18, -2], rot: [-0.25, 0, -0.22], spring: { k: 55, d: 0.18, amt: 2.5, max: 0.7 }, build: (v) => {
        v.tube(0, 0, 0, 0, 11, -1, 2.6, 3, fur);
        v.tube(0, 1, 1.5, 0, 10, 1, 1.4, 1.8, PINK);
      } },
      { name: 'earL2', parent: 'earL', at: [0, 11, -1], spring: { k: 45, d: 0.15, amt: 3, max: 0.9 }, build: (v) => {
        v.tube(0, 0, 0, 0, 9, -2, 3, 1.8, P.grad('y', 0, 10, [FUR, FUR, glow(0xd7a8ff), glow(0x9ee8ff), hot(0xfff3c0)]));
        v.tube(0, 0, 1.5, 0, 7, 0, 1.8, 1, PINK);
      } },
      { name: 'earR', parent: 'head', at: [-4, 18, -2], rot: [-0.35, 0, 0.3], spring: { k: 55, d: 0.18, amt: 2.5, max: 0.7 }, build: (v) => {
        v.tube(0, 0, 0, 0, 11, -1, 2.6, 3, fur);
        v.tube(0, 1, 1.5, 0, 10, 1, 1.4, 1.8, PINK);
      } },
      { name: 'earR2', parent: 'earR', at: [0, 11, -1], rot: [0.5, 0, 0.2], spring: { k: 45, d: 0.15, amt: 3, max: 0.9 }, build: (v) => {
        v.tube(0, 0, 0, 0, 9, -2, 3, 1.8, P.grad('y', 0, 10, [FUR, FUR, glow(0xd7a8ff), glow(0x9ee8ff), hot(0xfff3c0)]));
        v.tube(0, 0, 1.5, 0, 7, 0, 1.8, 1, PINK);
      } },
      { name: 'armL', parent: 'torso', at: [6.5, 10, 0], rot: [0, 0, 0.3], build: (v) => { v.tube(0, 0, 0, 0.5, -5, 0, 2, 1.8, suit); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -5, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 1.8, 2, fur);
        v.cyl('y', 0, 0, 0.5, 2.6, -4, -3, CYAN);
        v.rbox(0, -6, 0.5, 3, 2.8, 2.8, 2.5, P.tones(0xffffff, 2, 0.05));
      } },
      { name: 'armR', parent: 'torso', at: [-6.5, 10, 0], rot: [0, 0, -0.3], build: (v) => { v.tube(0, 0, 0, -0.5, -5, 0, 2, 1.8, suit); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -5, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 1.8, 2, fur);
        v.cyl('y', 0, 0, 0.5, 2.6, -4, -3, CYAN);
        v.rbox(0, -6, 0.5, 3, 2.8, 2.8, 2.5, P.tones(0xffffff, 2, 0.05));
      } },
      { name: 'legL', parent: 'pelvis', at: [3.5, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.6, suit); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: boot },
      { name: 'legR', parent: 'pelvis', at: [-3.5, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.6, suit); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: boot },
    ],
    sockets: {
      earTipL: { part: 'earL2', at: [0, 9, -2] }, earTipR: { part: 'earR2', at: [0, 9, -2] },
      thrustL: { part: 'shinL', at: [0, -6, -8] }, thrustR: { part: 'shinR', at: [0, -6, -8] },
    },
  },
  idle: {
    style: 'bounce', breathRate: 0.9, breath: 0.03, bob: 1.4, sway: 0.05, armSpread: 0.35, gestureEvery: 5, gesture: 'spinTrick', blinkEvery: 3,
    loops: [{ part: 'earL', axis: 'z', amp: 0.08, speed: 0.7 }, { part: 'earR', axis: 'z', amp: 0.08, speed: 0.6, phase: 1.3 }, { part: 'tail', axis: 'y', amp: 0.3, speed: 1.7 }],
  },
  fx: [
    { socket: 'earTipL', kind: 'glitter', color: 0xbfa8ff, color2: 0x6ff0ff, rate: 9, size: 0.07, speed: 0.25, spread: 1, life: 1.2, gravity: 0.1 },
    { socket: 'earTipR', kind: 'glitter', color: 0xfff07a, color2: 0xff86c8, rate: 9, size: 0.07, speed: 0.25, spread: 1, life: 1.2, gravity: 0.1 },
    { socket: 'thrustL', kind: 'sparks', color: 0x6ff0ff, rate: 6, size: 0.05, speed: 0.6, spread: 0.6, life: 0.4, gravity: 1 },
    { socket: 'thrustR', kind: 'sparks', color: 0x6ff0ff, rate: 6, size: 0.05, speed: 0.6, spread: 0.6, life: 0.4, gravity: 1 },
  ],
  skins: [
    { id: 'kometa_base', name: 'Piloto Estelar', rarity: 'comun', desc: 'El mono de carreras de su primera vuelta al sol.' },
    { id: 'kometa_menta', name: 'Menta Fresca', rarity: 'comun', desc: 'Pelaje menta y botas lima.', recolor: [{ hue: [240, 300], minSat: 0.2, setHue: 150 }, { hue: [340, 360], setHue: 80 }, { hue: [0, 20], setHue: 80 }] },
    { id: 'kometa_retro', name: 'Rally Retro', rarity: 'raro', desc: 'Casco con cuernos de gacela, dorsal 77 y bufanda de cuadros.' },
    { id: 'kometa_aurora', name: 'Aurora', rarity: 'epico', element: 'aurora', desc: 'Orejas de aurora boreal que ondulan como cortinas de luz.', recolor: [{ hue: [180, 200], setHue: 130 }, { hue: [300, 360], setHue: 280 }] },
    { id: 'kometa_oro', name: 'Trofeo Dorado', rarity: 'legendario', aura: 0xffd24a, desc: 'Cromada en oro con laureles y una estela de confeti dorado.' },
    { id: 'kometa_singular', name: 'Singularidad', rarity: 'mitico', aura: 0x9a5cff, element: 'agujero negro', desc: 'Una coneja de horizonte de sucesos: el espacio se curva a su paso y entra saliendo de un agujero de gusano.' },
  ],
  voice: { pitch: 1.6, timbre: 'agudo', sfx: 'Silbidos de cohete, campanitas estelares y derrapes.' },
  quotes: {
    intro: 'Cae del cielo como un meteorito, derrapa y se sopla el polvo de las botas.',
    victory: ['¿Ya? ¡Si ni había calentado!', 'Récord de vuelta. Otra vez.', '¡Pídeme un autógrafo… si me alcanzas!'],
    defeat: 'Aplaude con desgana mirando su reloj.',
  },
  animNotes: 'Todo es rebote y anticipación mínima: arranca en 2-3 frames, frena derrapando con chispas, las orejas siempre van con retraso (follow-through exagerado). Corre inclinada al 30° con los brazos hacia atrás estilo ninja.',
};
