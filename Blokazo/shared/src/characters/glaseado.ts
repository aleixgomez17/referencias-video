import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, blush, mouth, INK } from './kit.ts';

const JELLY = 0xff3b5c, JELLY_L = 0xff7a90, FRUIT = 0xd81b3b, SEED = 0xffe07a, DONUT = 0xd9a05b, ICING = 0xff8fc8, SPRINK = [0x5fd3ff, 0xfff05a, 0x7dff8a, 0xffffff, 0xb07bff];
const CANE_R = 0xff2a4a, WHITE = 0xfffaf5, WAFER = 0xf2c57a, WAFER_D = 0xd19a52, CHOC = 0x5a3220;

export const glaseado: CharacterDef = {
  id: 'glaseado', num: 16, name: 'GLASEADO', epithet: 'Caballero de la Gelatina',
  archetype: 'Rebotes', weightClass: 'medio',
  bio: 'Un cubo de gelatina de fresa que juró defender la Pastelería Colosal. Su casco es un dónut glaseado y su lanza, un bastón de caramelo afilado. Tiembla de valentía.',
  personality: 'Valiente, cursi y caballeroso hasta el ridículo. Recita votos de caballería con la boca llena.',
  silhouette: 'Cubo translúcido rojo con trozos de fruta dentro, dónut rosa con virutas por casco, lanza de caramelo en espiral y escudo de galleta.',
  palette: [JELLY, ICING, DONUT, CANE_R, WAFER, SPRINK[0]],
  rim: 0xff8fc8, element: 'azúcar', trail: 0xffb0d0,
  stats: { weight: 100, walk: 0.95, run: 1.6, dashInitial: 1.65, air: 1.0, airAccel: 0.06, gravity: 0.115, fall: 1.75, fastFall: 2.7, jumps: 2, jumpH: 3.4, hopH: 1.5, jumpsquat: 4, traction: 0.08 },
  ratings: { power: 6, speed: 5, defense: 7, range: 7, recovery: 7, difficulty: 4 },
  passive: { name: 'Cuerpo Elástico', desc: 'Rebota en suelos y paredes cuando sale despedido (tech automático suave) y recibe un 12 % menos de knockback. Al rebotar puede actuar 6 frames antes.' },
  moves: {
    jab1: mv('Bamboleo', 'Golpe de cuerpo gelatinoso.', 4, 2, 12, 2.5, 75, 20, 25),
    jab2: mv('Contra-Bamboleo', 'Rebote hacia el otro lado.', 4, 2, 13, 2.5, 75, 20, 25),
    jab3: mv('Lanzada Dulce', 'Estocada de caramelo.', 6, 3, 20, 5, 40, 55, 72),
    ftilt: mv('Estocada de Caramelo', 'Estocada larga con punta fuerte.', 9, 3, 20, 10, 38, 35, 88),
    utilt: mv('Fuente de Virutas', 'El casco dispara virutas hacia arriba.', 6, 6, 16, 7, 90, 35, 90),
    dtilt: mv('Charco Rosa', 'Se aplasta y golpea con la base.', 6, 3, 16, 6, 70, 40, 55),
    dash: mv('Justa', 'Carga de caballero con la lanza.', 10, 8, 24, 10, 40, 60, 75),
    fsmash: mv('Lanzazo de Azúcar', 'Gran estocada con el cuerpo estirado como muelle.', 16, 4, 32, 17, 361, 40, 98, { tags: ['charge'] }),
    usmash: mv('Tarta Volcánica', 'Salta como un muelle con la lanza arriba.', 12, 6, 30, 15, 88, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Temblor de Gelatina', 'Se aplasta y la onda sale a ambos lados.', 11, 4, 30, 13, 30, 40, 90, { tags: ['charge'] }),
    nair: mv('Rebote Total', 'Se infla como un balón.', 5, 8, 18, 8, 361, 25, 85, { ll: 7 }),
    fair: mv('Lanza Aérea', 'Estocada en el aire.', 8, 4, 20, 10, 45, 30, 90, { ll: 9 }),
    bair: mv('Galleta Trasera', 'Escudo de galleta hacia atrás.', 8, 3, 20, 11, 361, 25, 96, { ll: 9 }),
    uair: mv('Donut Giratorio', 'El casco-dónut gira como una sierra.', 6, 8, 18, 8, 85, 30, 92, { ll: 7, tags: ['multihit'] }),
    dair: mv('Flan Caído', 'Cae plano como un flan; rebota si acierta.', 12, 8, 24, 11, 270, 20, 75, { ll: 12, tags: ['spike', 'bounce'] }),
    nspec: mv('Lluvia de Virutas', 'Dispara virutas de colores que rebotan.', 12, 40, 20, 2, 50, 20, 25, { tags: ['projectile', 'multihit'] }),
    sspec: mv('Carga del Pastel', 'Rebota en horizontal como una pelota de goma; dirigible.', 12, 30, 26, 11, 45, 55, 70, { tags: ['bounce'] }),
    uspec: mv('Muelle de Gelatina', 'Se comprime y sale disparado hacia arriba.', 8, 10, 26, 9, 85, 50, 60, { tags: ['recovery'] }),
    dspec: mv('Escudo de Galleta', 'Planta la galleta como muro: bloquea proyectiles y hace rebotar.', 12, 180, 20, 0, 0, 0, 0, { tags: ['wall'] }),
    super: mv('Banquete Real', 'Aparece una tarta gigante; Glaseado salta desde lo alto con la lanza y la tarta explota en nata y virutas.', 8, 30, 60, 37, 70, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Atrapar en Gelatina', pummel: 'Ñam', f: 'Rebote', b: 'Revés Dulce', u: 'Cereza del Pastel', d: 'Aplastado' }),
  },
  model: {
    hip: 8,
    parts: [
      { name: 'pelvis', at: [0, 8, 0], build: (v) => { v.rbox(0, 0, 0, 6, 1.5, 6, 3, glass(JELLY)); } },
      { name: 'torso', parent: 'pelvis', at: [0, 1, 0], build: (v) => {
        // the jelly cube (body and head are one)
        v.rbox(0, 10, 0, 11.5, 11, 11.5, 4.5, P.stripes('y', 6, glass(JELLY), glass(JELLY_L), 1));
        // fruit chunks floating inside (opaque, visible through the jelly)
        for (const [x, y, z, r] of [[-5, 5, -2, 2.5], [5, 4, 3, 2], [3, 15, -4, 2.4], [-4, 14, 3, 1.8], [0, 9, -6, 2.2]] as const) {
          v.ell(x, y, z, r, r * 1.2, r, P.speckle(gloss(FRUIT), gloss(SEED), 0.15, x + 50));
          v.set(x, y + Math.round(r * 1.2), z, 0x3fae4f);
        }
        // little bubbles
        for (const [x, y, z] of [[6, 12, -5], [-7, 8, -6], [2, 3, -7], [-2, 18, -6]]) v.set(x, y, z, glassGlow(0xffffff));
        // face sits on the front face, slightly inset
        mouth(v, 'grin', 0, 7, 11, INK, 0xb8203f);
        blush(v, 6, 9, 11, 0xffb0c4);
      } },
      ...eyes('torso', 4.2, 13, 11.6, { w: 2.5, h: 3, iris: 0x3a0f1f, iris2: 0x8f2a4a, sclera: 0xffffff }, 0),
      { name: 'head', parent: 'torso', at: [0, 21, 0], spring: { k: 50, d: 0.25, amt: 1.5, max: 0.3 }, build: (v) => {
        // donut helmet
        v.torus('y', 0, 2, 0, 7, 3.6, P.tones(DONUT, 2, 0.08));
        v.torus('y', 0, 3.4, 0, 7, 3.2, (x, y, z) => ((x * 7 + z * 13 + y * 3) % 17 === 0 ? gloss(SPRINK[Math.abs(x + z) % SPRINK.length]) : gloss(ICING)), 'paint');
        // drips
        for (const [x, z] of [[9, 3], [-6, 8], [4, -9], [-9, -3]]) v.tube(x, 2, z, x, -1, z, 1, 0.6, gloss(ICING));
        // visor plume: a cherry on a stalk
        v.tube(0, 3, 0, 1, 9, -1, 0.5, 0.4, 0x3fae4f);
        v.sph(1, 10, -1, 2.2, gloss(0xd0102a)); v.set(0, 11, 0, glow(0xffffff));
      } },
      { name: 'armL', parent: 'torso', at: [11, 9, 0], rot: [0, 0, 0.5], build: (v) => { v.tube(0, 0, 0, 1, -4, 0, 2, 1.8, glass(JELLY)); } },
      { name: 'foreL', parent: 'armL', at: [1, -4, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 1.8, 1.6, glass(JELLY));
        // wafer cookie shield
        const s = new Vox();
        s.rbox(0, 0, 0, 6, 6, 1, 4, P.checker(2, WAFER, WAFER_D));
        s.box(-5, -5, 1, 5, 5, 1, P.when((x, y) => Math.abs(x) + Math.abs(y) < 3, CHOC, P.checker(2, WAFER, WAFER_D)), 'paint');
        s.set(0, 0, 2, gloss(0xd0102a));
        v.stamp(s, 3, -4, 3);
      } },
      { name: 'armR', parent: 'torso', at: [-11, 9, 0], rot: [-0.8, 0, -0.5], build: (v) => { v.tube(0, 0, 0, -1, -4, 0, 2, 1.8, glass(JELLY)); } },
      { name: 'foreR', parent: 'armR', at: [-1, -4, 0], rot: [-0.6, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 1, 1.8, 1.6, glass(JELLY));
        // candy-cane lance: spiral stripes, hooked end at the hand, tapering point
        for (let i = 0; i <= 32; i++) {
          const r = 1.6 - i * 0.035;
          v.sph(0, -4, i - 4, r, (i % 4 < 2) ? gloss(CANE_R) : gloss(WHITE));
        }
        v.torus('z', 0, -4, -3, 2.6, 0.6, gloss(WHITE));
      } },
      { name: 'legL', parent: 'pelvis', at: [5, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2, 2, glass(JELLY)); v.rbox(0, -5, 1, 2.8, 1.8, 3.6, 2.5, P.stripes('y', 2, CHOC, WAFER)); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: () => {} },
      { name: 'legR', parent: 'pelvis', at: [-5, -2, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 2, 2, glass(JELLY)); v.rbox(0, -5, 1, 2.8, 1.8, 3.6, 2.5, P.stripes('y', 2, CHOC, WAFER)); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: () => {} },
    ],
    sockets: { helmet: { part: 'head', at: [0, 6, 0] }, lance: { part: 'foreR', at: [0, -4, 28] } },
  },
  idle: { style: 'bounce', breathRate: 0.8, breath: 0.06, bob: 1.0, sway: 0.05, armSpread: 0.3, gestureEvery: 4.5, gesture: 'pulse', blinkEvery: 3.5, loops: [{ part: 'torso', axis: 'z', amp: 0.04, speed: 1.6 }] },
  fx: [
    { socket: 'helmet', kind: 'crumbs', color: 0xff8fc8, color2: 0x5fd3ff, rate: 2, size: 0.05, speed: 0.4, spread: 1, life: 1.2, gravity: 1.2 },
    { socket: 'lance', kind: 'glitter', color: 0xffffff, color2: 0xff8fc8, rate: 3, size: 0.06, speed: 0.1, spread: 1, life: 0.8 },
  ],
  skins: [
    { id: 'glaseado_base', name: 'Fresa', rarity: 'comun', desc: 'Gelatina de fresa con trozos de fruta.' },
    { id: 'glaseado_lima', name: 'Lima-Limón', rarity: 'comun', desc: 'Gelatina verde con casco de dónut de limón.', recolor: [{ hue: [330, 360], setHue: 100 }, { hue: [0, 15], setHue: 100 }, { hue: [300, 330], setHue: 55 }] },
    { id: 'glaseado_paladin', name: 'Paladín del Merengue', rarity: 'raro', desc: 'Armadura de merengue, capa de crepe y yelmo de cucurucho.' },
    { id: 'glaseado_cola', name: 'Gominola de Cola', rarity: 'epico', element: 'efervescencia', desc: 'Gelatina de cola con burbujas que estallan en cada golpe.', recolor: [{ hue: [330, 360], setHue: 25, light: 0.55 }, { hue: [0, 15], setHue: 25, light: 0.55 }] },
    { id: 'glaseado_oro', name: 'Postre Real', rarity: 'legendario', aura: 0xffd24a, desc: 'Gelatina de miel dorada con pan de oro y lanza de azúcar cande.' },
    { id: 'glaseado_arcoiris', name: 'Gran Pastel Arcoíris', rarity: 'mitico', aura: 0xff8fc8, element: 'arcoíris', desc: 'Se transforma en una tarta de siete pisos con armadura de fondant; entra saliendo de una tarta de cumpleaños.' },
  ],
  voice: { pitch: 1.2, timbre: 'burbuja', sfx: 'Bloops gelatinosos, crujir de galleta y cascabeles de azúcar.' },
  quotes: { intro: 'Cae dentro de un molde de flan, se desmolda temblando y alza la lanza.', victory: ['¡Por el honor de la Pastelería!', 'Dulce victoria, ¡ja!', 'Un caballero nunca se derrite.'], defeat: 'Aplaude temblando de pies a casco.' },
  animNotes: 'Jiggle constante: todo movimiento rápido deja un temblor amortiguado de 10-15 frames (squash & stretch máximo del roster). Aterriza aplastándose al 60 % y recupera con overshoot.',
};
