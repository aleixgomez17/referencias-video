import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, shade, mv, grabKit, blush, mouth, INK } from './kit.ts';

const PINK = 0xff9ec7, PINK_L = 0xffc8e0, PINK_D = 0xe46fa3, BELLY = 0xffe2ee, EQ = [0x2bf5ff, 0x5b8cff, 0xb05bff, 0xff3db8, 0xffe14a];
const DARK = 0x231b33, SPK = 0x3a2f52, JACKET = 0x2b2350;

const skin = P.speckle(P.tones(PINK, 3, 0.07, 101), PINK_L, 0.06, 102);

/** External gill shaped like an equaliser: stacked glowing bars. */
function gill(name: string, at: [number, number, number], rot: [number, number, number], bars: number, phase: number): PartDef {
  return {
    name, parent: 'head', at, rot, spring: { k: 70, d: 0.25, amt: 1.5, max: 0.4 }, build: (v) => {
      v.tube(0, 0, 0, 0, bars * 2, 0, 1, 0.8, PINK_D);
      for (let i = 0; i < bars; i++) {
        const w = 1 + ((i + phase) % 3);
        v.box(1, i * 2 + 1, -1, 1 + w, i * 2 + 1, 0, glow(EQ[(i + phase) % EQ.length]));
      }
    },
  };
}

function speaker(v: Vox, x: number, y: number, r: number) {
  v.cyl('z', x, y, 0, r + 1, -2, 2, P.tones(SPK, 2, 0.08));
  v.cyl('z', x, y, 0, r, 2, 3, P.rings(x, y, 3, 1.4, 0x17121f, 0x2a2238));
  v.cyl('z', x, y, 0, r * 0.35, 3, 4, gloss(0x111));
  v.torus('z', x, y, 2.5, r + 0.5, 0.6, glow(EQ[0]));
}

export const bajo: CharacterDef = {
  id: 'bajo', num: 7, name: 'BAJO', epithet: 'DJ de las Profundidades',
  archetype: 'Ondas de sonido', weightClass: 'medio',
  bio: 'Ajolote DJ residente de la Discoteca Abisal. Sus branquias son un ecualizador vivo y su mochila, dos altavoces que hacen temblar el fondo del lago.',
  personality: 'Relajado, positivo y obsesionado con el ritmo. Todo lo convierte en un baile.',
  silhouette: 'Cabeza ancha y plana con seis branquias-ecualizador, sonrisa enorme, mochila de dos altavoces y cola gruesa con aleta.',
  palette: [PINK, BELLY, JACKET, EQ[0], EQ[3], EQ[4]],
  rim: 0xff4fc8, element: 'sonido', trail: 0x2bf5ff,
  stats: { weight: 92, walk: 0.95, run: 1.65, dashInitial: 1.7, air: 0.98, airAccel: 0.06, gravity: 0.11, fall: 1.7, fastFall: 2.7, jumps: 2, jumpH: 3.3, hopH: 1.45, jumpsquat: 4, traction: 0.1 },
  ratings: { power: 6, speed: 5, defense: 5, range: 7, recovery: 6, difficulty: 7 },
  passive: { name: 'Al Ritmo', desc: 'Suena un metrónomo a 120 BPM (las branquias parpadean). Atacar en el pulso (±4 frames) da +15 % de daño y deja una nota que se acumula: con 4 notas, el siguiente especial es doble.' },
  moves: {
    jab1: mv('Scratch', 'Golpe con la palma como quien rasca un vinilo.', 3, 2, 12, 2.5, 75, 20, 25),
    jab2: mv('Rewind', 'Rasca hacia atrás.', 3, 2, 12, 2.5, 75, 20, 25),
    jab3: mv('Drop', 'Onda de bajo frontal.', 6, 4, 20, 5, 40, 55, 72),
    ftilt: mv('Bajo Profundo', 'Patada con onda de graves.', 7, 4, 18, 9, 38, 35, 85),
    utilt: mv('Hi-Hat', 'Palmada por encima con chispas.', 5, 5, 15, 7, 92, 35, 88),
    dtilt: mv('Bombo', 'Golpe de cola al suelo que hace vibrar.', 6, 3, 16, 6, 70, 45, 55),
    dash: mv('Moonwalk Inverso', 'Se desliza bailando con el hombro por delante.', 8, 8, 22, 8, 50, 55, 70),
    fsmash: mv('Subwoofer', 'Los altavoces giran al frente y escupen una onda brutal.', 15, 5, 32, 16, 361, 40, 98, { tags: ['charge'] }),
    usmash: mv('Fuegos de Escenario', 'Columnas de luz y sonido hacia arriba.', 12, 8, 30, 15, 90, 30, 96, { tags: ['charge', 'multihit'] }),
    dsmash: mv('Breakbeat', 'Gira sobre la cabeza con ondas a ambos lados.', 11, 8, 30, 14, 30, 40, 90, { tags: ['charge'] }),
    nair: mv('Vinilo', 'Gira como un disco.', 5, 12, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Crossfader', 'Barrido frontal con la mano.', 7, 4, 18, 9, 45, 30, 88, { ll: 8 }),
    bair: mv('Coletazo', 'Cola gruesa hacia atrás.', 8, 3, 20, 12, 361, 25, 98, { ll: 10 }),
    uair: mv('Branquias Láser', 'Las branquias disparan un pulso hacia arriba.', 6, 5, 18, 8, 85, 30, 92, { ll: 7 }),
    dair: mv('Bass Drop', 'Cae con una onda sónica hacia abajo; meteórico.', 13, 5, 26, 11, 275, 25, 80, { ll: 14, tags: ['spike'] }),
    nspec: mv('Onda Sónica', 'Dispara un anillo de sonido que crece con la distancia.', 12, 40, 22, 7, 45, 40, 55, { tags: ['projectile'] }),
    sspec: mv('Muro de Altavoces', 'Planta un altavoz que emite pulsos 4 s.', 16, 240, 22, 3, 60, 40, 30, { tags: ['trap'] }),
    uspec: mv('Cohete de Graves', 'Los altavoces apuntan al suelo y lo impulsan con una onda.', 8, 16, 26, 8, 80, 50, 60, { tags: ['recovery'] }),
    dspec: mv('Cambio de Pista', 'Cambia el BPM (90/120/150): más rápido, menos daño por nota.', 10, 1, 16, 0, 0, 0, 0, { tags: ['utility'] }),
    super: mv('Fiesta Final', 'Bajo pincha en una cabina gigante; el escenario se convierte en discoteca y cada beat es una explosión.', 8, 80, 50, 36, 70, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Abrazo de Pista', pummel: 'Beat', f: 'Pase de Baile', b: 'Giro Vuelta', u: 'Al Escenario', d: 'Mosh Pit' }),
  },
  model: {
    hip: 12,
    parts: [
      { name: 'pelvis', at: [0, 12, 0], build: (v) => {
        v.ell(0, 0, 0, 7, 4, 6, skin);
        // baggy shorts
        v.rbox(0, -1, 0, 7.5, 3.5, 6.5, 2.6, P.stripes('y', 3, JACKET, shade(JACKET, 1.3)));
      } },
      { name: 'tail', parent: 'pelvis', at: [0, -1, -5], rot: [0.3, 0, 0], spring: { k: 50, d: 0.2, amt: 2, max: 0.5 }, build: (v) => {
        v.tube(0, 0, 0, 0, -2, -10, 3.5, 1.2, skin);
        for (let z = -2; z >= -11; z--) { const h = Math.round(3 * Math.sin((-z / 11) * Math.PI)); v.box(0, -1 + z * 0.2, z, 0, 1 + h + z * 0.2, z, glow(0xffb0d8)); }
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], build: (v) => {
        v.rbox(0, 5, 0, 7, 6, 5.5, 2.4, skin);
        v.ell(0, 4, 3.5, 5, 5, 3, BELLY);
        // open bomber jacket
        v.rbox(0, 5, 0, 7.8, 6.2, 6.2, 2.6, P.stripes('y', 4, JACKET, shade(JACKET, 1.25)), 'add');
        v.box(-3, -1, 3, 3, 12, 8, 0, 'sub');
        v.ell(0, 4, 3, 5, 5, 3, BELLY, 'under');
        v.box(-4, 11, -7, 4, 12, 7, 0x3fd8ff, 'paint');
        // headphones around the neck
        v.torus('y', 0, 11, 0, 6, 1, metal(0x2a2a36));
        v.sym(() => { v.cyl('x', 6, 11, 3, 2.4, 5, 7, metal(0x2a2a36)); v.cyl('x', 6, 11, 3, 1.4, 7, 8, glow(EQ[3])); });
      } },
      { name: 'speakers', parent: 'torso', at: [0, 6, -7], spring: { k: 90, d: 0.3, amt: 1, max: 0.2 }, build: (v) => {
        v.rbox(0, 0, -1, 10, 6, 3, 3, P.tones(DARK, 2, 0.1));
        v.sym(() => speaker(v, 5, 0, 4));
        v.box(-1, -5, 2, 1, 5, 2, glow(EQ[4]));
        // flip the cones to face backwards
      }, rot: [0, Math.PI, 0] },
      { name: 'head', parent: 'torso', at: [0, 11, 0.5], build: (v) => {
        v.rbox(0, 6, 0, 12, 7.5, 9, 2.3, skin);
        v.ell(0, 3, 5, 9, 4, 5, P.tones(PINK_L, 2, 0.05));
        // huge smile
        for (let x = -6; x <= 6; x++) v.set(x, 2 + Math.round(((x * x) / 36) * 2), 9, INK);
        v.box(-4, 1, 9, 4, 1, 9, 0xff5c8a);
        blush(v, 7, 4, 8);
        // backwards cap
        v.ell(0, 12, -1, 9.5, 3.5, 8.5, P.stripes('x', 4, 0x2bf5ff, 0x1fb8c8));
        v.box(-4, 11, -11, 4, 12, -7, 0x1fb8c8);
        v.set(0, 15, -1, glow(EQ[4]));
      } },
      ...eyes('head', 6, 7, 8.6, { w: 1.6, h: 1.8, iris: 0x2a1530, sclera: null }, 0.3),
      gill('gillL1', [10, 9, -1], [0, 0, -0.5], 4, 0), gill('gillL2', [11, 6, -2], [0, 0, -1.2], 3, 1), gill('gillL3', [10, 3, -2], [0, 0, -1.9], 3, 2),
      gill('gillR1', [-10, 9, -1], [0, Math.PI, -0.5], 4, 2), gill('gillR2', [-11, 6, -2], [0, Math.PI, -1.2], 3, 0), gill('gillR3', [-10, 3, -2], [0, Math.PI, -1.9], 3, 1),
      { name: 'armL', parent: 'torso', at: [7, 9, 0], rot: [0, 0, 0.35], build: (v) => { v.tube(0, 0, 0, 0.5, -5, 0, 2.4, 2, P.stripes('y', 4, JACKET, shade(JACKET, 1.25))); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0.5, 1.8, 1.8, skin); v.sym(() => { v.tube(0, -3, 0.5, 1.2, -6, 1.5, 0.7, 0.5, skin); }); v.tube(0, -3, 0.5, 0, -6.5, 1.5, 0.7, 0.5, skin); } },
      { name: 'armR', parent: 'torso', at: [-7, 9, 0], rot: [0, 0, -0.35], build: (v) => { v.tube(0, 0, 0, -0.5, -5, 0, 2.4, 2, P.stripes('y', 4, JACKET, shade(JACKET, 1.25))); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0.5, 1.8, 1.8, skin); v.sym(() => { v.tube(0, -3, 0.5, 1.2, -6, 1.5, 0.7, 0.5, skin); }); v.tube(0, -3, 0.5, 0, -6.5, 1.5, 0.7, 0.5, skin); } },
      { name: 'legL', parent: 'pelvis', at: [4, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.6, 2.2, skin); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.2, 2.2, skin); v.rbox(0, -5, 1.5, 3.4, 2.2, 4.6, 2.5, P.stripes('z', 3, 0xffffff, 0x2bf5ff)); v.box(-3, -7, -3, 3, -7, 6, 0xff3db8, 'paint'); } },
      { name: 'legR', parent: 'pelvis', at: [-4, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.6, 2.2, skin); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.2, 2.2, skin); v.rbox(0, -5, 1.5, 3.4, 2.2, 4.6, 2.5, P.stripes('z', 3, 0xffffff, 0x2bf5ff)); v.box(-3, -7, -3, 3, -7, 6, 0xff3db8, 'paint'); } },
    ],
    sockets: { speakerL: { part: 'speakers', at: [5, 0, 4] }, speakerR: { part: 'speakers', at: [-5, 0, 4] } },
  },
  idle: {
    style: 'stand', breathRate: 1.0, breath: 0.03, bob: 1.0, sway: 0.06, armSpread: 0.25, gestureEvery: 5, gesture: 'dance', blinkEvery: 3.5,
    loops: [
      { part: 'gillL1', axis: 'z', amp: 0.18, speed: 2 }, { part: 'gillL2', axis: 'z', amp: 0.18, speed: 2, phase: 0.6 }, { part: 'gillL3', axis: 'z', amp: 0.18, speed: 2, phase: 1.2 },
      { part: 'gillR1', axis: 'z', amp: 0.18, speed: 2, phase: 0.3 }, { part: 'gillR2', axis: 'z', amp: 0.18, speed: 2, phase: 0.9 }, { part: 'gillR3', axis: 'z', amp: 0.18, speed: 2, phase: 1.5 },
      { part: 'head', axis: 'x', amp: 0.06, speed: 2 }, { part: 'tail', axis: 'y', amp: 0.3, speed: 1 },
    ],
  },
  fx: [
    { socket: 'speakerL', kind: 'notes', color: 0x2bf5ff, color2: 0xff3db8, rate: 2, size: 0.16, speed: 0.5, spread: 0.6, life: 2, gravity: -0.05 },
    { socket: 'speakerR', kind: 'notes', color: 0xffe14a, color2: 0xb05bff, rate: 2, size: 0.16, speed: 0.5, spread: 0.6, life: 2, gravity: -0.05 },
  ],
  skins: [
    { id: 'bajo_base', name: 'DJ Rosa', rarity: 'comun', desc: 'Branquias de neón y gorra hacia atrás.' },
    { id: 'bajo_leucistico', name: 'Leucístico', rarity: 'comun', desc: 'Blanco perla con branquias rojas.', recolor: [{ hue: [300, 360], minSat: 0.3, sat: 0.2, light: 1.2 }] },
    { id: 'bajo_retro', name: 'Disco 78', rarity: 'raro', desc: 'Afro de purpurina, cuello de pico y bola de discoteca en la mochila.' },
    { id: 'bajo_lofi', name: 'Lo-Fi Lluvioso', rarity: 'epico', element: 'lluvia', desc: 'Sudadera, auriculares grandes y nubes de lluvia que caen al ritmo.', recolor: [{ hue: [300, 360], setHue: 220, sat: 0.5 }] },
    { id: 'bajo_oro', name: 'Disco de Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Ajolote chapado en oro con vinilos dorados orbitando.' },
    { id: 'bajo_cosmos', name: 'Frecuencia Cósmica', rarity: 'mitico', aura: 0xb05bff, element: 'cosmos', desc: 'Se convierte en una nebulosa con forma de ajolote; sus ondas son anillos planetarios.' },
  ],
  voice: { pitch: 1.05, timbre: 'burbuja', sfx: 'Scratches, bombos, efectos de filtro y burbujas.' },
  quotes: { intro: 'Cae de techo sobre una plataforma con focos, hace scratch y suena un drop.', victory: ['¡Eso es lo que yo llamo un DROP!', 'Gracias, ¡buenas noches, abismo!', '¡Otra! ¡Otra!'], defeat: 'Aplaude al ritmo, sin perder el compás.' },
  animNotes: 'Todo sincronizado al BPM: el idle rebota al pulso, los ataques acaban en el beat. Cabeceo constante. Las branquias se animan como barras de ecualizador (escala, no rotación).',
};
