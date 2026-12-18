import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, blush, INK } from './kit.ts';

const FUR = 0x9a6a43, FUR_D = 0x7a5233, FUR_L = 0xb8875c, NOSE = 0x3a2a22, SUIT = 0xff8a1e, SUIT_D = 0xd96a0e, DUCK = 0xffd83a, BEAKC = 0xff8a1e;
const STEEL = 0xaab3c2, GUNMETAL = 0x4a5060, CAN = [0xe8343f, 0x2f8fff, 0x3fcf6a], FLAME = 0xffb43a;

const fur = P.tones(FUR, 2.5, 0.08, 191);
const suit = P.seam(P.tones(SUIT, 3, 0.05, 192), SUIT_D, 'x', 0, 2);

function can(v: Vox, x: number, c: number) {
  v.cyl('y', x, 0, 0, 2.6, -6, 5, P.stripes('y', 4, metal(c), metal(0xf2f2f2), 1, 1));
  v.cyl('y', x, 0, 0, 2.6, 5, 6, metal(STEEL));
  v.cyl('y', x, 0, 0, 1.6, -8, -6, metal(GUNMETAL));
  v.cyl('y', x, 0, 0, 1, -8, -8, hot(FLAME));
}

export const turbo: CharacterDef = {
  id: 'turbo', num: 18, name: 'TURBO', epithet: 'El Inventor Imperturbable',
  archetype: 'Gadgets', weightClass: 'pesado',
  bio: 'Capibara mecánica del taller del Dojo. Inventa cosas absurdas con latas y tornillos, y nada en el mundo le quita la calma. Su patito Remache nunca se separa de su cabeza.',
  personality: 'Tranquilo, imperturbable y genial a su manera. Responde a todo con un «vale» y sigue trabajando.',
  silhouette: 'Bloque marrón con hocico cuadrado, mono naranja de trabajo, gafas en la frente, patito amarillo en la coronilla, mochila-jetpack de tres latas y llave inglesa gigante.',
  palette: [FUR, SUIT, DUCK, STEEL, CAN[0], CAN[1]],
  rim: 0xffb43a, element: 'mecánico', trail: 0xffd27a,
  stats: { weight: 110, walk: 0.8, run: 1.5, dashInitial: 1.55, air: 0.92, airAccel: 0.05, gravity: 0.11, fall: 1.75, fastFall: 2.7, jumps: 2, jumpH: 3.0, hopH: 1.3, jumpsquat: 5, traction: 0.12 },
  ratings: { power: 7, speed: 4, defense: 7, range: 6, recovery: 8, difficulty: 6 },
  passive: { name: 'Depósito de Combustible', desc: 'El jetpack tiene una barra de combustible (100). Mantener salto en el aire lo usa para volar (25/s). Se recarga en el suelo (20/s) y al golpear con la llave (+8).' },
  moves: {
    jab1: mv('Llavazo', 'Golpe con la llave inglesa.', 5, 2, 13, 3, 75, 25, 28),
    jab2: mv('Contra-Llave', 'Revés con la llave.', 5, 2, 14, 3, 75, 25, 28),
    jab3: mv('Ajuste Final', 'Giro de llave que lanza.', 8, 3, 22, 6.5, 40, 55, 80),
    ftilt: mv('Brazo Extensible', 'Un brazo mecánico con muelle golpea lejos.', 10, 4, 22, 10, 38, 40, 86),
    utilt: mv('Patito Sorpresa', 'Remache hace «cuac» y suelta una onda.', 7, 5, 18, 8, 90, 35, 90),
    dtilt: mv('Tornillo Suelto', 'Lanza un tornillo a ras de suelo.', 8, 3, 18, 6, 70, 40, 55),
    dash: mv('Turbo-Placaje', 'Mini-impulso del jetpack.', 10, 8, 26, 10, 45, 60, 75),
    fsmash: mv('Martillo Neumático', 'Un pistón enorme sale del mono.', 18, 5, 36, 19, 40, 40, 100, { tags: ['charge'] }),
    usmash: mv('Cohete de Lata', 'Una lata sale disparada hacia arriba y explota.', 15, 8, 34, 17, 90, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Taladro', 'Taladra el suelo: chispas a ambos lados.', 14, 12, 34, 15, 30, 40, 90, { tags: ['charge', 'multihit'] }),
    nair: mv('Engranaje', 'Gira la llave alrededor.', 7, 10, 22, 9, 361, 25, 86, { ll: 10 }),
    fair: mv('Llave Aérea', 'Llavazo descendente frontal.', 10, 4, 24, 12, 45, 30, 92, { ll: 12 }),
    bair: mv('Escape', 'Llamarada del jetpack hacia atrás.', 9, 6, 22, 12, 361, 25, 96, { ll: 11 }),
    uair: mv('Hélice', 'Saca una hélice del jetpack.', 7, 10, 20, 9, 85, 30, 92, { ll: 9, tags: ['multihit'] }),
    dair: mv('Yunque de Bolsillo', 'Suelta un yunque pequeño hacia abajo.', 14, 6, 28, 13, 270, 20, 82, { ll: 18, tags: ['spike'] }),
    nspec: mv('Lanzapatitos', 'Dispara patitos de goma que rebotan y explotan.', 16, 60, 24, 7, 50, 40, 55, { tags: ['projectile'] }),
    sspec: mv('Robot Tostadora', 'Suelta un robot que camina hacia el rival y explota.', 20, 240, 26, 11, 50, 45, 70, { tags: ['minion'] }),
    uspec: mv('Jetpack', 'Vuelo dirigido que gasta combustible; con depósito lleno sube muchísimo.', 6, 60, 24, 4, 80, 30, 30, { tags: ['recovery'] }),
    dspec: mv('Torreta Plegable', 'Despliega una torreta que dispara tornillos (máx. 1).', 24, 300, 24, 1.5, 40, 10, 10, { tags: ['turret'] }),
    super: mv('Megatrón de Latas', 'Turbo se monta en un robot gigante hecho de latas y chatarra y aplasta el escenario con un puñetazo-cohete.', 10, 40, 70, 40, 45, 100, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Pinza Mecánica', pummel: 'Ajuste', f: 'Catapulta', b: 'Tuerca Inversa', u: 'Despegue', d: 'Prensa' }),
  },
  model: {
    hip: 13,
    parts: [
      { name: 'pelvis', at: [0, 13, 0], build: (v) => {
        v.rbox(0, 0, 0, 9, 4.5, 7.5, 3, suit);
        v.box(-10, 2, -8, 10, 3, 8, P.stripes('x', 3, 0x4a3a2a, 0x3a2a1e), 'paint');
        // tool belt pouches
        v.sym(() => { v.rbox(8, 0, 4, 2, 2.5, 2, 3, 0x6b4a2a); v.set(8, 2, 6, metal(STEEL)); });
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.rbox(0, 7, 0, 10, 8, 8, 3.2, suit);
        // bib pocket + patches
        v.rbox(0, 6, 8, 4, 3.5, 0.8, 4, P.seam(SUIT_D, 0xffe0b0, 'y', 9, 2));
        v.box(-9, 10, 7, -6, 13, 8, 0x5b7fd0, 'paint'); v.set(-7, 11, 9, 0xffffff);
        v.box(5, 2, 8, 8, 4, 8, 0xe8343f, 'paint');
        // collar fur
        v.cyl('y', 0, 0, 0, 7, 14, 16, fur, 'add', 6);
        // straps to jetpack
        v.sym(() => v.box(5, 2, -8, 6, 15, 8, 0x3a3a44, 'paint'));
      } },
      { name: 'jetpack', parent: 'torso', at: [0, 8, -10], spring: { k: 80, d: 0.3, amt: 1, max: 0.2 }, build: (v) => {
        v.rbox(0, 0, 0, 9, 7, 2.5, 3, metal(GUNMETAL));
        const c = new Vox(); can(c, -5, CAN[0]); can(c, 0, CAN[1]); can(c, 5, CAN[2]);
        v.stamp(c, 0, 0, -3);
        v.set(0, 6, 1, glow(0x3fff8a)); v.set(2, 6, 1, glow(0xffd83a));
      } },
      { name: 'head', parent: 'torso', at: [0, 16, 1], build: (v) => {
        // boxy capybara head with a long flat snout
        v.rbox(0, 6, 0, 9, 7.5, 8, 4, fur);
        v.rbox(0, 4, 9, 7.5, 5, 5, 4, P.tones(FUR_L, 2, 0.06));
        v.rbox(0, 6.5, 13.5, 4.5, 2, 1, 4, gloss(NOSE));
        v.sym(() => v.set(2, 6, 15, 0x1a120e));
        v.box(-3, 2, 13, 3, 2, 14, FUR_D);
        v.box(-1, 1, 13, 1, 1, 14, 0xfff6e6);
        // goggles on the forehead
        v.box(-10, 10, -9, 10, 11, 9, P.stripes('x', 2, 0x3a3a44, 0x4a4a56), 'paint');
        v.sym(() => { v.cyl('z', 4, 11.5, 0, 2.8, 7, 9, metal(STEEL)); v.cyl('z', 4, 11.5, 0, 2, 9, 9, glass(0xa8f0ff)); v.set(3, 12, 10, glow(0xffffff)); });
        blush(v, 7, 4, 7, 0xd98a7a);
      } },
      ...eyes('head', 5, 7.5, 7.6, { w: 2, h: 1.2, iris: 0x2a1a12, sclera: null }, 0.45),
      { name: 'lids', parent: 'head', at: [0, 9, 8], build: (v) => { v.sym(() => v.box(3, 0, 0, 7, 0, 0, FUR_D)); } },
      { name: 'earL', parent: 'head', at: [7, 12, -3], build: (v) => { v.rbox(0, 1, 0, 1.6, 1.6, 1.2, 3, FUR_D); } },
      { name: 'earR', parent: 'head', at: [-7, 12, -3], build: (v) => { v.rbox(0, 1, 0, 1.6, 1.6, 1.2, 3, FUR_D); } },
      { name: 'duck', parent: 'head', at: [0, 13.5, -1], spring: { k: 45, d: 0.15, amt: 2.5, max: 0.5 }, build: (v) => {
        v.ell(0, 2, -1, 3.5, 2.6, 4, gloss(DUCK));
        v.sph(0, 5, 2, 2.6, gloss(DUCK));
        v.tube(0, 5, 4, 0, 4.5, 6.5, 1.2, 0.8, gloss(BEAKC));
        v.sym(() => v.set(1, 6, 4, gloss(INK)));
        v.tube(0, 2, -4, 0, 4, -6, 1.2, 0.5, gloss(DUCK));
      } },
      { name: 'armL', parent: 'torso', at: [10, 12, 0], rot: [0, 0, 0.3], build: (v) => {
        // mechanical arm with pistons
        v.sph(0, 0, 0, 3.2, metal(GUNMETAL));
        v.tube(0, 0, 0, 1, -7, 0, 1.6, 1.6, metal(STEEL));
        v.tube(2, -1, 1.5, 2.5, -6, 1.5, 0.7, 0.7, metal(0xe8c04a));
      } },
      { name: 'foreL', parent: 'armL', at: [1, -7, 0], build: (v) => {
        v.sph(0, 0, 0, 2.2, metal(GUNMETAL));
        v.tube(0, 0, 0, 0, -5, 1, 1.5, 1.5, metal(STEEL));
        // claw
        v.rbox(0, -6, 1, 2.6, 1.4, 2.6, 3, metal(GUNMETAL));
        v.sym(() => v.tube(1.5, -7, 1, 2.5, -10, 2.5, 0.8, 0.5, metal(STEEL)));
        v.set(0, -6, 4, glow(0x3fff8a));
      } },
      { name: 'armR', parent: 'torso', at: [-10, 12, 0], rot: [-0.5, 0, -0.3], build: (v) => { v.tube(0, 0, 0, -0.5, -6, 0, 3, 2.6, suit); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -6, 0], rot: [-0.8, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -4, 0.5, 2.6, 2.4, suit);
        v.rbox(0, -6, 1, 2.8, 2.4, 2.8, 2.6, fur);
        // giant wrench
        v.box(-1, -7, 1, 1, -7, 18, metal(STEEL));
        v.box(-1, -8, 1, 1, -6, 14, metal(STEEL));
        v.cyl('y', 0, -7, 20, 4, -8, -6, metal(STEEL));
        v.box(-1.5, -9, 19, 1.5, -5, 24, 0, 'sub');
        v.box(-1, -8, 3, 1, -6, 8, P.stripes('z', 2, 0xe8343f, 0x2a2a30));
      } },
      { name: 'legL', parent: 'pelvis', at: [5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.4, 3, suit); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: (v) => { v.rbox(0, -4, 1.5, 4, 3, 5, 2.6, P.stripes('y', 2, 0x4a3a2a, 0x2e241a)); v.box(-4, -2, -4, 4, -1, 6, metal(STEEL), 'paint'); } },
      { name: 'legR', parent: 'pelvis', at: [-5, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 3.4, 3, suit); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: (v) => { v.rbox(0, -4, 1.5, 4, 3, 5, 2.6, P.stripes('y', 2, 0x4a3a2a, 0x2e241a)); v.box(-4, -2, -4, 4, -1, 6, metal(STEEL), 'paint'); } },
    ],
    sockets: { jetL: { part: 'jetpack', at: [-5, -8, -3] }, jetM: { part: 'jetpack', at: [0, -8, -3] }, jetR: { part: 'jetpack', at: [5, -8, -3] }, duck: { part: 'duck', at: [0, 7, 2] } },
  },
  idle: { style: 'stand', breathRate: 0.3, breath: 0.03, bob: 0.4, sway: 0.02, armSpread: 0.1, gestureEvery: 7, gesture: 'lookAround', blinkEvery: 6, loops: [{ part: 'duck', axis: 'x', amp: 0.12, speed: 0.6 }, { part: 'duck', axis: 'y', amp: 0.25, speed: 0.2 }] },
  fx: [
    { socket: 'jetL', kind: 'smoke', color: 0x6a6a72, rate: 2, size: 0.18, speed: 0.4, spread: 0.3, life: 1, gravity: -0.4 },
    { socket: 'jetM', kind: 'embers', color: 0xffb43a, color2: 0xff6a1a, rate: 4, size: 0.06, speed: 0.6, spread: 0.4, life: 0.4, gravity: 0.5 },
    { socket: 'jetR', kind: 'smoke', color: 0x6a6a72, rate: 2, size: 0.18, speed: 0.4, spread: 0.3, life: 1, gravity: -0.4 },
  ],
  skins: [
    { id: 'turbo_base', name: 'Mono de Taller', rarity: 'comun', desc: 'Mono naranja y latas de colores.' },
    { id: 'turbo_azul', name: 'Turno de Noche', rarity: 'comun', desc: 'Mono azul marino y patito verde.', recolor: [{ hue: [20, 40], minSat: 0.6, setHue: 215 }, { hue: [45, 60], setHue: 120 }] },
    { id: 'turbo_astronauta', name: 'Ingeniera Espacial', rarity: 'raro', desc: 'Casco de pecera, traje blanco y el patito con su propio casquito.' },
    { id: 'turbo_steampunk', name: 'Vapor y Latón', rarity: 'epico', element: 'vapor', desc: 'Engranajes de latón, chistera con manómetro y jetpack de calderas.', recolor: [{ hue: [20, 40], minSat: 0.6, setHue: 35, sat: 0.6, light: 0.8 }] },
    { id: 'turbo_oro', name: 'Patente de Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Herramientas de oro y un patito de oro macizo.' },
    { id: 'turbo_mecha', name: 'Capi-Mecha Omega', rarity: 'mitico', aura: 0x3fff8a, element: 'plasma', desc: 'Pilota un exotraje gigante de capibara con reactor de plasma; entra aterrizando desde la órbita.' },
  ],
  voice: { pitch: 0.75, timbre: 'metal', sfx: 'Llaves, resortes, «cuac» de goma y motores de lata.' },
  quotes: { intro: 'Baja lentamente con el jetpack chisporroteando, aterriza y dice «vale».', victory: ['Vale.', 'Funcionó. Más o menos.', 'Remache, apunta esto.'], defeat: 'Aplaude despacio; el patito aplaude más fuerte.' },
  animNotes: 'Calma absoluta en reposo (casi inmóvil, parpadeo lento). Los gadgets se despliegan con resortes y overshoot exagerado. El patito tiene muelle y reacciona a todo con retraso.',
};
