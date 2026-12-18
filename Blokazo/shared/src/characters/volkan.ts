import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, shade, mv, grabKit, INK } from './kit.ts';

// Palette — obsidian body, magma veins, forge iron & brass
const OBS = 0x2a2233, OBS_L = 0x41364f, OBS_SHEEN = 0x5a4a70;
const MAGMA = 0xff6a1a, MAGMA_Y = 0xffc23a, MAGMA_D = 0xd8361a;
const IRON = 0x5d626e, BRASS = 0xd19a3c, SOOT = 0x2c2522, BRICK = 0x7a3b2c, LEATHER = 0x6b3d24;

const rock = P.veins(P.speckle(P.tones(OBS, 3.2, 0.16, 4), OBS_SHEEN, 0.04, 12), P.veins(hot(MAGMA_D), hot(MAGMA), 3, 0.1, 31), 9, 0.018, 17);
const rockLight = P.speckle(P.tones(OBS_L, 3, 0.12, 5), OBS_SHEEN, 0.08, 6);
const iron = P.speckle(metal(IRON), metal(shade(IRON, 0.8)), 0.15, 8);

function boulderFist(v: Vox, cy: number) {
  v.rbox(0, cy, 1, 6.5, 6, 6.5, 2.4, rock);
  // knuckles
  for (const x of [-3, 0, 3]) v.sph(x, cy - 1, 6, 2, rockLight);
  v.box(-5, cy - 1, 5, 5, cy - 1, 7, hot(MAGMA), 'paint');
}

export const volkan: CharacterDef = {
  id: 'volkan', num: 1, name: 'VOLKAN', epithet: 'El Yunque Viviente',
  archetype: 'Peso pesado', weightClass: 'superpesado',
  bio: 'Un gólem de obsidiana que despertó dentro de la forja de un volcán. Lleva el horno encendido en el pecho y un yunque fundido por corazón; cada golpe que da aviva el fuego.',
  personality: 'Lento, orgulloso y sorprendentemente tierno. Golpea como un herrero: con ritmo y paciencia.',
  silhouette: 'Barril ancho de hombros, cabeza cuadrada sin cuello, chimenea humeante a la espalda y un brazo-martillo enorme.',
  palette: [OBS, OBS_L, MAGMA, MAGMA_Y, IRON, BRASS],
  rim: 0xff7a2a, element: 'fuego', trail: 0xff8a2a,
  stats: { weight: 132, walk: 0.62, run: 1.18, dashInitial: 1.3, air: 0.86, airAccel: 0.04, gravity: 0.115, fall: 1.95, fastFall: 2.9, jumps: 2, jumpH: 3.1, hopH: 1.4, jumpsquat: 5, traction: 0.12 },
  ratings: { power: 10, speed: 2, defense: 8, range: 6, recovery: 3, difficulty: 4 },
  passive: { name: 'Calor de Fragua', desc: 'Cada golpe acertado sube el Calor (0-100). Cada 10 de Calor = +3 % de daño. Al llegar a 100 se SOBRECALIENTA: 3 s más lento y recibe 1 %/s. El especial abajo libera todo el Calor en una explosión.' },
  moves: {
    jab1: mv('Puño de Escoria', 'Directo corto con el puño de roca.', 5, 2, 14, 3.5, 75, 25, 30),
    jab2: mv('Revés de Yunque', 'Revés con el brazo-martillo.', 5, 2, 16, 3.5, 70, 25, 30),
    jab3: mv('Martillazo Final', 'Martillazo descendente que lanza en diagonal.', 8, 3, 24, 7, 40, 60, 90),
    ftilt: mv('Barrido de Fragua', 'Barrido horizontal con el martillo al rojo.', 11, 3, 22, 13, 38, 35, 95),
    utilt: mv('Chimenea Ardiente', 'La chimenea escupe una columna de ascuas por encima.', 9, 6, 24, 12, 90, 40, 105),
    dtilt: mv('Grieta de Magma', 'Golpe al suelo que abre una grieta corta de lava.', 10, 4, 20, 11, 30, 50, 70),
    dash: mv('Avalancha de Basalto', 'Placaje con el hombro rodeado de chispas.', 10, 8, 30, 13, 45, 70, 80),
    fsmash: mv('Golpe del Yunque', 'Carga el martillo al rojo y lo descarga con todo el peso del cuerpo.', 20, 4, 40, 24, 40, 40, 102, { tags: ['charge'] }),
    usmash: mv('Géiser de Lava', 'Pisa el suelo y brota un géiser de magma por encima.', 17, 6, 38, 21, 90, 35, 100, { tags: ['charge'] }),
    dsmash: mv('Fractura Volcánica', 'Golpea con ambos puños y el suelo estalla a los dos lados.', 18, 4, 42, 19, 25, 45, 95, { tags: ['charge'] }),
    nair: mv('Combustión', 'El horno del pecho estalla en un anillo de fuego.', 8, 10, 25, 11, 361, 30, 95, { ll: 12 }),
    fair: mv('Mazazo Aéreo', 'Martillazo vertical por delante. Lento pero devastador.', 16, 4, 35, 17, 45, 30, 98, { ll: 18 }),
    bair: mv('Codazo de Obsidiana', 'Codazo hacia atrás, el aéreo más fiable.', 11, 3, 25, 15, 361, 25, 100, { ll: 12 }),
    uair: mv('Erupción de Cráneo', 'Cabezazo hacia arriba con la coronilla en llamas.', 10, 5, 28, 14, 85, 30, 100, { ll: 12 }),
    dair: mv('Yunque Caído', 'Cae con el martillo por delante; el punto dulce es meteórico.', 18, 6, 40, 18, 270, 20, 90, { ll: 24, tags: ['spike'] }),
    nspec: mv('Horno Abierto', 'Abre el horno del pecho y escupe 3 bolas de escoria en arco.', 18, 30, 30, 6, 50, 40, 50, { tags: ['projectile'] }),
    sspec: mv('Martillo Giratorio', 'Gira el martillo y embiste. Superarmadura durante la carga.', 18, 5, 35, 17, 40, 70, 80, { tags: ['armor'] }),
    uspec: mv('Columna de Vapor', 'La chimenea expulsa un chorro de vapor que lo impulsa hacia arriba.', 8, 20, 30, 10, 80, 60, 60, { tags: ['recovery'] }),
    dspec: mv('Templado', 'Libera el Calor acumulado en una explosión radial (más Calor = más daño, de 8 a 22 %).', 12, 6, 30, 8, 361, 70, 70, { tags: ['passive'] }),
    super: mv('Corazón de Volcán', 'Arranca el yunque de su pecho, lo clava en el suelo y el escenario erupciona en un pilar de magma.', 8, 50, 70, 40, 50, 100, 90, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Tenaza', pummel: 'Brasa', f: 'Lanzamiento de Escoria', b: 'Fundición', u: 'Horno Vertical', d: 'Forjado' },
      { d: 'Lo tumba sobre el yunque y le da tres martillazos.' }),
  },
  model: {
    hip: 17,
    parts: [
      { name: 'pelvis', at: [0, 17, 0], build: (v) => {
        v.rbox(0, 0, 0, 10, 5, 8, 2.6, rock);
        v.box(-11, 1, -9, 11, 3, 9, P.stripes('x', 5, LEATHER, shade(LEATHER, 0.7)), 'paint');
        v.rbox(0, 2, 8, 3, 2.5, 1.5, 3, metal(BRASS));
        v.set(0, 2, 10, hot(MAGMA));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 4, 0], build: (v) => {
        v.rbox(0, 11, 0, 15, 12, 11, 2.5, rock);
        // shoulder rocks
        v.sym(() => { v.ell(11, 18, 0, 7, 6, 7, rockLight); v.sph(14, 22, -2, 3, rock); });
        // furnace mouth
        v.rbox(0, 9, 10, 8, 6.5, 4, 3, iron);
        v.rbox(0, 9, 12, 6, 4.5, 5, 3, 0, 'sub');
        v.box(-6, 4, 8, 6, 14, 9, P.grad('y', 4, 14, [hot(MAGMA_Y), hot(MAGMA), hot(MAGMA_D)]));
        // anvil inside the furnace
        v.box(-4, 6, 10, 4, 7, 11, metal(0x3a3c44));
        v.box(-2, 8, 10, 2, 9, 11, metal(0x3a3c44));
        v.box(-5, 10, 10, 5, 11, 11, hot(0xffd27a));
        // grille bars + rivets
        for (const x of [-4, 0, 4]) v.box(x, 4, 13, x, 14, 13, metal(SOOT));
        v.sym(() => { for (const y of [4, 9, 14]) v.set(8, y, 12, metal(BRASS)); });
        // collar plate
        v.box(-10, 21, 6, 10, 22, 9, metal(BRASS), 'paint');
      } },
      { name: 'head', parent: 'torso', at: [0, 21, 2], build: (v) => {
        v.rbox(0, 8, 0, 11, 9.5, 10, 3.2, rock);
        // heavy brow
        v.box(-10, 10, 8, 10, 12, 11, rockLight);
        v.box(-8, 12, 9, 8, 12, 11, rock);
        // jaw grille glowing
        v.box(-5, 1, 9, 5, 3, 10, metal(SOOT));
        for (let x = -4; x <= 4; x += 2) v.box(x, 2, 10, x, 2, 10, hot(MAGMA));
        // obsidian crown shards with magma
        v.tube(-5, 16, -1, -7, 22, -3, 2.5, 0.6, rockLight);
        v.tube(0, 17, -2, 0, 24, -4, 3, 0.6, rock);
        v.tube(5, 16, -1, 7, 21, -2, 2.5, 0.6, rockLight);
        v.set(0, 22, -4, hot(MAGMA_Y)); v.set(0, 21, -3, hot(MAGMA));
        // cheek magma cracks
        v.sym(() => { v.box(9, 3, 5, 10, 4, 7, hot(MAGMA), 'paint'); v.set(10, 5, 6, hot(MAGMA_Y), 'paint'); });
      } },
      ...eyes('head', 4.5, 6.5, 10.5, { w: 3, h: 3, iris: 0xff9a1e, iris2: 0xffe066, pupil: 0x2a0c06, sclera: null, glowIris: true }, 0.12),
      { name: 'chimney', parent: 'torso', at: [-8, 18, -8], rot: [-0.18, 0, 0.12], build: (v) => {
        v.cyl('y', 0, 0, 0, 4, -2, 14, P.stripes('y', 3, P.stripes('x', 4, BRICK, shade(BRICK, 0.75), 1, 0), shade(BRICK, 0.55)));
        v.cyl('y', 0, 0, 0, 5, 12, 15, metal(IRON));
        v.cyl('y', 0, 0, 0, 3, 13, 15, 0, 'sub');
        v.box(-2, 13, -2, 2, 13, 2, hot(MAGMA));
      } },
      { name: 'armL', parent: 'torso', at: [15, 17, 0], rot: [0, 0, 0.18], build: (v) => {
        v.tube(0, 0, 0, 1, -11, 0, 5, 4.2, rock);
      } },
      { name: 'foreL', parent: 'armL', at: [1, -11, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -7, 1, 4.5, 5.5, rock);
        v.cyl('y', 0, 0, 1, 6, -6, -4, metal(BRASS));
        boulderFist(v, -12);
      } },
      { name: 'armR', parent: 'torso', at: [-15, 17, 0], rot: [0, 0, -0.18], build: (v) => {
        v.tube(0, 0, 0, -1, -11, 0, 5, 4.2, rock);
      } },
      { name: 'foreR', parent: 'armR', at: [-1, -11, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -8, 0, 4.5, 3, rock);
        v.cyl('y', 0, 0, 0, 3, -12, -6, P.stripes('y', 2, LEATHER, shade(LEATHER, 0.7)));
        // hammer head (along z): dark forged iron, glowing striking face, thin brass bands
        v.rbox(0, -16, 0, 6, 6, 10, 5, iron);
        v.box(-5, -21, 10, 5, -11, 10, P.rings(0, -16, 10, 2, hot(MAGMA), hot(MAGMA_Y)));
        v.box(-5, -21, -10, 5, -11, -10, metal(shade(IRON, 0.6)));
        for (const z of [-6, 6]) v.box(-7, -22, z, 7, -10, z, metal(BRASS));
        v.sym(() => { v.set(6, -16, 3, metal(BRASS)); v.set(6, -16, -3, metal(BRASS)); });
        // glowing seam where the hammer is welded to the arm
        v.cyl('y', 0, 0, 0, 3.5, -10, -10, hot(MAGMA));
      } },
      { name: 'legL', parent: 'pelvis', at: [6, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -6, 0, 5, 4.5, rock); } },
      { name: 'shinL', parent: 'legL', at: [0, -6, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 0, 4.5, 5, rock);
        v.rbox(0, -7, 2, 6, 3.5, 7.5, 2.6, rockLight);
        v.box(-6, -10, -6, 6, -9, 10, P.tones(SOOT, 2, 0.1), 'paint');
      } },
      { name: 'legR', parent: 'pelvis', at: [-6, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -6, 0, 5, 4.5, rock); } },
      { name: 'shinR', parent: 'legR', at: [0, -6, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 0, 4.5, 5, rock);
        v.rbox(0, -7, 2, 6, 3.5, 7.5, 2.6, rockLight);
        v.box(-6, -10, -6, 6, -9, 10, P.tones(SOOT, 2, 0.1), 'paint');
      } },
    ],
    sockets: { chimney: { part: 'chimney', at: [0, 15, 0] }, furnace: { part: 'torso', at: [0, 9, 12] }, hammer: { part: 'foreR', at: [0, -16, 10] } },
  },
  idle: {
    style: 'stand', breathRate: 0.32, breath: 0.035, bob: 0.6, sway: 0.03, armSpread: 0.1, gestureEvery: 6, gesture: 'hammerTap', blinkEvery: 4.5,
    loops: [{ part: 'chimney', axis: 'z', amp: 0.03, speed: 1.1 }],
  },
  fx: [
    { socket: 'chimney', kind: 'embers', color: 0xffa23a, color2: 0xff4a1a, rate: 14, size: 0.09, speed: 1.4, spread: 0.25, life: 1.8, gravity: -0.6 },
    { socket: 'chimney', kind: 'smoke', color: 0x3a3238, rate: 5, size: 0.5, speed: 0.6, spread: 0.15, life: 2.4, gravity: -0.3 },
    { socket: 'furnace', kind: 'sparks', color: 0xffc23a, rate: 3, size: 0.05, speed: 0.8, spread: 0.6, life: 0.6, gravity: 1.2 },
  ],
  skins: [
    { id: 'volkan_base', name: 'Obsidiana', rarity: 'comun', desc: 'El gólem tal y como salió de la forja.' },
    { id: 'volkan_azufre', name: 'Azufre', rarity: 'comun', desc: 'Roca amarilla y vetas verdes de azufre.', recolor: [{ hue: [0, 50], minSat: 0.5, shift: 90 }, { hue: [250, 300], setHue: 50, sat: 1.4, light: 1.6 }] },
    { id: 'volkan_herrero', name: 'Maestro Herrero', rarity: 'raro', desc: 'Delantal de cuero, gafas de forja y tenazas en el cinturón.' },
    { id: 'volkan_glaciar', name: 'Forja Glacial', rarity: 'epico', element: 'hielo', desc: 'Basalto azul y magma convertido en hielo brillante. Golpes que congelan.', recolor: [{ hue: [0, 60], minSat: 0.5, setHue: 195 }] },
    { id: 'volkan_oro', name: 'Yunque de Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Cuerpo de oro macizo con aura dorada y chispas de joyería.' },
    { id: 'volkan_titan', name: 'Titán del Núcleo', rarity: 'mitico', aura: 0xff3a1a, element: 'plasma', desc: 'Se transforma en un titán de núcleo planetario: cuerpo de lava viva, anillos de roca orbitando y entrada saliendo de un meteorito.' },
  ],
  voice: { pitch: 0.55, timbre: 'grave', sfx: 'Golpes de yunque metálicos, siseo de vapor y crepitar de brasas.' },
  quotes: {
    intro: 'Sale del suelo partiendo la roca y golpea su martillo contra el puño: chispas.',
    victory: ['¡Forjado a fuego!', 'Otro trabajo bien templado.', 'El yunque nunca falla.'],
    defeat: 'Aplaude despacio, soltando humo por la chimenea.',
  },
  animNotes: 'Todo pesa: anticipaciones largas, impactos que hunden el suelo, recuperación lenta con vapor. Camina como un herrero cansado; al correr se inclina mucho y la chimenea echa más humo.',
};
