import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, INK } from './kit.ts';

const BLACK = 0x1f2740, BLACK_L = 0x2f3a5a, BELLY = 0xf3f7ff, BEAK = 0xffa62b, ICE = 0x9fe6ff, ICE_D = 0x5fb8e8, SNOW = 0xf5fbff, CORD = 0x2b3a7a, GOLD = 0xe8c04a;

const plumage = P.tones(BLACK, 3, 0.12, 51);
const ice = P.speckle(gloss(ICE), gloss(0xd8f6ff), 0.12, 52);
const lacquer = P.stripes('y', 3, ice, gloss(ICE_D), 1);

function blade(v: Vox) {
  // icicle katana: wrapped grip, round gold guard, long curved glowing blade with a bright edge
  v.cyl('y', 0, 0, 0, 1.3, -4, 4, P.checker(1, CORD, 0xe8e8f4));
  v.cyl('y', 0, 0, 0, 3, 5, 5, metal(GOLD));
  v.set(0, -5, 0, metal(GOLD));
  for (let i = 0; i < 26; i++) {
    const y = 6 + i, z = Math.round((i * i) / 90);
    const tip = i > 22;
    v.box(0, y, z - (tip ? 0 : 1), 0, y, z + 1, glow(i % 5 === 0 ? 0xd8fbff : ICE));
    if (!tip) v.set(0, y, z + 2, hot(0xeaffff));
  }
}

export const escarcha: CharacterDef = {
  id: 'escarcha', num: 2, name: 'ESCARCHA', epithet: 'Filo del Glaciar',
  archetype: 'Espadachín ligero', weightClass: 'ligero',
  bio: 'Pingüino samurái del Glaciar Eterno. Forjó su katana con el carámbano más antiguo del polo y juró no desenvainarla en vano… aunque la desenvaina mucho.',
  personality: 'Solemne, disciplinado y muy teatral. Hace reverencias antes y después de cada combate.',
  silhouette: 'Cuerpo de huevo con casco de cuernos lunares de hielo, capa de nieve y una katana curva y brillante más larga que él.',
  palette: [BLACK, BELLY, BEAK, ICE, ICE_D, GOLD],
  rim: 0x7fdcff, element: 'hielo', trail: 0xbff4ff,
  stats: { weight: 84, walk: 1.0, run: 1.85, dashInitial: 1.9, air: 1.02, airAccel: 0.07, gravity: 0.12, fall: 1.8, fastFall: 2.8, jumps: 2, jumpH: 3.4, hopH: 1.5, jumpsquat: 3, traction: 0.05 },
  ratings: { power: 6, speed: 7, defense: 4, range: 8, recovery: 5, difficulty: 6 },
  passive: { name: 'Escarcha Acumulada', desc: 'Los golpes de katana dejan cargas de escarcha en el rival (máx. 3). Al tercer golpe el rival se congela 20 frames. Además, Escarcha patina: frena despacio y su roll es más largo.' },
  moves: {
    jab1: mv('Tsuki', 'Estocada recta y rapidísima.', 3, 2, 12, 2.5, 70, 20, 25),
    jab2: mv('Kesa', 'Corte diagonal.', 3, 2, 13, 2.5, 70, 20, 25),
    jab3: mv('Nieve Final', 'Corte ascendente que deja un abanico de nieve.', 5, 3, 20, 5, 45, 50, 75),
    ftilt: mv('Iaido', 'Desenvaina y corta en horizontal: punta más fuerte.', 7, 3, 20, 10, 40, 35, 90),
    utilt: mv('Media Luna', 'Arco por encima de la cabeza.', 6, 6, 16, 8, 92, 30, 95),
    dtilt: mv('Deslizamiento', 'Se tumba sobre la barriga y patina cortando.', 6, 8, 18, 7, 30, 40, 70),
    dash: mv('Tobogán', 'Panzazo en carrera, larguísimo.', 7, 12, 20, 8, 60, 50, 65),
    fsmash: mv('Corte del Glaciar', 'Gran corte vertical; la punta congela.', 15, 3, 34, 17, 361, 40, 96, { tags: ['charge'] }),
    usmash: mv('Pilar de Hielo', 'Clava la katana y brota un pilar de hielo.', 12, 6, 30, 15, 90, 35, 96, { tags: ['charge'] }),
    dsmash: mv('Rosa de Escarcha', 'Corte giratorio a ras de suelo, ambos lados.', 9, 4, 30, 13, 30, 40, 88, { tags: ['charge'] }),
    nair: mv('Torbellino', 'Gira con la katana extendida.', 5, 10, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Luna Creciente', 'Arco frontal de arriba abajo, perfecto para presionar.', 6, 4, 20, 9, 45, 30, 85, { ll: 8 }),
    bair: mv('Retorno', 'Corte invertido hacia atrás sin girarse.', 8, 3, 20, 11, 361, 30, 95, { ll: 10 }),
    uair: mv('Copo Ascendente', 'Corte en arco sobre la cabeza.', 5, 5, 18, 8, 85, 30, 90, { ll: 7 }),
    dair: mv('Estalactita', 'Cae en vertical con la punta por delante.', 12, 20, 24, 10, 280, 20, 70, { ll: 16, tags: ['spike'] }),
    nspec: mv('Senbon Helado', 'Lanza 3 agujas de hielo; cargado, 5.', 12, 30, 22, 3, 40, 20, 35, { tags: ['projectile', 'charge'] }),
    sspec: mv('Iai Relámpago', 'Desenvaina en un parpadeo y atraviesa al rival.', 14, 4, 28, 12, 45, 50, 80, { tags: ['dash'] }),
    uspec: mv('Ventisca Ascendente', 'Sube girando dentro de un remolino de nieve.', 6, 20, 28, 7, 80, 50, 55, { tags: ['recovery', 'multihit'] }),
    dspec: mv('Espejo de Hielo', 'Contraataque: si le golpean, corta desde atrás y congela.', 4, 22, 26, 9, 361, 60, 70, { tags: ['counter'] }),
    super: mv('Mil Cortes del Invierno', 'Envaina despacio; el escenario se congela y mil cortes atraviesan la pantalla al cerrarse la vaina.', 6, 4, 70, 38, 45, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Abrazo Polar', pummel: 'Picotazo', f: 'Patinazo', b: 'Ventisca Trasera', u: 'Géiser', d: 'Hielo Fino' }),
  },
  model: {
    hip: 9,
    parts: [
      { name: 'pelvis', at: [0, 9, 0], build: (v) => {
        v.ell(0, 1, 0, 8, 5, 7, plumage);
        v.ell(0, 1, 3, 6, 4.5, 5, BELLY);
        // ice tassets (kusazuri)
        v.sym(() => { v.box(3, -3, 2, 8, 1, 7, lacquer, 'add'); });
        v.box(-8, -3, 2, 8, 1, 7, 0, 'sub');
        v.sym(() => { for (let i = 0; i < 3; i++) v.box(4 + i, -2 + i, 3 + i, 9 - i * 0, 0, 3 + i, lacquer); });
        v.box(-8, 2, -8, 8, 3, 8, P.stripes('x', 3, CORD, shade(CORD, 1.3)), 'paint');
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.ell(0, 5, 0, 8.5, 8, 7.5, plumage);
        v.ell(0, 4, 3.5, 6.5, 7, 5, P.tones(BELLY, 2.5, 0.05, 53));
        // do (chest plate): translucent ice with gold lacing
        v.rbox(0, 5, 4, 7.5, 5.5, 4.5, 3, lacquer, 'add');
        v.rbox(0, 5, 2, 6, 4.5, 4, 3, 0, 'sub');
        v.ell(0, 4, 3.5, 6, 6.5, 4.5, P.tones(BELLY, 2.5, 0.05, 53), 'under');
        v.sym(() => { for (const y of [2, 5, 8]) v.set(5, y, 8, metal(GOLD)); });
      } },
      { name: 'cape', parent: 'torso', at: [0, 11, -6], spring: { k: 40, d: 0.22, amt: 3, max: 0.7 }, build: (v) => {
        for (let y = -14; y <= 0; y++) {
          const w = 7 + Math.round((-y) * 0.35);
          v.box(-w, y, -1 + Math.round(y * 0.1), w, y, 0 + Math.round(y * 0.1), P.speckle(SNOW, 0xc9e3f7, 0.2, 54 + y));
        }
        v.box(-9, -14, -3, 9, -12, 0, P.stripes('x', 3, 0xd4ecff, SNOW), 'paint');
      } },
      { name: 'head', parent: 'torso', at: [0, 12, 0.5], build: (v) => {
        v.ell(0, 7, 0, 10, 9, 9, plumage);
        // white face mask
        v.ell(0, 6, 4, 8, 6.5, 6, BELLY);
        v.sym(() => v.ell(5, 9, 5, 3.5, 3, 4, BELLY));
        // beak
        v.tube(0, 5, 8, 0, 4, 13, 2.6, 0.8, gloss(BEAK));
        v.box(-2, 4, 9, 2, 4, 12, gloss(shade(BEAK, 0.75)), 'paint');
        // kabuto helmet
        v.ell(0, 11, -1, 10.6, 6.5, 10, P.stripes('y', 2, lacquer, gloss(ICE_D)), 'add');
        v.ell(0, 9.5, 1, 10, 5.5, 9.5, 0, 'sub');
        v.ell(0, 7, 0, 10, 9, 9, plumage, 'under');
        v.ell(0, 6, 4, 8, 6.5, 6, BELLY, 'paint');
        v.cyl('y', 0, 0, 0, 11.5, 9, 9, gloss(ICE_D), 'add', 11);
        v.cyl('y', 0, 0, 0, 10, 9, 9, 0, 'sub', 9.5);
        // shikoro flaps
        v.sym(() => { v.box(9, 3, -7, 11, 9, 3, lacquer); });
        // crescent crest (maedate)
        for (let a = 0; a <= 16; a++) {
          const t = Math.PI * (0.15 + 0.7 * a / 16);
          const x = Math.round(Math.cos(t) * 7), y = Math.round(Math.sin(t) * 5);
          v.set(x, 13 + y, 8, glow(0xd8fbff)); v.set(x, 13 + y - 1, 8, glow(ICE));
        }
        v.sph(0, 14, 8.5, 1.6, metal(GOLD));
      } },
      ...eyes('head', 4, 7.5, 8.6, { w: 2.5, h: 3, iris: 0x2b7bff, iris2: 0x7fe9ff, angry: 1.2 }, 0.25),
      { name: 'armL', parent: 'torso', at: [8, 9, 0], rot: [0, 0, 0.35], build: (v) => {
        v.tube(0, 0, 0, 1, -8, 0, 2.6, 1.6, plumage);
        v.ell(1, -1, 0, 4, 3, 4, lacquer);
      } },
      { name: 'foreL', parent: 'armL', at: [1, -8, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1.6, 1, plumage); } },
      { name: 'armR', parent: 'torso', at: [-8, 9, 0], rot: [0, 0, -0.35], build: (v) => {
        v.tube(0, 0, 0, -1, -8, 0, 2.6, 1.6, plumage);
        v.ell(-1, -1, 0, 4, 3, 4, lacquer);
      } },
      { name: 'foreR', parent: 'armR', at: [-1, -8, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1.6, 1, plumage); } },
      { name: 'weapon', parent: 'foreR', at: [0, -3, 1], rot: [0.9, 0, -0.5], build: blade },
      { name: 'legL', parent: 'pelvis', at: [4, -3, 1], build: (v) => { v.tube(0, 0, 0, 0, -2, 0, 2, 1.8, plumage); } },
      { name: 'shinL', parent: 'legL', at: [0, -2, 0], build: (v) => { v.rbox(0, -2.5, 2.5, 3, 1.4, 4, 2.5, gloss(BEAK)); v.box(-2, -3, 6, 2, -3, 6, gloss(shade(BEAK, 0.8))); } },
      { name: 'legR', parent: 'pelvis', at: [-4, -3, 1], build: (v) => { v.tube(0, 0, 0, 0, -2, 0, 2, 1.8, plumage); } },
      { name: 'shinR', parent: 'legR', at: [0, -2, 0], build: (v) => { v.rbox(0, -2.5, 2.5, 3, 1.4, 4, 2.5, gloss(BEAK)); v.box(-2, -3, 6, 2, -3, 6, gloss(shade(BEAK, 0.8))); } },
    ],
    sockets: { cape: { part: 'cape', at: [0, -12, -2] }, blade: { part: 'weapon', at: [0, 20, 5] } },
  },
  idle: { style: 'stand', breathRate: 0.4, breath: 0.03, bob: 0.4, sway: 0.02, armSpread: 0.25, gestureEvery: 6, gesture: 'twirl', blinkEvery: 5 },
  fx: [
    { socket: 'cape', kind: 'snow', color: 0xffffff, rate: 6, size: 0.06, speed: 0.3, spread: 1, life: 2, gravity: 0.1 },
    { socket: 'blade', kind: 'sparkles', color: 0xbff4ff, color2: 0xffffff, rate: 4, size: 0.08, speed: 0.1, spread: 1, life: 0.8 },
  ],
  skins: [
    { id: 'escarcha_base', name: 'Ronin Polar', rarity: 'comun', desc: 'Armadura de hielo del glaciar.' },
    { id: 'escarcha_sakura', name: 'Hielo Sakura', rarity: 'comun', desc: 'Armadura de hielo rosado.', recolor: [{ hue: [180, 220], setHue: 330 }] },
    { id: 'escarcha_shogun', name: 'Shōgun', rarity: 'raro', desc: 'Casco de cuernos dorados, estandarte a la espalda y bigote de escarcha.' },
    { id: 'escarcha_obsidiana', name: 'Filo de Obsidiana', rarity: 'epico', element: 'sombra', desc: 'Katana de cristal negro y cortes que dejan grietas violetas.', recolor: [{ hue: [180, 220], setHue: 275, light: 0.6 }] },
    { id: 'escarcha_oro', name: 'Emperador Dorado', rarity: 'legendario', aura: 0xffd24a, desc: 'Armadura de oro y hoja de luz solar.' },
    { id: 'escarcha_kirin', name: 'Espíritu del Kirin Helado', rarity: 'mitico', aura: 0x9ff3ff, element: 'aurora', desc: 'Se fusiona con un kirin de hielo: crin de aurora, cuernos de cristal y entrada galopando sobre el viento.' },
  ],
  voice: { pitch: 1.1, timbre: 'suave', sfx: 'Desenvainar cristalino, crujidos de hielo y viento helado.' },
  quotes: { intro: 'Se desliza sobre la barriga hasta el centro, se levanta y hace una reverencia.', victory: ['El acero frío no duda.', 'Una reverencia para el vencido.', 'El invierno siempre llega.'], defeat: 'Aplaude con las aletas, con una reverencia digna.' },
  animNotes: 'Movimientos de iaido: quietud total → corte instantáneo (1 frame) → pose congelada larga. Camina de lado a lado como pingüino; corre patinando sobre la barriga si mantiene el dash.',
};
