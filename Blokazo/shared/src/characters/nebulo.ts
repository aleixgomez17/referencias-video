import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, INK } from './kit.ts';

const INDIGO = 0x2c2a72, INDIGO_D = 0x1d1b4f, DISC = 0xd9ccff, DISC_D = 0xb3a2ef, BEAK = 0xffc04a, GOLD = 0xffcf5a, BRASS = 0xc98f3a, STAR = 0xfff3c0;
const GALAXY = [0x140d3a, 0x2b1666, 0x4b1f8f, 0x7a2fae, 0xc04aa8];

/** Plumage with tiny glowing constellation stars. */
const plumage = (seed: number) => P.speckle(P.stripes('y', 3, P.tones(INDIGO, 2.5, 0.1, seed), INDIGO_D, 1), glow(STAR), 0.03, seed + 1);
const galaxy = (seed: number) => P.speckle(P.blend(GALAXY[1], GALAXY[3], 4, 4, seed), (x, y, z) => ((x + y + z) % 3 === 0 ? hot(STAR) : glow(0xc9b8ff)), 0.05, seed + 2);

export const nebulo: CharacterDef = {
  id: 'nebulo', num: 13, name: 'NÉBULO', epithet: 'El Astrónomo de Medianoche',
  archetype: 'Gravedad', weightClass: 'medio',
  bio: 'Búho sabio que cartografió todas las estrellas del cielo… y luego inventó unas cuantas. Su capa es un trozo de galaxia que tomó prestado y nunca devolvió.',
  personality: 'Erudito, pausado y con un humor muy seco. Corrige la pronunciación de sus rivales.',
  silhouette: 'Esfera de plumas índigo con disco facial claro, dos penachos-oreja, monóculo dorado, capa de galaxia hasta el suelo y un telescopio bajo el ala.',
  palette: [INDIGO, DISC, BEAK, GOLD, GALAXY[3], GALAXY[4]],
  rim: 0x9f8aff, element: 'gravedad', trail: 0xc9b8ff,
  stats: { weight: 94, walk: 0.85, run: 1.45, dashInitial: 1.5, air: 1.0, airAccel: 0.06, gravity: 0.09, fall: 1.5, fastFall: 2.5, jumps: 3, jumpH: 3.2, hopH: 1.4, jumpsquat: 4, traction: 0.1, glide: true },
  ratings: { power: 6, speed: 4, defense: 6, range: 8, recovery: 8, difficulty: 7 },
  passive: { name: 'Órbita', desc: 'Sus proyectiles no desaparecen: entran en órbita a su alrededor (máx. 3) y protegen. Puede lanzarlos de nuevo con el especial lateral.' },
  moves: {
    jab1: mv('Ala Erudita', 'Golpe de ala.', 4, 2, 13, 2.5, 75, 20, 25),
    jab2: mv('Telescopazo', 'Golpe con el telescopio.', 5, 2, 15, 3, 75, 20, 28),
    jab3: mv('Eureka', 'Destello de estrella que empuja.', 7, 3, 20, 5, 45, 50, 72),
    ftilt: mv('Catalejo Extensible', 'Extiende el telescopio como una lanza.', 9, 4, 20, 9, 38, 35, 85),
    utilt: mv('Penachos', 'Cabezazo de orejas hacia arriba.', 6, 5, 16, 8, 90, 35, 90),
    dtilt: mv('Pluma Baja', 'Barrido de capa.', 6, 4, 16, 6, 70, 40, 55),
    dash: mv('Planeo Nocturno', 'Se lanza con las alas abiertas.', 9, 10, 22, 8, 55, 50, 70),
    fsmash: mv('Supernova', 'Abre la capa y una estrella explota delante.', 16, 4, 34, 16, 361, 40, 96, { tags: ['charge'] }),
    usmash: mv('Constelación', 'Dibuja una constelación por encima que golpea.', 13, 10, 30, 14, 90, 30, 98, { tags: ['charge', 'multihit'] }),
    dsmash: mv('Pozo Gravitatorio', 'Atrae a los cercanos y estalla.', 14, 10, 32, 14, 30, 40, 90, { tags: ['charge'] }),
    nair: mv('Galaxia Espiral', 'Gira con la capa extendida.', 6, 12, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Garra Lunar', 'Garras por delante en arco.', 8, 4, 20, 10, 45, 30, 90, { ll: 9 }),
    bair: mv('Contraluz', 'Golpe de ala hacia atrás.', 9, 3, 22, 12, 361, 25, 98, { ll: 10 }),
    uair: mv('Cénit', 'Penachos al cielo.', 6, 5, 18, 9, 85, 30, 94, { ll: 8 }),
    dair: mv('Meteorito', 'Cae como un meteorito con estela.', 14, 6, 28, 12, 270, 20, 80, { ll: 16, tags: ['spike'] }),
    nspec: mv('Estrella Enana', 'Lanza una estrella lenta que luego orbita.', 16, 90, 22, 6, 50, 35, 50, { tags: ['projectile'] }),
    sspec: mv('Lanzamiento Orbital', 'Dispara las estrellas en órbita en línea recta.', 10, 30, 20, 5, 40, 40, 55, { tags: ['projectile'] }),
    uspec: mv('Ingravidez', 'Anula su gravedad: sube flotando en la dirección deseada.', 8, 30, 22, 0, 0, 0, 0, { tags: ['recovery'] }),
    dspec: mv('Campo Gravitatorio', 'Crea una zona donde todo cae más lento (incluidos proyectiles).', 18, 240, 22, 0, 0, 0, 0, { tags: ['trap', 'zone'] }),
    super: mv('Big Bang', 'Todo se vuelve negro; Nébulo enfoca el telescopio y una galaxia entera colapsa sobre el rival.', 10, 60, 60, 38, 70, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Abrazo Estelar', pummel: 'Picotazo Sabio', f: 'Paralaje', b: 'Eclipse', u: 'Ascensión Recta', d: 'Agujero Negro' }),
  },
  model: {
    hip: 10,
    parts: [
      { name: 'pelvis', at: [0, 10, 0], build: (v) => { v.ell(0, 0, 0, 8, 5, 7.5, plumage(141)); } },
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], build: (v) => {
        v.ell(0, 5, 0, 9.5, 8, 8.5, plumage(142));
        // chest with chevron feathers
        v.ell(0, 4, 4, 6.5, 6.5, 5, P.stripes('y', 2, DISC, DISC_D, 1));
        // brass chain + pocket watch
        for (let x = -5; x <= 3; x++) v.set(x, 6 - Math.round(Math.abs(x + 1) * 0.35), 9, metal(GOLD));
        v.cyl('z', 4, 4, 0, 1.8, 8, 9, metal(GOLD)); v.set(4, 4, 10, glow(0xffffff));
      } },
      { name: 'cape', parent: 'torso', at: [0, 11, -7], spring: { k: 35, d: 0.22, amt: 2.5, max: 0.55 }, build: (v) => {
        for (let y = -19; y <= 0; y++) {
          const w = 9 + Math.round(-y * 0.32);
          const z = Math.round(-1.5 * Math.sin((-y / 19) * Math.PI));
          v.box(-w, y, z - 1, w, y, z, galaxy(143));
        }
        // gold clasp edge
        v.box(-9, 0, -1, 9, 0, 1, metal(GOLD));
        v.box(-15, -19, -2, 15, -19, 0, metal(GOLD), 'paint');
      } },
      { name: 'head', parent: 'torso', at: [0, 12, 0.5], build: (v) => {
        v.ell(0, 7, 0, 11, 9, 9.5, plumage(144));
        // heart-shaped facial disc
        v.sym(() => v.ell(4.5, 7, 6, 5.5, 6.5, 3.5, P.rings(4.5, 7, 9, 1.6, DISC, DISC_D)));
        // beak
        v.tube(0, 5, 8, 0, 2, 10, 1.8, 0.6, gloss(BEAK));
        // brow ridge
        v.sym(() => { for (let x = 1; x <= 9; x++) v.set(x, 12 + Math.round(x * 0.25), 7, INDIGO_D); });
      } },
      ...eyes('head', 4.6, 7.5, 9, { w: 3, h: 3, iris: 0xffa51a, iris2: 0xffe27a, sclera: null, glowIris: true }, 0.2),
      { name: 'monocle', parent: 'head', at: [4.6, 7.5, 10.5], build: (v) => { v.torus('z', 0, 0, 0, 4, 0.6, metal(GOLD)); for (let i = 0; i < 6; i++) v.set(4 + Math.round(i * 0.3), -4 - i, -1 - Math.round(i * 0.5), metal(GOLD)); } },
      { name: 'tuftL', parent: 'head', at: [7, 14, 0], rot: [-0.2, 0, -0.4], spring: { k: 60, d: 0.25, amt: 2, max: 0.5 }, build: (v) => { v.tube(0, 0, 0, 1, 7, -2, 2.6, 0.6, plumage(145)); v.set(1, 8, -2, hot(STAR)); } },
      { name: 'tuftR', parent: 'head', at: [-7, 14, 0], rot: [-0.2, 0, 0.4], spring: { k: 60, d: 0.25, amt: 2, max: 0.5 }, build: (v) => { v.tube(0, 0, 0, -1, 7, -2, 2.6, 0.6, plumage(146)); v.set(-1, 8, -2, hot(STAR)); } },
      { name: 'armL', parent: 'torso', at: [9, 9, 0], rot: [0, 0, 0.2], build: (v) => {
        // wing: layered feathers
        for (let i = 0; i < 5; i++) v.tube(0, -i * 0.5, -i * 0.8, 1.5, -9 + i, -i * 0.8, 2.2, 1, P.stripes('y', 3, INDIGO, INDIGO_D));
      } },
      { name: 'foreL', parent: 'armL', at: [1.5, -8, 0], build: (v) => { for (let i = 0; i < 4; i++) v.tube(0, 0, -i, i * 0.6, -5, -i * 1.2, 1.4, 0.6, i % 2 ? GALAXY[2] : INDIGO); } },
      { name: 'armR', parent: 'torso', at: [-9, 9, 0], rot: [-0.5, 0, -0.35], build: (v) => {
        for (let i = 0; i < 5; i++) v.tube(0, -i * 0.5, -i * 0.8, -1.5, -9 + i, -i * 0.8, 2.2, 1, P.stripes('y', 3, INDIGO, INDIGO_D));
      } },
      { name: 'foreR', parent: 'armR', at: [-1.5, -8, 0], rot: [-0.6, 0, 0], build: (v) => {
        for (let i = 0; i < 4; i++) v.tube(0, 0, -i, -i * 0.6, -5, -i * 1.2, 1.4, 0.6, i % 2 ? GALAXY[2] : INDIGO);
        // brass telescope held along the wing
        v.cyl('z', 0, -4, 2, 2.6, -2, 4, P.stripes('z', 3, metal(BRASS), metal(shade(BRASS, 1.2))));
        v.cyl('z', 0, -4, 2, 2, 4, 11, P.stripes('z', 4, metal(BRASS), metal(0x6b3d1f)));
        v.cyl('z', 0, -4, 2, 1.5, 11, 15, metal(BRASS));
        v.cyl('z', 0, -4, 2, 1.1, 15, 15, glassGlow(0x9fe8ff));
      } },
      { name: 'legL', parent: 'pelvis', at: [4, -4, 2], build: (v) => { v.tube(0, 0, 0, 0, -2, 0, 2.2, 1.6, plumage(147)); } },
      { name: 'shinL', parent: 'legL', at: [0, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1, 1, gloss(BEAK)); for (const x of [-1.5, 0, 1.5]) v.tube(0, -3, 0, x, -4, 3, 0.8, 0.5, gloss(BEAK)); v.tube(0, -3, 0, 0, -4, -2, 0.7, 0.5, gloss(BEAK)); } },
      { name: 'legR', parent: 'pelvis', at: [-4, -4, 2], build: (v) => { v.tube(0, 0, 0, 0, -2, 0, 2.2, 1.6, plumage(148)); } },
      { name: 'shinR', parent: 'legR', at: [0, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1, 1, gloss(BEAK)); for (const x of [-1.5, 0, 1.5]) v.tube(0, -3, 0, x, -4, 3, 0.8, 0.5, gloss(BEAK)); v.tube(0, -3, 0, 0, -4, -2, 0.7, 0.5, gloss(BEAK)); } },
      { name: 'orbit', parent: 'pelvis', at: [0, 14, 0], build: (v) => {
        // three small orbiting star-stones on a ring
        for (const a of [0, 2.1, 4.2]) { const x = Math.round(Math.cos(a) * 15), z = Math.round(Math.sin(a) * 15); v.sph(x, 0, z, 1.6, hot(STAR)); v.set(x, 2, z, glow(0xffffff)); }
      } },
    ],
    sockets: { cape: { part: 'cape', at: [0, -17, -1] }, scope: { part: 'foreR', at: [0, -4, 16] }, orbit: { part: 'orbit', at: [15, 0, 0] } },
  },
  idle: {
    style: 'stand', breathRate: 0.35, breath: 0.04, bob: 0.5, sway: 0.03, armSpread: 0.1, gestureEvery: 7, gesture: 'readStars', blinkEvery: 6,
    loops: [{ part: 'orbit', axis: 'y', amp: 3.14159, speed: 0.08 }, { part: 'orbit', axis: 'x', amp: 0.12, speed: 0.15 }, { part: 'head', axis: 'z', amp: 0.08, speed: 0.13 }],
  },
  fx: [
    { socket: 'cape', kind: 'stars', color: 0xfff3c0, color2: 0xc9b8ff, rate: 3, size: 0.06, speed: 0.05, spread: 1, life: 2.2, gravity: -0.02 },
    { socket: 'orbit', kind: 'motes', color: 0xfff3c0, rate: 6, size: 0.05, speed: 0.05, spread: 1, life: 0.8 },
  ],
  skins: [
    { id: 'nebulo_base', name: 'Medianoche', rarity: 'comun', desc: 'Plumaje índigo y capa de nebulosa violeta.' },
    { id: 'nebulo_nieve', name: 'Búho Nival', rarity: 'comun', desc: 'Plumas blancas con motas grises y capa azul hielo.', recolor: [{ hue: [230, 260], sat: 0.15, light: 2.6 }, { hue: [260, 330], setHue: 200 }] },
    { id: 'nebulo_profesor', name: 'Catedrático', rarity: 'raro', desc: 'Birrete, toga y un globo terráqueo bajo el ala.' },
    { id: 'nebulo_solar', name: 'Erupción Solar', rarity: 'epico', element: 'sol', desc: 'Plumaje de corona solar y estrellas que queman.', recolor: [{ minSat: 0.2, setHue: 25, light: 1.2 }] },
    { id: 'nebulo_oro', name: 'Astrolabio de Oro', rarity: 'legendario', aura: 0xffd24a, desc: 'Plumas de oro con engranajes de astrolabio orbitando.' },
    { id: 'nebulo_cosmos', name: 'Arquitecto del Cosmos', rarity: 'mitico', aura: 0xc9b8ff, element: 'cosmos', desc: 'Su cuerpo se convierte en un cielo estrellado con forma de búho y anillos planetarios; entra naciendo de una supernova.' },
  ],
  voice: { pitch: 0.85, timbre: 'suave', sfx: 'Campanas de cristal, mecanismos de relojería y zumbidos cósmicos.' },
  quotes: { intro: 'Una estrella fugaz cae, se abre como un pétalo de luz y Nébulo se ajusta el monóculo.', victory: ['Elemental, mi querido rival.', 'Según mis cálculos… gané.', 'Las estrellas ya lo sabían.'], defeat: 'Aplaude con dos toques secos de ala, ajustándose el monóculo.' },
  animNotes: 'Movimientos económicos y precisos. La cabeza gira hasta 180° (¡búho!) en la mirada. La capa flota como si no hubiera gravedad. Las estrellas orbitan siempre.',
};
