import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, shade, mv, grabKit, INK } from './kit.ts';

const SKIN = 0x8fb46a, SKIN_D = 0x6f9450, SHELL = 0x5b3f2a, SHELL_L = 0x7a5638, MOSS = 0x5fa83f, BLOSSOM = 0xffa8c8, BLOSSOM_D = 0xff7fb0, TRUNK = 0x6b4a32;
const ROOT = 0x8a6440, GI = 0xf1e6d0, SASH = 0xc23b3b, BROW = 0xf4f1e8, WOOD = 0x9a6a3a, BEAD = 0x4a8f6a;

const skin = P.speckle(P.tones(SKIN, 2.5, 0.08, 201), SKIN_D, 0.08, 202);
/** Hex-ish shell plates with mossy seams. */
const shell = (x: number, y: number, z: number) => {
  const cell = 5;
  const row = Math.floor((y + 50) / cell);
  const u = ((x + (row & 1) * 2.5) % cell + cell) % cell;
  const v = ((y + 50) % cell + cell) % cell;
  if (u < 1 || v < 1) return (x + y + z) % 3 === 0 ? MOSS : shade(SHELL, 0.7);
  return v > 3 ? SHELL_L : SHELL;
};

function beardRoot(name: string, at: [number, number, number], len: number, sway: number): PartDef {
  return {
    name, parent: 'head', at, spring: { k: 40, d: 0.2, amt: 2, max: 0.5 }, build: (v) => {
      for (let i = 0; i < len; i++) v.sph(Math.round(Math.sin(i * 0.8 + sway) * 1), -i, Math.round(i * 0.15), 1.5 - i * 0.07, i % 4 === 3 ? shade(ROOT, 0.8) : ROOT);
      v.set(0, -len, 1, MOSS);
    },
  };
}

export const raiz: CharacterDef = {
  id: 'raiz', num: 19, name: 'RAÍZ', epithet: 'Maestro del Bonsái Eterno',
  archetype: 'Contraataques', weightClass: 'pesado',
  bio: 'Tortuga maestra de quinientos años que dirige el Dojo del Bonsái. Sobre su caparazón crece un cerezo que florece cada vez que alguien aprende algo. Este año ha florecido poco.',
  personality: 'Sabio, paciente y con un humor de abuelo socarrón. Se duerme a mitad de frase… y despierta contraatacando.',
  silhouette: 'Caparazón enorme con un bonsái en flor encima, cuerpo encorvado con gi y fajín rojo, cejas blancas larguísimas y barba de raíces colgante; bastón nudoso.',
  palette: [SKIN, SHELL, BLOSSOM, GI, SASH, ROOT],
  rim: 0xffa8c8, element: 'naturaleza', trail: 0xffc0d8,
  stats: { weight: 120, walk: 0.7, run: 1.3, dashInitial: 1.4, air: 0.85, airAccel: 0.045, gravity: 0.1, fall: 1.7, fastFall: 2.6, jumps: 2, jumpH: 3.0, hopH: 1.3, jumpsquat: 5, traction: 0.13 },
  ratings: { power: 7, speed: 2, defense: 9, range: 6, recovery: 5, difficulty: 8 },
  passive: { name: 'Paciencia del Bonsái', desc: 'Su contraataque (especial abajo) devuelve 1,5× el daño recibido. Cada contraataque con éxito hace florecer el bonsái: +5 % de velocidad hasta perder un stock (máx. 3 flores).' },
  moves: {
    jab1: mv('Palmada', 'Palma abierta lenta pero firme.', 4, 2, 14, 3, 75, 25, 28),
    jab2: mv('Bastonazo', 'Golpe con el bastón.', 5, 2, 15, 3.5, 75, 25, 28),
    jab3: mv('Lección', 'Golpe de bastón que lanza con pétalos.', 8, 3, 22, 6, 40, 55, 82),
    ftilt: mv('Rama Larga', 'Estocada de bastón con alcance.', 9, 4, 20, 10, 38, 40, 86),
    utilt: mv('Floración', 'El bonsái suelta pétalos cortantes arriba.', 8, 8, 20, 9, 90, 35, 92, { tags: ['multihit'] }),
    dtilt: mv('Raíz Profunda', 'Una raíz brota del suelo delante.', 9, 4, 20, 8, 80, 45, 60),
    dash: mv('Caparazón Rodante', 'Se mete en el caparazón y patina.', 10, 12, 26, 10, 45, 60, 72),
    fsmash: mv('Palma del Viejo Roble', 'Palma con toda la fuerza de quinientos años.', 18, 4, 36, 20, 361, 45, 100, { tags: ['charge'] }),
    usmash: mv('Cerezo Ascendente', 'Las ramas del bonsái crecen de golpe hacia arriba.', 15, 8, 34, 17, 90, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Terremoto Ancestral', 'Pisotón que levanta raíces a ambos lados.', 15, 5, 36, 16, 30, 45, 94, { tags: ['charge'] }),
    nair: mv('Peonza', 'Gira dentro del caparazón.', 7, 12, 24, 9, 361, 30, 86, { ll: 10 }),
    fair: mv('Bastón Descendente', 'Golpe vertical con el bastón.', 11, 4, 26, 12, 45, 30, 92, { ll: 12 }),
    bair: mv('Caparazón Atrás', 'Golpe de caparazón hacia atrás.', 9, 4, 24, 14, 361, 25, 100, { ll: 11 }),
    uair: mv('Pétalos al Viento', 'El bonsái azota hacia arriba.', 8, 6, 22, 10, 85, 30, 94, { ll: 10 }),
    dair: mv('Piedra del Estanque', 'Cae como una roca con el caparazón abajo.', 16, 10, 32, 14, 270, 25, 82, { ll: 20, tags: ['spike'] }),
    nspec: mv('Semilla Errante', 'Lanza una semilla que germina en un arbusto que bloquea.', 18, 200, 24, 6, 60, 40, 50, { tags: ['projectile', 'wall'] }),
    sspec: mv('Bastón Bumerán', 'Lanza el bastón girando; vuelve.', 16, 50, 26, 9, 45, 40, 65, { tags: ['projectile'] }),
    uspec: mv('Vuelo de la Semilla', 'Una semilla-hélice lo lleva hacia arriba.', 10, 30, 30, 5, 80, 30, 40, { tags: ['recovery'] }),
    dspec: mv('Contra del Maestro', 'Postura de espera: si le golpean, contraataca con 1,5× el daño.', 5, 26, 30, 1.5, 361, 60, 80, { tags: ['counter'] }),
    super: mv('Mil Años de Primavera', 'Raíz medita; el escenario se llena de cerezos en flor que crecen en segundos y una tormenta de pétalos atraviesa al rival.', 10, 60, 60, 38, 60, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Mano Sabia', pummel: 'Coscorrón', f: 'Empujón de Palma', b: 'Proyección', u: 'Brote', d: 'Plantar' }),
  },
  model: {
    hip: 12,
    parts: [
      { name: 'pelvis', at: [0, 12, 0], build: (v) => {
        v.rbox(0, 0, 0, 8.5, 4.5, 7.5, 2.6, P.stripes('y', 3, GI, shade(GI, 0.9)));
        v.cyl('y', 0, 0, 0, 9, 1, 3, P.stripes('x', 4, SASH, shade(SASH, 0.8)), 'add', 8);
        v.tube(3, 2, 8, 5, -5, 9, 1.4, 1, SASH); v.tube(1, 2, 8, 0, -4, 9, 1.4, 1, SASH);
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], rot: [0.3, 0, 0], build: (v) => {
        v.rbox(0, 6, 1, 8, 7, 6, 2.4, P.stripes('y', 3, GI, shade(GI, 0.9)));
        // gi crossover lapel
        for (let y = 2; y <= 12; y++) v.set(Math.round((y - 7) * 0.6), y, 7, shade(GI, 0.75));
        // plastron peeking
        v.ell(0, 9, 6, 3, 3, 1.5, 0xd8c88a);
        // big shell on the back
        v.ell(0, 8, -6, 12, 10, 7, shell);
        v.ell(0, 8, -3, 10, 8, 4, 0, 'sub');
        v.rbox(0, 6, 1, 8, 7, 6, 2.4, P.stripes('y', 3, GI, shade(GI, 0.9)), 'under');
        // rim of the shell
        v.torus('z', 0, 8, -3, 10.5, 1.4, P.tones(0xc9a06a, 2, 0.08));
      } },
      { name: 'bonsai', parent: 'torso', at: [0, 15, -8], spring: { k: 45, d: 0.25, amt: 1.5, max: 0.3 }, build: (v) => {
        // twisty trunk
        v.tube(0, 0, 0, 2, 5, 0, 2, 1.6, P.tones(TRUNK, 2, 0.1));
        v.tube(2, 5, 0, -1, 9, -1, 1.6, 1.2, P.tones(TRUNK, 2, 0.1));
        v.tube(-1, 9, -1, -6, 11, 0, 1, 0.7, TRUNK);
        v.tube(1, 7, 0, 7, 10, -1, 1, 0.7, TRUNK);
        // blossom clouds
        for (const [x, y, z, r] of [[-1, 13, -1, 5], [-7, 12, 0, 3.8], [7, 11, -1, 4], [3, 15, 1, 3.5], [-4, 15, -2, 3.2]]) v.sph(x, y, z, r, P.speckle(P.tones(BLOSSOM, 2, 0.1, x + 9), glow(0xffe0ee), 0.06, x + 3));
        for (const [x, y, z] of [[-1, 18, -1], [6, 14, 1], [-8, 15, 0]]) v.set(x, y, z, glow(BLOSSOM_D));
        // moss + tiny lantern hanging
        v.ell(0, 0, 0, 4, 1.4, 4, MOSS);
        v.tube(7, 10, -1, 7, 6, -1, 0.3, 0.3, 0x2a2a2a); v.rbox(7, 4.5, -1, 1.2, 1.6, 1.2, 3, hot(0xffc36a));
      } },
      { name: 'head', parent: 'torso', at: [0, 14, 5], rot: [-0.3, 0, 0], build: (v) => {
        v.rbox(0, 4, 1, 7.5, 6, 7, 2.3, skin);
        v.rbox(0, 2, 6, 5, 3, 3, 2.3, skin);
        v.sym(() => v.set(1, 3, 9, 0x2a3a1e));
        for (let x = -3; x <= 3; x++) v.set(x, 0, 8, INK);
        // wrinkles
        v.box(-4, 8, 7, 4, 8, 7, SKIN_D); v.box(-3, 9, 7, 3, 9, 7, SKIN_D);
        // bushy white eyebrows drooping past the face
        v.sym(() => { v.tube(1, 8, 7.5, 6, 7.5, 8, 1, 0.8, BROW); v.tube(6, 7.5, 8, 9, 4, 7, 0.8, 0.5, BROW); });
      } },
      ...eyes('head', 3.2, 5, 7.6, { w: 2, h: 2, iris: 0x3a2412, iris2: 0x7a5a2a, sclera: 0xfffaf0 }, 0.2),
      beardRoot('beard1', [0, 0, 7], 10, 0), beardRoot('beard2', [-2.5, 0.5, 6.5], 8, 1.4), beardRoot('beard3', [2.5, 0.5, 6.5], 8, 2.6), beardRoot('beard4', [-4.5, 1.5, 5], 6, 3.5), beardRoot('beard5', [4.5, 1.5, 5], 6, 4.4),
      { name: 'armL', parent: 'torso', at: [8, 10, 1], rot: [0.4, 0, 0.35], build: (v) => { v.tube(0, 0, 0, 1, -5, 0, 2.8, 2.6, P.stripes('y', 3, GI, shade(GI, 0.9))); } },
      { name: 'foreL', parent: 'armL', at: [1, -5, 0], rot: [-0.9, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 2, 2, skin);
        v.rbox(0, -5, 1, 2.3, 2.3, 2.3, 2.6, skin);
        // prayer beads bracelet
        v.torus('y', 0, -1, 0.5, 2.2, 0.8, gloss(BEAD));
      } },
      { name: 'armR', parent: 'torso', at: [-8, 10, 1], rot: [0.2, 0, -0.35], build: (v) => { v.tube(0, 0, 0, -1, -5, 0, 2.8, 2.6, P.stripes('y', 3, GI, shade(GI, 0.9))); } },
      { name: 'foreR', parent: 'armR', at: [-1, -5, 0], rot: [-0.3, 0, 0.1], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 2, 2, skin);
        v.rbox(0, -5, 1, 2.3, 2.3, 2.3, 2.6, skin);
        // gnarled walking staff, planted on the ground
        for (let i = -16; i <= 10; i++) v.sph(Math.round(Math.sin(i * 0.4) * 0.6), -5 + i * -0.95, 3 + Math.round(Math.cos(i * 0.3) * 0.4), 1.1, i % 5 === 0 ? shade(WOOD, 0.75) : WOOD);
        v.sph(0, 4, 3, 2, P.tones(WOOD, 2, 0.12)); v.set(1, 6, 3, MOSS); v.set(-1, 6, 4, glow(BLOSSOM));
      } },
      { name: 'legL', parent: 'pelvis', at: [4.5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.2, 3, P.stripes('y', 3, GI, shade(GI, 0.9))); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.8, skin); v.rbox(0, -5.5, 1.5, 3.6, 1.6, 4.4, 2.6, P.stripes('z', 2, 0x3a2a1e, 0x5a3a26)); for (const x of [-2, 0, 2]) v.set(x, -6, 6, 0xe8e0c8); } },
      { name: 'legR', parent: 'pelvis', at: [-4.5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.2, 3, P.stripes('y', 3, GI, shade(GI, 0.9))); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.8, skin); v.rbox(0, -5.5, 1.5, 3.6, 1.6, 4.4, 2.6, P.stripes('z', 2, 0x3a2a1e, 0x5a3a26)); for (const x of [-2, 0, 2]) v.set(x, -6, 6, 0xe8e0c8); } },
    ],
    sockets: { bonsai: { part: 'bonsai', at: [0, 14, 0] }, lantern: { part: 'bonsai', at: [7, 4, -1] } },
  },
  idle: { style: 'stand', breathRate: 0.22, breath: 0.03, bob: 0.4, sway: 0.02, armSpread: 0.05, gestureEvery: 8, gesture: 'meditate', blinkEvery: 7, loops: [{ part: 'bonsai', axis: 'z', amp: 0.04, speed: 0.3 }] },
  fx: [
    { socket: 'bonsai', kind: 'petals', color: 0xffb0d0, color2: 0xff7fb0, rate: 4, size: 0.09, speed: 0.3, spread: 1, life: 3, gravity: 0.12 },
    { socket: 'lantern', kind: 'motes', color: 0xffc36a, rate: 2, size: 0.05, speed: 0.1, spread: 1, life: 1.2, gravity: -0.05 },
  ],
  skins: [
    { id: 'raiz_base', name: 'Primavera', rarity: 'comun', desc: 'Cerezo en flor y gi de entrenamiento.' },
    { id: 'raiz_otono', name: 'Otoño', rarity: 'comun', desc: 'Arce rojo y gi marrón.', recolor: [{ hue: [320, 360], setHue: 20, sat: 1.2 }, { hue: [0, 10], setHue: 30 }] },
    { id: 'raiz_ermitano', name: 'Ermitaño', rarity: 'raro', desc: 'Sombrero de paja cónico, calabaza de agua y un gorrión en el bastón.' },
    { id: 'raiz_invierno', name: 'Pino Nevado', rarity: 'epico', element: 'hielo', desc: 'Bonsái de pino cubierto de nieve; sus contras congelan.', recolor: [{ hue: [320, 360], setHue: 190, sat: 0.4, light: 1.3 }] },
    { id: 'raiz_oro', name: 'Árbol del Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Hojas de pan de oro y caparazón de jade.' },
    { id: 'raiz_yggdra', name: 'Isla Tortuga', rarity: 'mitico', aura: 0x7fdc6a, element: 'vida', desc: 'Su caparazón es una isla entera con cascadas, templo y bosque; entra emergiendo del mar.' },
  ],
  voice: { pitch: 0.6, timbre: 'grave', sfx: 'Campanas de templo, madera hueca y viento entre hojas.' },
  quotes: { intro: 'Ya estaba allí, sentado meditando; abre un ojo y se levanta crujiendo.', victory: ['La paciencia es la raíz de la victoria.', 'Ah… ¿ya ha terminado? Me he dormido.', 'Vuelve cuando florezcas.'], defeat: 'Aplaude con calma y una sonrisa: hay algo que aprender.' },
  animNotes: 'Lento y encorvado en todo salvo en el contraataque, que es instantáneo (1 frame de transición). La barba de raíces y el bonsái se mecen con muelle. Camina apoyándose en el bastón.',
};
