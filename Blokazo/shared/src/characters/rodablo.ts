import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, blush, mouth, INK } from './kit.ts';

const SHELL = 0x2a5bd7, SHELL_L = 0x5b8cff, SHELL_D = 0x1a3a9a, SKIN = 0xe0ab8a, SKIN_D = 0xc28a6a, PLATE = 0xb98a6e, AMBER = 0xffb02e, BAND = 0xff4a5a;

const marble = P.veins(gloss(SHELL), gloss(SHELL_L), 6, 0.05, 131);
const skin = P.tones(SKIN, 2.5, 0.07, 132);
const plate = P.stripes('z', 3, P.tones(PLATE, 2, 0.08, 133), shade(PLATE, 0.75), 1);

function shoe(v: Vox) {
  v.rbox(0, -4, 1.5, 3.6, 2.2, 5, 2.6, P.when((x, y, z) => z > 2, gloss(BAND), gloss(0xf3efe6)));
  v.box(-4, -6, -4, 4, -6, 7, 0x2a2228, 'paint');
  v.box(-1, -2, 4, 1, -2, 5, 0xffffff, 'paint');
}

export const rodablo: CharacterDef = {
  id: 'rodablo', num: 11, name: 'RODABLO', epithet: 'El Pleno Perfecto',
  archetype: 'Embestidas', weightClass: 'pesado',
  bio: 'Armadillo campeón de la liga de bolos subterránea. Su caparazón es una bola de bolos de competición con gemas de ámbar incrustadas. Nunca ha fallado un pleno… ni un placaje.',
  personality: 'Bonachón, competitivo y supersticioso con su toalla de la suerte. Habla de sí mismo en tercera persona.',
  silhouette: 'Bola azul brillante con tres agujeros como espalda, hocico largo con orejas grandes, cinta en la frente y zapatillas de bolos bicolores.',
  palette: [SHELL, SHELL_L, SKIN, PLATE, AMBER, BAND],
  rim: 0x5b8cff, element: 'impacto', trail: 0x8fb4ff,
  stats: { weight: 112, walk: 0.85, run: 1.75, dashInitial: 1.85, air: 0.9, airAccel: 0.05, gravity: 0.12, fall: 1.9, fastFall: 2.9, jumps: 2, jumpH: 3.0, hopH: 1.3, jumpsquat: 5, traction: 0.09 },
  ratings: { power: 7, speed: 6, defense: 8, range: 4, recovery: 5, difficulty: 4 },
  passive: { name: 'Caparazón de Competición', desc: 'Mientras rueda (especial lateral, ataque en carrera o roll) bloquea todos los proyectiles frontales. Encadenar 3 golpes rodando da un «Pleno»: +10 % al siguiente ataque.' },
  moves: {
    jab1: mv('Zarpa', 'Zarpazo corto.', 4, 2, 13, 3, 75, 20, 28),
    jab2: mv('Hocicazo', 'Golpe con el hocico.', 4, 2, 14, 3, 75, 20, 28),
    jab3: mv('Bolazo', 'Se hace bola un instante y embiste.', 7, 4, 22, 6, 40, 55, 80),
    ftilt: mv('Lanzamiento', 'Gesto de lanzar una bola: golpe bajo de largo recorrido.', 9, 4, 20, 10, 35, 40, 85),
    utilt: mv('Orejas Arriba', 'Sacudida de orejas y caparazón hacia arriba.', 7, 5, 18, 9, 92, 40, 92),
    dtilt: mv('Bolo Bajo', 'Coletazo a ras de suelo.', 6, 3, 16, 7, 70, 45, 55),
    dash: mv('Strike', 'Rueda hacia delante como bola: bloquea proyectiles.', 6, 16, 24, 10, 45, 60, 75, { tags: ['armor-projectile'] }),
    fsmash: mv('Pleno', 'Embestida de caparazón con el impulso de todo el cuerpo.', 16, 5, 34, 19, 40, 40, 98, { tags: ['charge'] }),
    usmash: mv('Bola al Aire', 'Salta como una bola hacia arriba.', 13, 6, 32, 16, 88, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Bolera', 'Gira sobre la espalda golpeando a los dos lados.', 12, 10, 32, 15, 30, 40, 92, { tags: ['charge', 'multihit'] }),
    nair: mv('Bola Aérea', 'Se enrosca en el aire. Hitbox enorme.', 6, 14, 20, 9, 361, 25, 88, { ll: 8 }),
    fair: mv('Garras', 'Zarpazo aéreo doble.', 8, 6, 20, 10, 45, 30, 88, { ll: 10 }),
    bair: mv('Colaplazo', 'Cola blindada hacia atrás.', 9, 3, 22, 13, 361, 25, 98, { ll: 10 }),
    uair: mv('Voltereta', 'Voltereta con el caparazón arriba.', 7, 6, 20, 10, 85, 30, 95, { ll: 9 }),
    dair: mv('Bola de Demolición', 'Cae como una bola de bolos.', 12, 20, 28, 13, 270, 25, 80, { ll: 18, tags: ['spike'] }),
    nspec: mv('Bolo Bomba', 'Lanza un bolo que rueda y explota al tocar algo.', 16, 60, 24, 9, 50, 45, 65, { tags: ['projectile'] }),
    sspec: mv('Rodada Cargada', 'Carga girando en el sitio y sale disparado. Dirigible, bloquea proyectiles.', 10, 40, 26, 13, 40, 55, 80, { tags: ['charge', 'armor-projectile'] }),
    uspec: mv('Rebote de Pista', 'Rebota hacia arriba enroscado tres veces.', 6, 24, 28, 8, 80, 45, 55, { tags: ['recovery', 'multihit'] }),
    dspec: mv('Bolos en Pie', 'Coloca tres bolos que bloquean y caen sobre quien los golpee.', 18, 240, 20, 7, 60, 40, 50, { tags: ['trap'] }),
    super: mv('Pleno Galáctico', 'El escenario se convierte en una pista de bolos interminable; Rodablo rueda a velocidad cósmica y el rival vuela con los diez bolos.', 8, 30, 60, 38, 45, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Abrazo de Bola', pummel: 'Hocicazo', f: 'Lanzamiento Perfecto', b: 'Efecto', u: 'Bola Alta', d: 'Al Canal' }),
  },
  model: {
    hip: 11,
    parts: [
      { name: 'pelvis', at: [0, 11, 0], build: (v) => {
        v.ell(0, 0, 0, 8, 4.5, 7, plate);
        v.ell(0, 0, 4, 6, 4, 3.5, skin);
      } },
      { name: 'tail', parent: 'pelvis', at: [0, 0, -6], rot: [0.5, 0, 0], spring: { k: 60, d: 0.25, amt: 1.5, max: 0.4 }, build: (v) => { v.tube(0, 0, 0, 0, -2, -8, 2.4, 0.8, plate); } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.ell(0, 5, 2, 8, 7, 6, skin);
        v.ell(0, 4, 5, 5.5, 5.5, 3, P.tones(0xf2cfb2, 2, 0.05));
        // bowling-ball shell on the back
        v.sph(0, 7, -5, 11, marble);
        v.sph(0, 7, -5, 7, 0, 'sub');
        v.ell(0, 5, 2, 8, 7, 6, skin, 'under');
        for (const [x, y] of [[-2, 14], [2, 14], [0, 10]]) v.cyl('z', x, y, 0, 1.2, -18, -13, 0, 'sub');
        for (const [x, y] of [[-2, 14], [2, 14], [0, 10]]) v.cyl('z', x, y, 0, 1.2, -16, -15, 0x0e1a44);
        // amber gem studs
        for (const [x, y, z] of [[8, 9, -9], [-8, 9, -9], [5, 3, -13], [-5, 3, -13], [0, 17, -9], [6, 15, -7], [-6, 15, -7]]) v.sph(x, y, z, 1.4, glassGlow(AMBER));
        // towel of luck around the neck
        v.torus('y', 0, 11, 1, 5.5, 1.5, P.stripes('x', 2, 0xffffff, BAND));
      } },
      { name: 'head', parent: 'torso', at: [0, 12, 3], build: (v) => {
        v.ell(0, 4, 0, 7, 6, 6.5, plate);
        v.ell(0, 3, 2, 6, 5, 5.5, skin);
        // long snout
        v.tube(0, 3, 4, 0, 2, 12, 3.4, 2.2, skin);
        v.ell(0, 2.5, 13, 2.2, 1.6, 1, gloss(0x3a2228));
        mouth(v, 'smile', 0, 0, 10);
        // headband
        v.box(-7, 6, -7, 7, 7, 7, P.stripes('x', 4, BAND, 0xffffff), 'paint');
        blush(v, 4, 2, 7);
      } },
      ...eyes('head', 3.2, 4.5, 6.4, { w: 1.6, h: 2, iris: 0x3a2228, sclera: null }, 0.35),
      { name: 'earL', parent: 'head', at: [4.5, 8, -1], rot: [-0.2, 0, -0.5], spring: { k: 60, d: 0.22, amt: 2, max: 0.5 }, build: (v) => { v.ell(0, 3, 0, 2.2, 4, 1.2, skin); v.ell(0, 3, 1, 1.2, 3, 0.4, 0xf2a7a0); } },
      { name: 'earR', parent: 'head', at: [-4.5, 8, -1], rot: [-0.2, 0, 0.5], spring: { k: 60, d: 0.22, amt: 2, max: 0.5 }, build: (v) => { v.ell(0, 3, 0, 2.2, 4, 1.2, skin); v.ell(0, 3, 1, 1.2, 3, 0.4, 0xf2a7a0); } },
      { name: 'armL', parent: 'torso', at: [7.5, 8, 2], rot: [0, 0, 0.45], build: (v) => { v.tube(0, 0, 0, 0.5, -5, 0, 2.4, 2, skin); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -5, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 2, 2.2, skin);
        v.cyl('y', 0, 0, 0, 2.6, -1, 0, P.stripes('x', 2, 0xffffff, BAND));
        for (const x of [-1, 1]) v.tube(x, -5, 1, x, -7, 2.5, 0.6, 0.4, 0xf3efe6);
      } },
      { name: 'armR', parent: 'torso', at: [-7.5, 8, 2], rot: [0, 0, -0.45], build: (v) => { v.tube(0, 0, 0, -0.5, -5, 0, 2.4, 2, skin); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -5, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 2, 2.2, skin);
        for (const x of [-1, 1]) v.tube(x, -5, 1, x, -7, 2.5, 0.6, 0.4, 0xf3efe6);
      } },
      { name: 'legL', parent: 'pelvis', at: [4.5, -3, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.4, skin); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: shoe },
      { name: 'legR', parent: 'pelvis', at: [-4.5, -3, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2.8, 2.4, skin); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: shoe },
    ],
    sockets: { shell: { part: 'torso', at: [0, 18, -5] }, feet: { part: 'shinL', at: [0, -6, 0] } },
  },
  idle: { style: 'stand', breathRate: 0.45, breath: 0.035, bob: 0.7, sway: 0.03, armSpread: 0.15, gestureEvery: 5, gesture: 'hop', blinkEvery: 4 },
  fx: [{ socket: 'shell', kind: 'sparkles', color: 0xffc04a, color2: 0x8fb4ff, rate: 1.5, size: 0.08, speed: 0.1, spread: 1, life: 0.9 }],
  skins: [
    { id: 'rodablo_base', name: 'Bola Azul', rarity: 'comun', desc: 'La bola de competición de toda la vida.' },
    { id: 'rodablo_rubi', name: 'Rubí', rarity: 'comun', desc: 'Bola roja con gemas verdes.', recolor: [{ hue: [200, 250], setHue: 355 }, { hue: [25, 50], setHue: 140 }] },
    { id: 'rodablo_retro', name: 'Liga del 75', rarity: 'raro', desc: 'Camisa de bolera con nombre bordado y gafas de pasta.' },
    { id: 'rodablo_lava', name: 'Bola de Lava', rarity: 'epico', element: 'fuego', desc: 'Caparazón de magma que deja surcos ardientes al rodar.', recolor: [{ hue: [200, 250], setHue: 15, light: 0.9 }] },
    { id: 'rodablo_oro', name: 'Bola de Oro 300', rarity: 'legendario', aura: 0xffd24a, desc: 'Bola de oro con diamantes: el trofeo de una partida perfecta.' },
    { id: 'rodablo_planeta', name: 'Planetoide', rarity: 'mitico', aura: 0x5b8cff, element: 'gravedad', desc: 'Su caparazón es un planeta diminuto con océanos, nubes y una luna orbitando; entra cayendo como un meteorito.' },
  ],
  voice: { pitch: 0.8, timbre: 'grave', sfx: 'Estruendo de bolos, rodar sobre madera y aplausos de bolera.' },
  quotes: { intro: 'Entra rodando por una pista de bolos y derriba diez bolos al frenar.', victory: ['¡Rodablo hace PLENO!', 'Trescientos puntos. Como siempre.', 'Que alguien me pase la toalla.'], defeat: 'Aplaude con resignación deportiva.' },
  animNotes: 'Transiciones constantes de bípedo a bola: el enroscado dura 3 frames y se ve como un muelle. Mucho squash al rebotar. Las orejas rebotan con retraso.',
};
