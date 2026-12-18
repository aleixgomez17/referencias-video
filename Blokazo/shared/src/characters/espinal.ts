import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, metal, gloss, shade, mv, grabKit, mouth, INK } from './kit.ts';

const GREEN = 0x3fae4f, GREEN_D = 0x2a7f3a, GREEN_L = 0x6fd36a, SPINE = 0xfff1c2, FLOWER = 0xff5fa8, FLOWER_L = 0xff9ccc, POLLEN = 0xffd23a;
const SAND = 0xe3b06e, SAND_D = 0xc48a4a, SAND_L = 0xf3d199, GOLD = 0xffcc33, RED = 0xd9343a, WHITE = 0xfaf6ee;

/** Saguaro skin: vertical ribs + sparse white spines. */
const cactus = (seed: number) => P.speckle(P.stripes('x', 4, P.tones(GREEN, 3, 0.08, seed), GREEN_D, 1), SPINE, 0.05, seed + 1);
const sandstone = P.stripes('y', 2, P.tones(SAND, 2.5, 0.08, 71), P.tones(SAND_D, 2, 0.06, 72), 1);

function glove(v: Vox, sx: number) {
  v.rbox(0, -5, 1, 5.5, 5, 5.5, 2.4, sandstone);
  v.rbox(sx * 3, -4, 4, 2.5, 2.5, 2.5, 2.4, P.stripes('y', 2, SAND_L, SAND));
  v.cyl('y', 0, 0, 1, 4.5, 0, 1, RED);
  v.box(-5, -1, -5, 5, 1, 7, WHITE, 'paint');
}

export const espinal: CharacterDef = {
  id: 'espinal', num: 4, name: 'ESPINAL', epithet: 'El Campeón del Desierto',
  archetype: 'Rushdown', weightClass: 'medio',
  bio: 'Cactus saguaro que se entrenó a puñetazos contra las tormentas de arena. Campeón invicto de la Copa Oasis tres años seguidos (nadie más se presentó).',
  personality: 'Fanfarrón, noble y con corazón de flor. Saluda al público antes de cada asalto.',
  silhouette: 'Tronco musculoso en forma de barril con brazos de saguaro alzados, guantes de arenisca gigantes y una flor rosa en la coronilla.',
  palette: [GREEN, GREEN_D, FLOWER, SAND, GOLD, RED],
  rim: 0xff7ab8, element: 'arena', trail: 0xffc27a,
  stats: { weight: 98, walk: 1.05, run: 1.9, dashInitial: 2.0, air: 0.95, airAccel: 0.06, gravity: 0.125, fall: 1.9, fastFall: 2.9, jumps: 2, jumpH: 3.2, hopH: 1.4, jumpsquat: 4, traction: 0.11 },
  ratings: { power: 7, speed: 7, defense: 6, range: 4, recovery: 5, difficulty: 3 },
  passive: { name: 'Piel de Espinas', desc: 'Quien le agarre o le golpee con un ataque cuerpo a cuerpo sin arma recibe 1,5 % por pinchazo. Al quedar por debajo del 50 % de daño de su rival, sus golpes de puño ganan +1 frame de hitstun (presión).' },
  moves: {
    jab1: mv('Jab', 'Directo de izquierda, salida en 2 frames.', 2, 2, 10, 2, 75, 15, 20),
    jab2: mv('Cross', 'Directo de derecha.', 3, 2, 12, 2.5, 75, 15, 22),
    jab3: mv('Gancho del Oasis', 'Gancho al hígado que dobla al rival.', 4, 3, 18, 5, 50, 50, 75),
    ftilt: mv('Uno-Dos Arenoso', 'Doble directo avanzando.', 5, 6, 16, 8, 40, 30, 85, { tags: ['multihit'] }),
    utilt: mv('Uppercut Corto', 'Gancho ascendente para combos.', 4, 4, 14, 7, 88, 40, 80),
    dtilt: mv('Al Cuerpo', 'Golpe bajo agachado.', 4, 3, 12, 6, 75, 40, 55),
    dash: mv('Embestida de Campeón', 'Hombro por delante con el cinturón brillando.', 7, 6, 22, 9, 50, 60, 70),
    fsmash: mv('KO del Siglo', 'Superman punch: salta y descarga el guante de arenisca.', 14, 3, 30, 17, 361, 40, 100, { tags: ['charge'] }),
    usmash: mv('Gancho al Cielo', 'Uppercut de cuerpo entero que suelta pétalos.', 11, 4, 30, 16, 90, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Terremoto de Puños', 'Golpea el suelo con los dos guantes.', 12, 4, 30, 14, 25, 45, 92, { tags: ['charge'] }),
    nair: mv('Bola de Espinas', 'Se encoge y las espinas salen disparadas.', 4, 8, 16, 8, 361, 25, 80, { ll: 7 }),
    fair: mv('Directo Aéreo', 'Puñetazo frontal en el aire.', 6, 3, 18, 9, 45, 30, 90, { ll: 8 }),
    bair: mv('Revés Saguaro', 'Revés giratorio hacia atrás.', 7, 3, 20, 12, 361, 25, 98, { ll: 10 }),
    uair: mv('Flor Cortante', 'La flor de la cabeza gira como una sierra.', 5, 6, 16, 7, 85, 30, 90, { ll: 6, tags: ['multihit'] }),
    dair: mv('Martillo de Arena', 'Doble puño hacia abajo, meteórico.', 12, 4, 26, 12, 270, 20, 80, { ll: 14, tags: ['spike'] }),
    nspec: mv('Espinas al Viento', 'Sacude el cuerpo y dispara una ráfaga corta de espinas.', 9, 20, 18, 1.5, 60, 10, 10, { tags: ['projectile', 'multihit'] }),
    sspec: mv('Gancho Tornado', 'Avanza girando con un gancho cargado. Superarmadura en el primer giro.', 12, 10, 26, 13, 45, 50, 80, { tags: ['armor'] }),
    uspec: mv('Cohete de Raíz', 'Las raíces lo propulsan con un uppercut ascendente.', 4, 14, 28, 9, 85, 45, 70, { tags: ['recovery'] }),
    dspec: mv('Guardia de Campeón', 'Bloqueo con los guantes; si recibe un golpe, contragolpea con un gancho.', 5, 20, 24, 11, 40, 55, 80, { tags: ['counter'] }),
    super: mv('Combate de Campeonato', 'Suena la campana: un ring aparece, 12 golpes de combo y un uppercut final mientras cae confeti de pétalos.', 4, 8, 60, 38, 80, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Clinch', pummel: 'Cabezazo Espinoso', f: 'Directo de Salida', b: 'Suplex del Desierto', u: 'Flor de Lis', d: 'Cuenta Atrás' }),
  },
  model: {
    hip: 12,
    parts: [
      { name: 'pelvis', at: [0, 12, 0], build: (v) => {
        // terracotta boxing trunks with a pot rim
        v.rbox(0, -1, 0, 9, 4, 7.5, 2.6, P.stripes('y', 6, 0xd9653b, 0xb84f2c, 1));
        v.box(-9, 2, -8, 9, 3, 8, 0xf0a070, 'paint');
        v.sym(() => v.box(8, -4, -2, 9, 2, 2, WHITE, 'paint'));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.rbox(0, 8, 0, 10.5, 9, 8.5, 2.4, cactus(73));
        // pecs + abs
        v.sym(() => v.ell(4.5, 11, 6.5, 4.5, 3.5, 2.5, P.tones(GREEN_L, 2, 0.05, 74)));
        for (const y of [3, 6]) v.sym(() => v.ell(2, y, 7, 2, 1.4, 1.5, GREEN_L));
        // champion belt
        v.cyl('y', 0, 0, 0, 11, -1, 1.5, P.stripes('x', 4, RED, shade(RED, 0.8)), 'add', 9);
        v.rbox(0, 0.5, 9, 4.5, 3, 1.5, 3, P.rings(0, 0.5, 10, 1.5, metal(GOLD), metal(shade(GOLD, 0.8))));
        v.set(0, 1, 11, glow(0xff5fa8)); v.set(0, 0, 11, glow(0xff5fa8));
        v.sym(() => { v.rbox(7, 0.5, 8, 2, 2, 1, 3, metal(GOLD)); });
      } },
      { name: 'head', parent: 'torso', at: [0, 16, 0.5], build: (v) => {
        v.rbox(0, 6, 0, 9.5, 8, 8.5, 2.2, cactus(75));
        // brow and jaw
        v.box(-7, 9, 7, 7, 10, 8, GREEN_D);
        mouth(v, 'smirk', 0, 3, 8.5);
        v.set(-1, 3, 9, 0xffffff); v.set(-2, 3, 9, 0xffffff);
        // band-aid
        v.box(5, 2, 8, 7, 3, 8, 0xf3c9a0); v.set(6, 2, 9, 0xd8a57a);
      } },
      ...eyes('head', 3.8, 6.5, 8.4, { w: 2.5, h: 2.5, iris: 0x2a1a0a, iris2: 0x6b3d1a, sclera: 0xffffff, angry: 1 }, 0.2),
      { name: 'flower', parent: 'head', at: [1, 14, 0], spring: { k: 70, d: 0.25, amt: 2, max: 0.4 }, build: (v) => {
        for (let a = 0; a < 6; a++) {
          const t = (a / 6) * Math.PI * 2;
          v.ell(Math.round(Math.cos(t) * 4), 1, Math.round(Math.sin(t) * 4), 3, 1.4, 3, P.grad('y', 0, 2, [FLOWER, FLOWER_L]));
        }
        v.sph(0, 2, 0, 2, P.speckle(gloss(POLLEN), glow(0xfff6a0), 0.3, 76));
      } },
      { name: 'armL', parent: 'torso', at: [10, 12, 0], rot: [0, 0, 0.5], build: (v) => { v.tube(0, 0, 0, 3, -6, 0, 3.5, 3, cactus(77)); } },
      { name: 'foreL', parent: 'armL', at: [3, -6, 0], rot: [0, 0, -0.9], build: (v) => { v.tube(0, 0, 0, 0, -5, 1, 3, 3.2, cactus(78)); glove(v, 1); } },
      { name: 'armR', parent: 'torso', at: [-10, 12, 0], rot: [0, 0, -0.5], build: (v) => { v.tube(0, 0, 0, -3, -6, 0, 3.5, 3, cactus(79)); } },
      { name: 'foreR', parent: 'armR', at: [-3, -6, 0], rot: [0, 0, 0.9], build: (v) => { v.tube(0, 0, 0, 0, -5, 1, 3, 3.2, cactus(80)); glove(v, -1); } },
      { name: 'legL', parent: 'pelvis', at: [4.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.4, 3, cactus(81)); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0, 3, 3, cactus(82));
        v.rbox(0, -5.5, 1.5, 3.8, 2.5, 5, 2.6, P.stripes('y', 2, RED, WHITE));
        v.box(-4, -8, -4, 4, -8, 7, 0x3a2a2a, 'paint');
      } },
      { name: 'legR', parent: 'pelvis', at: [-4.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.4, 3, cactus(83)); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0, 3, 3, cactus(84));
        v.rbox(0, -5.5, 1.5, 3.8, 2.5, 5, 2.6, P.stripes('y', 2, RED, WHITE));
        v.box(-4, -8, -4, 4, -8, 7, 0x3a2a2a, 'paint');
      } },
    ],
    sockets: { flower: { part: 'flower', at: [0, 3, 0] }, gloveL: { part: 'foreL', at: [0, -6, 2] }, gloveR: { part: 'foreR', at: [0, -6, 2] } },
  },
  idle: { style: 'bounce', breathRate: 0.8, breath: 0.03, bob: 0.9, sway: 0.03, armSpread: 0.15, gestureEvery: 4.5, gesture: 'punchCombo', blinkEvery: 4 },
  fx: [
    { socket: 'flower', kind: 'petals', color: 0xff7ab8, color2: 0xffb0d6, rate: 1.5, size: 0.08, speed: 0.3, spread: 1, life: 2.5, gravity: 0.15 },
    { socket: 'gloveL', kind: 'dust', color: 0xe8c08a, rate: 1.5, size: 0.18, speed: 0.2, spread: 0.8, life: 1, gravity: 0.2 },
  ],
  skins: [
    { id: 'espinal_base', name: 'Campeón', rarity: 'comun', desc: 'El aspirante convertido en leyenda.' },
    { id: 'espinal_nopal', name: 'Nopal', rarity: 'comun', desc: 'Verde azulado y flor amarilla.', recolor: [{ hue: [80, 160], setHue: 170 }, { hue: [300, 360], setHue: 50 }] },
    { id: 'espinal_luchador', name: 'Luchador Enmascarado', rarity: 'raro', desc: 'Máscara de lucha libre, capa con flecos y botas altas.' },
    { id: 'espinal_cristal', name: 'Cactus de Cuarzo', rarity: 'epico', element: 'cristal', desc: 'Cuerpo de cuarzo rosa con espinas de cristal que reflejan la luz.', recolor: [{ hue: [80, 160], setHue: 320, light: 1.3 }] },
    { id: 'espinal_oro', name: 'Cinturón de Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Oro macizo y flor de rubí.' },
    { id: 'espinal_tormenta', name: 'Espíritu de la Tormenta de Arena', rarity: 'mitico', aura: 0xffb347, element: 'tormenta', desc: 'Se convierte en un coloso de arena con un ojo de tormenta en el pecho; entra emergiendo de un remolino.' },
  ],
  voice: { pitch: 0.9, timbre: 'grave', sfx: 'Golpes de cuero acolchado, campana de ring y crujir de arena.' },
  quotes: { intro: 'Suena una campana; entra boxeando a la sombra y saluda al público.', victory: ['¡Y SIGUE SIENDO CAMPEÓN!', '¿Quién es el siguiente?', 'Nada pincha como la victoria.'], defeat: 'Aplaude de verdad: respeta a un buen rival.' },
  animNotes: 'Siempre en guardia de boxeo, rebotando sobre las puntas. Golpes con rotación de cadera clara (anticipación en la cadera, no en el brazo). La flor tiene follow-through en cada golpe.',
};
