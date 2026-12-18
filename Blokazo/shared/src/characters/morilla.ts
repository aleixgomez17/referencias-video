import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, blush, mouth, INK } from './kit.ts';

const CAP = 0x8e3fd6, CAP_D = 0x6a2aa8, SPOT = 0xf6e8ff, GILL = 0xe9d3b8, SKIN = 0xffe6d1, MOSS = 0x5f9b3a, MOSS_D = 0x3f6f2a, MOSS_L = 0x8cc75a;
const BARK = 0x6b4a32, POT_G = 0x6bff8a, POT_P = 0xff5fd2, POT_B = 0x5fc8ff, HAIR = 0xa7e0d0;

const moss = P.speckle(P.tones(MOSS, 2.5, 0.12, 121), MOSS_L, 0.12, 122);

function vial(v: Vox, x: number, y: number, z: number, c: number) {
  v.ell(x, y, z, 1.6, 1.8, 1.6, glassGlow(c));
  v.box(x, y + 2, z, x, y + 3, z, glass(0xdfffff));
  v.set(x, y + 4, z, BARK);
}

export const morilla: CharacterDef = {
  id: 'morilla', num: 9, name: 'MORILLA', epithet: 'Bruja del Sotobosque',
  archetype: 'Estados alterados', weightClass: 'ligero',
  bio: 'Seta bruja que nació en un círculo de hadas. Destila pociones con rocío y esporas; algunas curan, otras convierten a sus rivales en rana (por unos segundos).',
  personality: 'Misteriosa, cotilla y muy despistada con las etiquetas de sus pociones. Se ríe con un «jijiji» húmedo.',
  silhouette: 'Sombrero-seta enorme y caído en punta, cuerpo pequeño envuelto en túnica de musgo y un caldero colgando.',
  palette: [CAP, SPOT, SKIN, MOSS, POT_G, POT_P],
  rim: 0xb86bff, element: 'esporas', trail: 0x9dff7a,
  stats: { weight: 82, walk: 0.9, run: 1.5, dashInitial: 1.55, air: 0.98, airAccel: 0.06, gravity: 0.095, fall: 1.5, fastFall: 2.4, jumps: 2, jumpH: 3.3, hopH: 1.4, jumpsquat: 4, traction: 0.1, float: true },
  ratings: { power: 5, speed: 5, defense: 4, range: 7, recovery: 6, difficulty: 8 },
  passive: { name: 'Mezcla Inestable', desc: 'Su especial neutral saca una poción aleatoria de 5 (veneno, rana, sueño, curación, explosión). El HUD enseña la siguiente poción para poder planificar.' },
  moves: {
    jab1: mv('Escoba', 'Golpe con la escoba de ramas.', 4, 2, 12, 2.5, 75, 20, 25),
    jab2: mv('Esporas', 'Soplido de esporas, multigolpe.', 4, 10, 14, 0.8, 80, 10, 10, { tags: ['multihit'] }),
    jab3: mv('Puf', 'Nube de esporas que empuja.', 6, 3, 20, 4, 45, 50, 70),
    ftilt: mv('Hongo Látigo', 'Un hongo brota del suelo hacia delante.', 8, 4, 20, 9, 40, 35, 85),
    utilt: mv('Sombrerazo', 'Golpe con el ala del sombrero.', 6, 5, 16, 7, 90, 35, 90),
    dtilt: mv('Raíz Traviesa', 'Una raíz hace tropezar.', 6, 3, 16, 5, 70, 40, 40, { tags: ['trip'] }),
    dash: mv('Escobazo Volador', 'Se lanza montada en la escoba.', 8, 10, 22, 8, 55, 50, 70),
    fsmash: mv('Caldero Hirviente', 'Vuelca el caldero hacia delante.', 15, 5, 32, 15, 40, 35, 96, { tags: ['charge'] }),
    usmash: mv('Círculo de Hadas', 'Brota un anillo de setas hacia arriba.', 12, 8, 30, 14, 90, 30, 98, { tags: ['charge'] }),
    dsmash: mv('Explosión de Esporas', 'Esporas a ambos lados, adormecen un instante.', 12, 6, 30, 12, 30, 40, 88, { tags: ['charge', 'status'] }),
    nair: mv('Remolino de Esporas', 'Gira soltando esporas.', 6, 12, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Escoba Adelante', 'Barrido aéreo con la escoba.', 8, 4, 20, 10, 45, 30, 88, { ll: 9 }),
    bair: mv('Coz de Musgo', 'Patada trasera con la túnica.', 8, 3, 20, 11, 361, 25, 96, { ll: 9 }),
    uair: mv('Sombrero Hélice', 'Gira el sombrero por encima.', 6, 8, 18, 8, 85, 30, 90, { ll: 7, tags: ['multihit'] }),
    dair: mv('Caldero Caído', 'Deja caer el caldero bajo ella.', 13, 6, 26, 11, 270, 20, 78, { ll: 14, tags: ['spike'] }),
    nspec: mv('Poción Misteriosa', 'Lanza la poción preparada (5 efectos aleatorios).', 14, 40, 22, 6, 60, 40, 50, { tags: ['projectile', 'status', 'random'] }),
    sspec: mv('Nube Venenosa', 'Sopla una nube que daña con el tiempo.', 16, 180, 22, 1, 0, 0, 0, { tags: ['trap', 'status'] }),
    uspec: mv('Seta Trampolín', 'Hace brotar una seta gigante bajo sus pies y rebota.', 8, 10, 24, 6, 85, 50, 50, { tags: ['recovery'] }),
    dspec: mv('Destilar', 'Agita el caldero para elegir la poción siguiente (tarda 40 frames).', 10, 30, 10, 0, 0, 0, 0, { tags: ['utility'] }),
    super: mv('Gran Aquelarre', 'Un bosque de setas gigantes crece en el escenario; todas estallan a la vez en esporas de colores.', 10, 60, 60, 36, 70, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Enredadera', pummel: 'Pellizco de Musgo', f: 'Escobazo', b: 'Al Caldero', u: 'Seta Saltarina', d: 'Compost' }),
  },
  model: {
    hip: 10,
    parts: [
      { name: 'pelvis', at: [0, 10, 0], build: (v) => {
        // long moss robe (bell)
        v.cone(0, 0, -9, 3, 8.5, 5.5, moss);
        for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2; v.sph(Math.round(Math.cos(t) * 8), -8, Math.round(Math.sin(t) * 8), 1.6, P.tones(MOSS_D, 2, 0.1)); }
        // belt with potions
        v.cyl('y', 0, 0, 0, 7, 1, 2, P.stripes('x', 3, BARK, shade(BARK, 0.8)));
        vial(v, 4, -2, 6, POT_G); vial(v, 0, -2, 7.5, POT_P); vial(v, -4, -2, 6, POT_B);
        // little mushroom sprouts on the robe
        for (const [x, z] of [[6, -4], [-6, -3], [3, -7]]) { v.set(x, -5, z, 0xf5e8d0); v.ell(x, -4, z, 1.4, 0.8, 1.4, 0xff6b4a); }
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.ell(0, 3, 0, 5.5, 4.5, 4.5, moss);
        // leaf collar
        for (let a = 0; a < 10; a++) { const t = (a / 10) * Math.PI * 2; v.tube(0, 6, 0, Math.round(Math.cos(t) * 7), 5, Math.round(Math.sin(t) * 6), 1.4, 0.6, a % 2 ? MOSS_L : MOSS); }
      } },
      { name: 'head', parent: 'torso', at: [0, 7, 0.5], build: (v) => {
        v.ell(0, 5, 0, 7.5, 6.5, 7, P.tones(SKIN, 3, 0.05));
        // pale teal hair strands framing the face
        v.sym(() => { v.tube(6, 8, 1, 7, 1, 3, 2, 1.4, HAIR); v.tube(5, 9, -3, 7, 0, -4, 2, 1.4, HAIR); });
        v.ell(0, 8, -3, 7.5, 5, 5, HAIR);
        mouth(v, 'smirk', 0, 2, 7);
        blush(v, 4, 3, 6);
        // big pointy nose (witchy)
        v.tube(0, 4, 6, 0, 3, 9, 1.4, 0.6, shade(SKIN, 0.92));
      } },
      ...eyes('head', 3, 5.5, 6.6, { w: 2, h: 2.5, iris: 0x7a2fd0, iris2: 0xd18cff }, 0.25),
      { name: 'hat', parent: 'head', at: [0, 10, 0], spring: { k: 60, d: 0.25, amt: 1.5, max: 0.3 }, build: (v) => {
        // gills underside
        v.cyl('y', 0, 0, 0, 13, 0, 1, P.stripes('x', 2, GILL, shade(GILL, 0.85)), 'add', 12);
        // cap dome
        v.ell(0, 3, 0, 14, 7, 13, P.spots(P.tones(CAP, 3, 0.08, 123), SPOT, 2.6, 0.7, 124));
        v.ell(0, 0, 0, 13, 3, 12, 0, 'sub');
        v.cyl('y', 0, 0, 0, 13, 0, 1, P.stripes('x', 2, GILL, shade(GILL, 0.85)), 'under', 12);
      } },
      { name: 'hatTip', parent: 'hat', at: [0, 9, -2], rot: [-0.4, 0, 0.3], spring: { k: 35, d: 0.18, amt: 2.5, max: 0.6 }, build: (v) => {
        v.tube(0, 0, 0, 0, 7, -2, 5, 2.5, P.spots(CAP, SPOT, 2, 0.72, 125));
        v.tube(0, 7, -2, 3, 11, -6, 2.5, 0.8, P.spots(CAP_D, SPOT, 2, 0.72, 126));
        v.sph(3, 11, -6, 1.4, glow(POT_G));
      } },
      { name: 'armL', parent: 'torso', at: [5, 5, 0], rot: [0, 0, 0.4], build: (v) => { v.tube(0, 0, 0, 0.5, -4, 0, 2, 2.4, moss); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -4, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 2.4, 2.8, moss);
        v.ell(0, -5, 1, 1.6, 1.6, 1.6, SKIN);
      } },
      { name: 'armR', parent: 'torso', at: [-5, 5, 0], rot: [-0.4, 0, -0.4], build: (v) => { v.tube(0, 0, 0, -0.5, -4, 0, 2, 2.4, moss); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -4, 0], rot: [-0.5, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 2.4, 2.8, moss);
        v.ell(0, -5, 1, 1.6, 1.6, 1.6, SKIN);
      } },
      { name: 'cauldron', parent: 'foreR', at: [0, -6, 2], spring: { k: 30, d: 0.12, amt: 2, max: 0.5 }, build: (v) => {
        v.torus('x', 0, -1, 0, 2.5, 0.4, metal(0x3a3a44));
        v.ell(0, -6, 0, 4, 3.5, 4, metal(0x2b2b33));
        v.ell(0, -4, 0, 3, 1.5, 3, 0, 'sub');
        v.cyl('y', 0, 0, 0, 3, -4, -4, P.speckle(hot(POT_G), glow(0xd0ffd8), 0.3, 127));
      } },
    ],
    sockets: { cauldron: { part: 'cauldron', at: [0, -3, 0] }, hat: { part: 'hatTip', at: [3, 11, -6] } },
  },
  idle: { style: 'float', breathRate: 0.45, breath: 0.03, bob: 1.0, sway: 0.05, armSpread: 0.2, gestureEvery: 6, gesture: 'stir', blinkEvery: 4 },
  fx: [
    { socket: 'cauldron', kind: 'bubbles', color: 0x7bff9a, rate: 4, size: 0.1, speed: 0.4, spread: 0.3, life: 1.2, gravity: -0.3 },
    { socket: 'hat', kind: 'spores', color: 0xc78bff, color2: 0x9dff7a, rate: 5, size: 0.06, speed: 0.15, spread: 1, life: 2.4, gravity: 0.05 },
  ],
  skins: [
    { id: 'morilla_base', name: 'Amanita Púrpura', rarity: 'comun', desc: 'El sombrero de siempre, con motas de nata.' },
    { id: 'morilla_roja', name: 'Matamoscas', rarity: 'comun', desc: 'Sombrero rojo con motas blancas.', recolor: [{ hue: [260, 300], setHue: 0, sat: 1.1 }] },
    { id: 'morilla_boticaria', name: 'Boticaria', rarity: 'raro', desc: 'Gafas de alquimista, delantal y estantería de frascos a la espalda.' },
    { id: 'morilla_bio', name: 'Bioluminiscente', rarity: 'epico', element: 'luz fúngica', desc: 'Setas que brillan en la oscuridad y esporas de neón.', recolor: [{ hue: [260, 300], setHue: 185, light: 1.2 }] },
    { id: 'morilla_oro', name: 'Trufa Dorada', rarity: 'legendario', aura: 0xffd24a, desc: 'Sombrero de trufa de oro y pociones de ámbar.' },
    { id: 'morilla_micelio', name: 'Reina del Micelio', rarity: 'mitico', aura: 0x9dff7a, element: 'micelio', desc: 'Una red de micelio luminoso la sostiene como una marioneta gigante; entra brotando del suelo.' },
  ],
  voice: { pitch: 1.15, timbre: 'burbuja', sfx: 'Burbujeo de caldero, «plop» de setas y cristal tintineante.' },
  quotes: { intro: 'Brota del suelo como una seta, se sacude la tierra y se ajusta el sombrero.', victory: ['Jijiji… ¿quién quiere probar otra?', 'La etiqueta decía «tónico».', 'El bosque siempre gana.'], defeat: 'Aplaude y una seta le brota en la cabeza.' },
  animNotes: 'Flota muy poco (la túnica roza el suelo). El sombrero tiene un retraso enorme y la punta se dobla. Todo con aire de cuento: arcos amplios, poses teatrales de bruja.',
};
