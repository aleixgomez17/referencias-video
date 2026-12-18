import { CharacterDef } from './types.ts';
import { P, Vox, eyes, eye, glow, hot, metal, gloss, shade, mv, grabKit, INK } from './kit.ts';

const SHARK = 0x5d7b96, SHARK_D = 0x435c74, BELLY = 0xe6edf2, CORAL = 0xff6b4a, CORAL_L = 0xff9a7a, CORAL_P = 0xff5c9a;
const SAIL = 0xe9dcc0, SAIL_D = 0xcdbb98, GOLD = 0xffc93d, IRON = 0x4a4e58, RUST = 0x9a5a34, ROPE = 0xc9a46a, BANDANA = 0xc8243a;

const hide = P.dirtBelow(P.speckle(P.tones(SHARK, 3, 0.08, 111), shade(SHARK, 1.12), 0.05, 112), -100, 1);
const coral = P.spots(P.tones(CORAL, 2, 0.12, 113), CORAL_P, 1.8, 0.72, 114);

function barnacles(v: Vox, x: number, y: number, z: number) { v.sph(x, y, z, 1.2, 0xd9d2c0); v.set(x, y + 1, z, 0x6b6458); }

export const marejada: CharacterDef = {
  id: 'marejada', num: 8, name: 'MAREJADA', epithet: 'Capitán del Arrecife',
  archetype: 'Pesado de alcance', weightClass: 'pesado',
  bio: 'Tiburón martillo capitán de un galeón hundido. Lleva una armadura de coral que le creció encima en cien años de naufragio y un ancla atada a una cadena.',
  personality: 'Bravucón, leal a su tripulación y supersticioso. Canta saloma mientras pelea.',
  silhouette: 'Cabeza en martillo inconfundible con ojos en los extremos, aleta dorsal atravesando una capa-vela remendada y un ancla gigante con cadena.',
  palette: [SHARK, BELLY, CORAL, SAIL, GOLD, IRON],
  rim: 0x3fd0ff, element: 'agua', trail: 0x7fe6ff,
  stats: { weight: 118, walk: 0.78, run: 1.45, dashInitial: 1.55, air: 0.9, airAccel: 0.045, gravity: 0.11, fall: 1.8, fastFall: 2.75, jumps: 2, jumpH: 3.1, hopH: 1.35, jumpsquat: 5, traction: 0.1 },
  ratings: { power: 9, speed: 3, defense: 8, range: 9, recovery: 4, difficulty: 5 },
  passive: { name: 'Coraza de Coral', desc: 'Sus ataques smash tienen superarmadura durante la carga (aguanta golpes de hasta 12 %). Cada golpe aguantado rompe un trozo de coral: 3 trozos por stock.' },
  moves: {
    jab1: mv('Garfio', 'Golpe con el puño de coral.', 5, 2, 14, 3, 75, 25, 30),
    jab2: mv('Cadenazo', 'Látigo corto de cadena.', 6, 3, 16, 3.5, 70, 25, 30),
    jab3: mv('¡Al Abordaje!', 'Barrido con el ancla.', 9, 4, 26, 7, 40, 60, 88),
    ftilt: mv('Ancla Lateral', 'Balanceo horizontal del ancla, alcance enorme.', 12, 4, 24, 12, 38, 40, 92),
    utilt: mv('Aleta Dorsal', 'Cabezazo de aleta hacia arriba.', 9, 5, 22, 11, 90, 40, 100),
    dtilt: mv('Arrastre de Cadena', 'Barre el suelo con la cadena.', 10, 6, 22, 9, 30, 45, 65),
    dash: mv('Embestida de Proa', 'Carga con la cabeza-martillo.', 11, 8, 30, 12, 45, 70, 78),
    fsmash: mv('Ancla Echada', 'Lanza el ancla hacia delante con toda la cadena.', 19, 5, 40, 22, 40, 40, 100, { tags: ['charge', 'armor'] }),
    usmash: mv('Tromba', 'Gira el ancla sobre la cabeza levantando un remolino.', 16, 10, 38, 19, 88, 35, 98, { tags: ['charge', 'armor', 'multihit'] }),
    dsmash: mv('Rompeolas', 'Clava el ancla y estallan olas a ambos lados.', 17, 5, 40, 18, 25, 45, 95, { tags: ['charge', 'armor'] }),
    nair: mv('Remolino', 'Gira con la cadena extendida.', 8, 12, 26, 10, 361, 30, 92, { ll: 12 }),
    fair: mv('Ancla Pendular', 'Arco frontal con el ancla.', 14, 5, 30, 15, 45, 30, 96, { ll: 16 }),
    bair: mv('Coletazo', 'Golpe de cola de tiburón.', 10, 3, 24, 14, 361, 25, 100, { ll: 12 }),
    uair: mv('Martillazo', 'Cabezazo de martillo hacia arriba.', 9, 5, 24, 12, 85, 30, 98, { ll: 11 }),
    dair: mv('Fondeo', 'El ancla cae en picado bajo él.', 17, 8, 36, 16, 270, 20, 85, { ll: 22, tags: ['spike'] }),
    nspec: mv('Cañonazo', 'Saca un cañón de la capa y dispara una bala lenta.', 20, 60, 28, 13, 40, 50, 75, { tags: ['projectile'] }),
    sspec: mv('Garfio de Abordaje', 'Lanza el ancla como garfio: agarra al rival o al borde.', 14, 14, 30, 6, 45, 0, 0, { tags: ['command-grab', 'tether'] }),
    uspec: mv('Tromba Marina', 'Una columna de agua lo eleva girando.', 10, 22, 30, 9, 80, 55, 60, { tags: ['recovery', 'multihit'] }),
    dspec: mv('Marea Alta', 'Golpea el suelo: una ola avanza empujando.', 18, 30, 26, 8, 30, 70, 40, { tags: ['projectile'] }),
    super: mv('El Holandés Coralino', 'Su galeón fantasma emerge del fondo, dispara una andanada de 12 cañones y embiste al rival.', 10, 60, 70, 42, 45, 100, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Mandíbula', pummel: 'Mordisco', f: 'Por la Borda', b: 'Tabla del Pirata', u: 'Géiser', d: 'Al Fondo' }),
  },
  model: {
    hip: 16,
    parts: [
      { name: 'pelvis', at: [0, 16, 0], build: (v) => {
        v.rbox(0, 0, 0, 9, 5, 7.5, 2.6, hide);
        v.box(-10, 1, -8, 10, 3, 8, P.stripes('x', 5, 0x5a3a22, 0x3f2814), 'paint');
        v.rbox(0, 2, 8, 3, 2.4, 1.2, 3, metal(GOLD));
        // ragged trousers
        v.box(-10, -5, -8, 10, 0, 8, P.stripes('y', 2, 0x2f4c7a, 0x263f66), 'paint');
      } },
      { name: 'tail', parent: 'pelvis', at: [0, 0, -7], rot: [0.6, 0, 0], spring: { k: 45, d: 0.2, amt: 2, max: 0.5 }, build: (v) => {
        v.tube(0, 0, 0, 0, -1, -9, 3.5, 1.5, hide);
        v.tube(0, -1, -9, 0, 6, -14, 1.5, 0.6, hide); v.tube(0, -1, -9, 0, -5, -12, 1.3, 0.6, hide);
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 4, 0], build: (v) => {
        v.rbox(0, 9, 0, 13, 10, 9.5, 2.4, hide);
        v.ell(0, 8, 5, 9, 8, 5, P.tones(BELLY, 2.5, 0.05));
        // gill slits
        v.sym(() => { for (const z of [-2, 0, 2]) v.box(12, 12, z, 13, 16, z, SHARK_D); });
        // coral pauldrons and chest
        v.sym(() => {
          v.ell(12, 17, 0, 6, 4, 6.5, coral);
          for (const [x, y, z] of [[14, 21, 2], [11, 21, -3], [16, 19, -2], [13, 20, 4]]) v.tube(x, y - 2, z, x + 1, y + 2, z + 1, 1.3, 0.8, P.grad('y', y - 2, y + 2, [CORAL, CORAL_L, 0xffd2c0]));
          barnacles(v, 10, 4, 7); barnacles(v, 8, 15, 8);
        });
        // bandolier with gold buttons
        for (let i = -9; i <= 9; i++) v.set(i, 9 + Math.round(i * 0.7), 10, 0x5a3a22);
        for (let i = -9; i <= 9; i += 3) v.set(i, 9 + Math.round(i * 0.7), 11, metal(GOLD));
      } },
      { name: 'sail', parent: 'torso', at: [0, 17, -9], rot: [0.15, 0, 0], spring: { k: 30, d: 0.2, amt: 2.5, max: 0.5 }, build: (v) => {
        for (let y = -20; y <= 0; y++) {
          const w = 12 + Math.round((-y) * 0.3);
          const z = Math.round(-2 * Math.sin((-y / 20) * Math.PI));
          v.box(-w, y, z - 1, w, y, z, P.checker(5, P.tones(SAIL, 3, 0.06), SAIL_D));
        }
        // patches and stitched hem
        v.box(3, -12, -3, 7, -8, 1, 0xb98d5a, 'paint'); v.box(-8, -6, -3, -5, -3, 1, 0x8faacc, 'paint');
        v.box(-16, -20, -3, 16, -20, 1, P.stripes('x', 2, ROPE, SAIL_D), 'paint');
        // spar (yard) across the shoulders
        v.cyl('x', 0, 0, 0, 1.2, -15, 15, 0x6b4426);
      } },
      { name: 'fin', parent: 'torso', at: [0, 16, -8], build: (v) => {
        for (let y = 0; y <= 10; y++) { const zz = Math.round(y * 0.7); v.box(-1, y, -zz - (10 - y) * 0.5, 1, y, -zz + 1, hide); }
      } },
      { name: 'head', parent: 'torso', at: [0, 19, 1], build: (v) => {
        v.rbox(0, 5, 2, 8, 6, 9, 2.3, hide);
        // the hammer
        v.rbox(0, 8, 4, 18, 3.5, 4.5, 2.6, hide);
        v.ell(0, 3, 8, 7, 3, 3, P.tones(BELLY, 2, 0.04));
        // toothy grin
        for (let x = -6; x <= 6; x++) { v.set(x, 2, 10, INK); if (x % 2 === 0) v.set(x, 3, 10, 0xffffff); if (x % 2 !== 0) v.set(x, 1, 10, 0xffffff); }
        // bandana + small tricorn
        v.box(-8, 11, -7, 8, 12, 11, P.spots(BANDANA, 0xffffff, 1.5, 0.78), 'paint');
        v.tube(-6, 12, -6, -10, 8, -10, 1.2, 0.6, BANDANA);
        v.rbox(0, 14, 2, 7, 1.5, 7, 3, 0x2a2230); v.cone(0, 2, 14, 18, 5, 3, 0x2a2230);
        v.box(-7, 14, 8, 7, 14, 8, metal(GOLD));
      } },
      { name: 'eyeL', parent: 'head', at: [18.5, 8, 4], rot: [0, Math.PI / 2, 0], build: eye({ w: 2, h: 2.5, iris: 0xffcf3a, iris2: 0xfff2a0, sclera: null, glowIris: true }), tags: ['eye', 'blink'] },
      { name: 'patch', parent: 'head', at: [-18.5, 8, 4], build: (v) => { v.rbox(0, 0, 0, 1, 3, 3, 3, 0x1a1420); v.box(1, 2, -5, 1, 2, 5, 0x1a1420); } },
      { name: 'armL', parent: 'torso', at: [13, 15, 0], rot: [0, 0, 0.35], build: (v) => { v.tube(0, 0, 0, 2, -9, 0, 4.5, 3.6, hide); } },
      { name: 'foreL', parent: 'armL', at: [2, -9, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -7, 1, 3.6, 4.2, hide);
        v.cyl('y', 0, 0, 1, 4.8, -6, -3, coral);
        v.rbox(0, -10, 1.5, 4.5, 4, 4.5, 2.4, hide);
      } },
      { name: 'armR', parent: 'torso', at: [-13, 15, 0], rot: [-0.3, 0, -0.35], build: (v) => { v.tube(0, 0, 0, -2, -9, 0, 4.5, 3.6, hide); } },
      { name: 'foreR', parent: 'armR', at: [-2, -9, 0], rot: [-0.5, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -7, 1, 3.6, 4.2, hide);
        v.rbox(0, -10, 1.5, 4.5, 4, 4.5, 2.4, hide);
        // chain links
        for (let i = 0; i < 6; i++) v.torus(i % 2 ? 'x' : 'z', 0, -12 - i * 2.2, 2, 1.3, 0.5, metal(IRON));
      } },
      { name: 'weapon', parent: 'foreR', at: [0, -25, 2], spring: { k: 25, d: 0.1, amt: 2, max: 0.5 }, build: (v) => {
        const rust = P.speckle(metal(IRON), metal(RUST), 0.2, 115);
        v.torus('z', 0, 3, 0, 2.2, 0.9, rust);
        v.box(-1, -14, -1, 1, 1, 1, rust);
        v.box(-5, -1, -1, 5, 0, 1, rust);
        for (let a = 0; a <= 14; a++) { const t = Math.PI * (0.1 + 0.8 * a / 14); v.sph(Math.round(Math.cos(t) * 8), -14 + Math.round(-Math.sin(t) * -4) + 0, 0, 1.4, rust); }
        v.sym(() => { v.tube(8, -12, 0, 10, -8, 0, 1.6, 0.4, rust); });
        v.sph(-3, -6, 1, 1.4, coral); barnacles(v, 2, -9, 1);
      } },
      { name: 'legL', parent: 'pelvis', at: [5.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 4, 3.8, P.stripes('y', 2, 0x2f4c7a, 0x263f66)); } },
      { name: 'shinL', parent: 'legL', at: [0, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 0, 3.8, 3.8, hide); v.rbox(0, -7, 1.5, 5, 3, 6.5, 2.6, 0x3a2a22); v.box(-5, -5, -5, 5, -4, 7, 0x5a3a22, 'paint'); } },
      { name: 'legR', parent: 'pelvis', at: [-5.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 4, 3.8, P.stripes('y', 2, 0x2f4c7a, 0x263f66)); } },
      { name: 'shinR', parent: 'legR', at: [0, -5, 0], build: (v) => {
        // peg leg!
        v.cyl('y', 0, 0, 0, 2.2, -10, 0, P.stripes('y', 2, 0x8a5a32, 0x6b4426));
        v.cyl('y', 0, 0, 0, 3, -10, -9, metal(GOLD)); v.cyl('y', 0, 0, 0, 3, -1, 0, metal(GOLD));
      } },
    ],
    sockets: { anchor: { part: 'weapon', at: [0, -14, 0] }, sail: { part: 'sail', at: [0, -18, -2] } },
  },
  idle: { style: 'stand', breathRate: 0.35, breath: 0.035, bob: 0.6, sway: 0.04, armSpread: 0.1, gestureEvery: 6, gesture: 'flex', blinkEvery: 5, loops: [{ part: 'tail', axis: 'y', amp: 0.25, speed: 0.5 }] },
  fx: [
    { socket: 'anchor', kind: 'drips', color: 0x7fe6ff, rate: 4, size: 0.06, speed: 0.1, spread: 0.3, life: 1.2, gravity: 2 },
    { socket: 'sail', kind: 'bubbles', color: 0x9ff0ff, rate: 2, size: 0.12, speed: 0.4, spread: 0.6, life: 2.4, gravity: -0.3 },
  ],
  skins: [
    { id: 'marejada_base', name: 'Capitán', rarity: 'comun', desc: 'Vela remendada y coral vivo.' },
    { id: 'marejada_tigre', name: 'Tiburón Tigre', rarity: 'comun', desc: 'Piel ocre con rayas oscuras.', recolor: [{ hue: [190, 230], setHue: 35, sat: 1.3 }] },
    { id: 'marejada_almirante', name: 'Almirante', rarity: 'raro', desc: 'Casaca azul con charreteras, bicornio y catalejo.' },
    { id: 'marejada_fantasma', name: 'Galeón Fantasma', rarity: 'epico', element: 'espectral', desc: 'Cuerpo espectral verde, cadenas de almas y vela hecha jirones.', recolor: [{ minSat: 0.1, setHue: 150, sat: 0.8 }] },
    { id: 'marejada_oro', name: 'Tesoro Maldito', rarity: 'legendario', aura: 0xffd24a, desc: 'Cubierto de doblones de oro, ancla de oro macizo.' },
    { id: 'marejada_leviatan', name: 'Leviatán', rarity: 'mitico', aura: 0x2fd0ff, element: 'tormenta marina', desc: 'Un leviatán abisal con escamas de tormenta; entra rompiendo el escenario con una ola gigante.' },
  ],
  voice: { pitch: 0.65, timbre: 'grave', sfx: 'Cadenas, crujir de madera, olas y campana de barco.' },
  quotes: { intro: 'Llega en una barca de remos que naufraga a sus pies; él sale caminando del agua.', victory: ['¡Al fondo con todos!', '¡Ron para la tripulación!', 'El mar siempre se lo cobra.'], defeat: 'Aplaude con un golpe de ancla en el suelo.' },
  animNotes: 'Peso y balanceo marinero: camina con la pata de palo cojeando. El ancla tiene inercia enorme (la anticipación de los smash es el ancla tomando vuelo). La vela ondea siempre.',
};
