import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, blush, INK } from './kit.ts';

const FLUFF = 0xfff0d4, FLUFF_D = 0xf0d4a8, LAV = 0xbfa2ff, LAV_D = 0x8f6ee0, GOLD = 0xffc94a, LEAD = 0x2a1f3d;
const PANES = [0xffb347, 0xff6f91, 0x5ee6d0, 0x9d7bff, 0xffe066, 0x6fb4ff];

const fluff = P.speckle(P.tones(FLUFF, 2, 0.08, 61), FLUFF_D, 0.12, 62);
const lav = P.speckle(P.tones(LAV, 2, 0.1, 63), shade(LAV, 1.15), 0.12, 64);

/** Stained-glass wing: rounded shape with lead lines (Voronoi-ish cells by grid noise). */
function wing(sx: number, w: number, h: number, droop: number) {
  return (v: Vox) => {
    for (let y = -h; y <= h; y++) for (let x = 0; x <= w; x++) {
      const nx = x / w, ny = (y - droop * nx * h) / h;
      if (nx * nx + ny * ny * 1.15 > 1) continue;
      const edge = nx * nx + ny * ny * 1.15 > 0.8;
      const cell = Math.floor(x / 4) * 7 + Math.floor((y + 50) / 4) * 3;
      const lead = x % 4 === 0 || (y + 50) % 4 === 0;
      const c = edge || lead ? LEAD : glassGlow(PANES[cell % PANES.length]);
      v.set(sx * x, y, 0, c);
      if (edge) v.set(sx * x, y, -1, LEAD);
    }
    // eye-spot
    const ex = Math.round(w * 0.55), ey = Math.round(droop * 0.55 * h);
    v.ell(sx * ex, ey, 0, 2.5, 2.5, 0.6, hot(0xfff3b0));
    v.ell(sx * ex, ey, 0, 1.2, 1.2, 0.6, glow(LEAD));
  };
}

export const lumina: CharacterDef = {
  id: 'lumina', num: 3, name: 'LUMINA', epithet: 'Farolera del Crepúsculo',
  archetype: 'Zoner', weightClass: 'ligero',
  bio: 'Polilla guardiana que enciende las estrellas cada noche con su farol. Sus alas son vidrieras de una catedral que nunca existió.',
  personality: 'Soñadora, educada y algo despistada. Se distrae con cualquier luz… incluida la suya.',
  silhouette: 'Bola de pelusa con cuello de borla, cuatro alas de vidriera enormes y antenas plumosas; farol colgando de un báculo curvo.',
  palette: [FLUFF, LAV, GOLD, PANES[0], PANES[2], PANES[3]],
  rim: 0xffc46a, element: 'luz', trail: 0xffe3a0,
  stats: { weight: 78, walk: 0.9, run: 1.45, dashInitial: 1.5, air: 1.05, airAccel: 0.06, gravity: 0.085, fall: 1.3, fastFall: 2.2, jumps: 3, jumpH: 3.3, hopH: 1.4, jumpsquat: 4, traction: 0.1, glide: true },
  ratings: { power: 5, speed: 5, defense: 3, range: 9, recovery: 9, difficulty: 6 },
  passive: { name: 'Planeo Lunar', desc: 'Mantener salto en el aire activa un planeo largo de hasta 3 s. Durante el planeo puede usar aéreos sin perderlo.' },
  moves: {
    jab1: mv('Polvo de Ala', 'Aleteo corto que suelta escamas brillantes.', 4, 2, 14, 2.5, 75, 20, 25),
    jab2: mv('Farolazo', 'Golpe con el farol.', 4, 3, 16, 3, 70, 20, 30),
    jab3: mv('Destello', 'El farol suelta un flash que empuja.', 6, 3, 22, 5, 40, 55, 70),
    ftilt: mv('Báculo Curvo', 'Barrido largo con el báculo.', 8, 4, 20, 9, 35, 35, 85),
    utilt: mv('Halo', 'Gira el farol por encima creando un halo.', 7, 8, 18, 8, 90, 35, 90),
    dtilt: mv('Polilla Baja', 'Barre el suelo con las alas.', 6, 3, 16, 6, 70, 40, 60),
    dash: mv('Vuelo Rasante', 'Se lanza en planeo corto.', 9, 10, 22, 8, 55, 50, 70),
    fsmash: mv('Vidriera Rota', 'Abre las alas de golpe: un abanico de cristales de luz.', 16, 4, 34, 15, 40, 35, 95, { tags: ['charge'] }),
    usmash: mv('Columna de Luz', 'Alza el farol y cae un rayo de luz.', 14, 8, 30, 14, 90, 30, 98, { tags: ['charge'] }),
    dsmash: mv('Polvo de Estrellas', 'Sacude las alas en el suelo hacia ambos lados.', 12, 6, 30, 12, 25, 40, 90, { tags: ['charge'] }),
    nair: mv('Remolino de Escamas', 'Gira con las alas abiertas.', 6, 12, 18, 8, 361, 25, 85, { ll: 8 }),
    fair: mv('Farol Pendular', 'Balancea el farol hacia delante.', 9, 5, 22, 10, 45, 30, 90, { ll: 10 }),
    bair: mv('Ala Trasera', 'Golpe seco con las alas traseras.', 8, 3, 20, 11, 361, 25, 98, { ll: 9 }),
    uair: mv('Antenazo', 'Látigo con las antenas plumosas.', 6, 4, 18, 8, 85, 30, 92, { ll: 7 }),
    dair: mv('Estrella Fugaz', 'Suelta la estrella del farol hacia abajo.', 12, 6, 24, 10, 270, 25, 75, { ll: 12, tags: ['spike'] }),
    nspec: mv('Estrella Cargada', 'Carga una estrella en el farol y la dispara; más carga, más grande.', 10, 90, 24, 5, 40, 40, 60, { tags: ['projectile', 'charge'] }),
    sspec: mv('Polilla Guía', 'Lanza una polilla de luz teledirigible.', 18, 120, 26, 6, 60, 35, 50, { tags: ['projectile'] }),
    uspec: mv('Ascenso Lunar', 'Batida enorme hacia arriba y entra en planeo.', 6, 16, 22, 4, 90, 40, 30, { tags: ['recovery'] }),
    dspec: mv('Farol Trampa', 'Deja el farol en el suelo: ciega a quien se acerque.', 16, 300, 22, 6, 80, 40, 40, { tags: ['trap'] }),
    super: mv('Noche de Vidrieras', 'Todo se oscurece; una catedral de luz aparece y sus vidrieras disparan haces de colores.', 10, 70, 60, 35, 60, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Abrazo Peludo', pummel: 'Escamas', f: 'Brisa', b: 'Vuelo Nocturno', u: 'Polilla a la Luz', d: 'Polvo Dormilón' }),
  },
  model: {
    hip: 12,
    parts: [
      { name: 'pelvis', at: [0, 12, 0], build: (v) => {
        v.ell(0, 0, 0, 6, 5, 5.5, P.stripes('y', 3, lav, LAV_D));
        v.ell(0, -3, -3, 5, 5, 5, P.stripes('y', 2, lav, LAV_D));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.ell(0, 4, 0, 7, 6, 6, fluff);
        // big fluffy ruff collar
        for (let a = 0; a < 18; a++) {
          const t = (a / 18) * Math.PI * 2;
          v.sph(Math.round(Math.cos(t) * 7), 9, Math.round(Math.sin(t) * 6.5), 3, fluff);
        }
      } },
      { name: 'head', parent: 'torso', at: [0, 11, 0.5], build: (v) => {
        v.ell(0, 7, 0, 10, 8.5, 9, fluff);
        v.sym(() => { v.ell(7, 4, 3, 4, 4, 4, fluff); });
        // little fuzzy forelock
        v.sph(0, 14, 4, 3, fluff); v.sph(2, 15, 2, 2.5, FLUFF_D);
        v.set(0, 4, 9, INK); v.set(-1, 4, 9, INK); v.set(1, 4, 9, INK);
        blush(v, 6, 4, 8, 0xffa0b8);
      } },
      ...eyes('head', 4.2, 7.5, 8.2, { w: 3.5, h: 4, iris: 0x3a2580, iris2: 0x8d6bff, pupil: 0x150b2e, sclera: null, glowIris: true }, 0.28),
      { name: 'antL', parent: 'head', at: [3, 14, 3], rot: [-0.3, 0, -0.35], spring: { k: 50, d: 0.2, amt: 2.5, max: 0.6 }, build: (v) => {
        v.tube(0, 0, 0, 0, 10, 2, 0.8, 0.6, GOLD);
        for (let i = 2; i <= 10; i += 2) v.sym(() => v.tube(0, i, i * 0.2, 2.5, i + 1.5, i * 0.2, 0.5, 0.3, shade(GOLD, 1.1)));
        v.sph(0, 11, 2, 1.4, hot(0xfff0b0));
      } },
      { name: 'antR', parent: 'head', at: [-3, 14, 3], rot: [-0.3, 0, 0.35], spring: { k: 50, d: 0.2, amt: 2.5, max: 0.6 }, build: (v) => {
        v.tube(0, 0, 0, 0, 10, 2, 0.8, 0.6, GOLD);
        for (let i = 2; i <= 10; i += 2) v.sym(() => v.tube(0, i, i * 0.2, 2.5, i + 1.5, i * 0.2, 0.5, 0.3, shade(GOLD, 1.1)));
        v.sph(0, 11, 2, 1.4, hot(0xfff0b0));
      } },
      { name: 'wingUL', parent: 'torso', at: [3, 8, -5], rot: [0.15, 0.3, 0.35], build: wing(1, 22, 14, 0.6) },
      { name: 'wingUR', parent: 'torso', at: [-3, 8, -5], rot: [0.15, -0.3, -0.35], build: wing(-1, 22, 14, 0.6) },
      { name: 'wingLL', parent: 'torso', at: [3, 3, -5], rot: [0.15, 0.35, -0.5], build: wing(1, 15, 9, -0.4) },
      { name: 'wingLR', parent: 'torso', at: [-3, 3, -5], rot: [0.15, -0.35, 0.5], build: wing(-1, 15, 9, -0.4) },
      { name: 'armL', parent: 'torso', at: [6, 6, 1], rot: [0, 0, 0.3], build: (v) => { v.tube(0, 0, 0, 0.5, -4, 0, 1.8, 1.6, fluff); } },
      { name: 'foreL', parent: 'armL', at: [0.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 0.5, 1.6, 2, fluff); } },
      { name: 'armR', parent: 'torso', at: [-6, 6, 1], rot: [-0.9, 0, -0.5], build: (v) => { v.tube(0, 0, 0, -0.5, -4, 0, 1.8, 1.6, fluff); } },
      { name: 'foreR', parent: 'armR', at: [-0.5, -4, 0], rot: [-0.4, 0, 0.3], build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0.5, 1.6, 2, fluff);
        // crook staff
        v.tube(0, -4, 1, 0, 18, 1, 0.9, 0.9, P.stripes('y', 4, 0x7a4b2a, 0x5b3720));
        for (let a = 0; a <= 12; a++) { const t = (a / 12) * Math.PI * 1.2; v.sph(0, 18 + Math.round(Math.sin(t) * 4), 1 + Math.round((1 - Math.cos(t)) * 4), 1, 0x7a4b2a); }
      } },
      { name: 'lantern', parent: 'foreR', at: [0, 16, 9], spring: { k: 30, d: 0.12, amt: 2, max: 0.6 }, build: (v) => {
        v.tube(0, 0, 0, 0, -3, 0, 0.4, 0.4, metal(GOLD));
        v.rbox(0, -7, 0, 3.5, 4, 3.5, 3, glassGlow(0xffe8a0));
        v.box(-1, -9, -1, 1, -5, 1, hot(0xfff6c8));
        v.sym(() => { v.box(3, -11, 3, 3, -3, 3, metal(GOLD)); v.box(3, -11, -3, 3, -3, -3, metal(GOLD)); });
        v.box(-4, -11, -4, 4, -11, 4, metal(GOLD)); v.box(-3, -3, -3, 3, -3, 3, metal(GOLD));
        v.cone(0, 0, -3, -1, 3, 0.5, metal(GOLD));
      } },
      { name: 'legL', parent: 'pelvis', at: [3, -4, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1.8, 1.5, lav); } },
      { name: 'shinL', parent: 'legL', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 1, 1.5, 1.8, fluff); } },
      { name: 'legR', parent: 'pelvis', at: [-3, -4, 1], build: (v) => { v.tube(0, 0, 0, 0, -3, 0, 1.8, 1.5, lav); } },
      { name: 'shinR', parent: 'legR', at: [0, -3, 0], build: (v) => { v.tube(0, 0, 0, 0, -3, 1, 1.5, 1.8, fluff); } },
    ],
    sockets: { lantern: { part: 'lantern', at: [0, -7, 0] }, wingL: { part: 'wingUL', at: [12, 4, 0] }, wingR: { part: 'wingUR', at: [-12, 4, 0] } },
  },
  idle: {
    style: 'hover', breathRate: 0.5, breath: 0.03, bob: 1.6, sway: 0.04, armSpread: 0.2, gestureEvery: 7, gesture: 'lookAround', blinkEvery: 4,
    loops: [
      { part: 'wingUL', axis: 'y', amp: 0.35, speed: 1.6 }, { part: 'wingUR', axis: 'y', amp: -0.35, speed: 1.6 },
      { part: 'wingLL', axis: 'y', amp: 0.3, speed: 1.6, phase: 0.4 }, { part: 'wingLR', axis: 'y', amp: -0.3, speed: 1.6, phase: 0.4 },
    ],
  },
  fx: [
    { socket: 'lantern', kind: 'motes', color: 0xffe28a, color2: 0xfff6d0, rate: 8, size: 0.06, speed: 0.25, spread: 1, life: 1.8, gravity: -0.05 },
    { socket: 'wingL', kind: 'glitter', color: 0xff9ec0, color2: 0x7ef0e0, rate: 3, size: 0.05, speed: 0.1, spread: 1, life: 1.2, gravity: 0.2 },
    { socket: 'wingR', kind: 'glitter', color: 0xb39dff, color2: 0xffe066, rate: 3, size: 0.05, speed: 0.1, spread: 1, life: 1.2, gravity: 0.2 },
  ],
  skins: [
    { id: 'lumina_base', name: 'Farolera', rarity: 'comun', desc: 'Vidrieras de atardecer.' },
    { id: 'lumina_luna', name: 'Luna Pálida', rarity: 'comun', desc: 'Pelusa plateada y vidrieras azules.', recolor: [{ hue: [20, 60], minSat: 0.3, setHue: 210 }, { hue: [250, 290], setHue: 200, sat: 0.5 }] },
    { id: 'lumina_biblio', name: 'Bibliotecaria', rarity: 'raro', desc: 'Gafas redondas, bufanda de lana y un libro de constelaciones.' },
    { id: 'lumina_eclipse', name: 'Eclipse', rarity: 'epico', element: 'sombra', desc: 'Vidrieras negras con bordes de luz solar: dispara eclipses.', recolor: [{ minSat: 0.4, setHue: 280, light: 0.5 }] },
    { id: 'lumina_oro', name: 'Reliquia Dorada', rarity: 'legendario', aura: 0xffe08a, desc: 'Alas de pan de oro y farol de diamante.' },
    { id: 'lumina_fenix', name: 'Fénix de Cristal', rarity: 'mitico', aura: 0xff7a3a, element: 'fuego', desc: 'Renace como un fénix de vidriera ardiente con cola de llamas de colores.' },
  ],
  voice: { pitch: 1.35, timbre: 'suave', sfx: 'Campanillas de cristal, aleteos de terciopelo y zumbido cálido de farol.' },
  quotes: { intro: 'Baja planeando en espiral siguiendo su propio farol.', victory: ['La luz siempre encuentra el camino.', '¡Oh! ¿Ya hemos acabado?', 'Que tus noches sean estrelladas.'], defeat: 'Aplaude suavemente, con las alas cayendo.' },
  animNotes: 'Flota siempre un poco; las alas tienen 2 velocidades (reposo lento, ataque en ráfaga). El farol es un péndulo con física. Anticipaciones suaves y follow-through largo de pelusa y antenas.',
};
