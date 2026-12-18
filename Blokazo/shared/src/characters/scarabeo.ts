import { CharacterDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, shade, mix, mv, grabKit } from './kit.ts';

const GOLD = 0xe6b422, GOLD_L = 0xffd65a, GREEN = 0x2fbf71, TEAL = 0x1f8f8a, DARK = 0x173a2c, LAPIS = 0x2346a8, LAPIS_L = 0x4a72e0, SUN = 0xffa31a, LINEN = 0xf3e7c8;

/** Iridescent carapace: gold → green → teal bands, metallic. */
const iri = (seed: number) => (x: number, y: number, z: number) => {
  // smooth sheen: teal at the bottom of each plate → green → gold on top, with rare bright flecks
  const t = Math.max(0, Math.min(1, (y + 6 + ((seed * 7) % 3)) / 14));
  const c = t < 0.5 ? mix(TEAL, GREEN, t * 2) : mix(GREEN, GOLD, (t - 0.5) * 2);
  return (x * 7 + y * 13 + z * 5 + seed) % 29 === 0 ? metal(GOLD_L) : metal(c);
};

export const scarabeo: CharacterDef = {
  id: 'scarabeo', num: 15, name: 'SCARABEO', epithet: 'Guardián del Sol Naciente',
  archetype: 'Defensivo', weightClass: 'pesado',
  bio: 'Escarabajo sagrado que empuja el sol cada mañana por el cielo del desierto. Lleva tres mil años en el puesto sin un solo día libre y defiende el Templo del Sol con lanza y escudo.',
  personality: 'Estoico, ceremonioso y paciente. Nunca ataca primero; siempre golpea último.',
  silhouette: 'Caparazón dorado iridiscente con cuerno, cuatro brazos (lanza, escudo y dos libres) y un disco solar flotando tras la cabeza.',
  palette: [GOLD, GREEN, TEAL, LAPIS, SUN, LINEN],
  rim: 0xffb347, element: 'sol', trail: 0xffd27a,
  stats: { weight: 115, walk: 0.8, run: 1.4, dashInitial: 1.5, air: 0.88, airAccel: 0.045, gravity: 0.12, fall: 1.85, fastFall: 2.8, jumps: 2, jumpH: 3.0, hopH: 1.3, jumpsquat: 5, traction: 0.12 },
  ratings: { power: 7, speed: 3, defense: 10, range: 8, recovery: 4, difficulty: 5 },
  passive: { name: 'Égida Solar', desc: 'Su escudo es un 35 % más grande y se regenera el doble de rápido. La ventana de parry es de 8 frames (los demás: 5) y cada parry carga 10 % de súper.' },
  moves: {
    jab1: mv('Estocada', 'Pinchazo corto de lanza.', 5, 2, 14, 3, 75, 25, 28),
    jab2: mv('Golpe de Escudo', 'Empujón con el escudo.', 5, 2, 15, 3, 75, 25, 28),
    jab3: mv('Cuatro Brazos', 'Ráfaga de los cuatro brazos.', 7, 4, 22, 6, 40, 55, 78),
    ftilt: mv('Lanza Larga', 'Estocada con alcance enorme.', 10, 3, 22, 11, 38, 40, 88),
    utilt: mv('Cuerno Solar', 'Cornada hacia arriba.', 8, 5, 20, 10, 92, 40, 95),
    dtilt: mv('Barrido de Lanza', 'Barrido bajo.', 8, 4, 20, 8, 30, 45, 65),
    dash: mv('Carga del Escarabajo', 'Embestida con el escudo por delante.', 10, 8, 28, 11, 45, 65, 75),
    fsmash: mv('Juicio Solar', 'Estocada con la lanza al rojo blanco.', 18, 4, 38, 20, 40, 40, 100, { tags: ['charge'] }),
    usmash: mv('Amanecer', 'Alza el disco solar que estalla en rayos.', 15, 8, 34, 18, 90, 35, 98, { tags: ['charge'] }),
    dsmash: mv('Arena Sagrada', 'Clava la lanza: arena sale a ambos lados.', 15, 5, 36, 16, 30, 45, 92, { tags: ['charge'] }),
    nair: mv('Rueda Solar', 'Gira con los cuatro brazos extendidos.', 8, 10, 24, 9, 361, 30, 88, { ll: 11 }),
    fair: mv('Escudo Volador', 'Golpe frontal con el escudo.', 10, 4, 26, 13, 45, 30, 92, { ll: 13 }),
    bair: mv('Lanza Trasera', 'Estocada hacia atrás sin girarse.', 11, 3, 26, 14, 361, 25, 98, { ll: 13 }),
    uair: mv('Cénit Dorado', 'Lanza hacia arriba.', 9, 5, 22, 11, 85, 30, 95, { ll: 11 }),
    dair: mv('Escarabajo Pelotero', 'Cae empujando una bola de arena hacia abajo.', 16, 6, 32, 14, 270, 20, 82, { ll: 20, tags: ['spike'] }),
    nspec: mv('Rayo de Ra', 'El disco solar dispara un rayo recto.', 18, 20, 26, 10, 40, 40, 60, { tags: ['projectile'] }),
    sspec: mv('Lanza Arrojadiza', 'Lanza la lanza; vuelve a su mano como un bumerán.', 16, 50, 26, 11, 40, 45, 70, { tags: ['projectile'] }),
    uspec: mv('Vuelo del Escarabajo', 'Abre los élitros y vuela en vertical.', 10, 24, 30, 7, 80, 40, 50, { tags: ['recovery'] }),
    dspec: mv('Muro del Templo', 'Contraataque con el escudo; devuelve el golpe con un rayo.', 4, 24, 28, 10, 361, 60, 75, { tags: ['counter'] }),
    super: mv('Eclipse Total', 'El disco solar se eleva, la luna lo cubre, y en la oscuridad el escarabajo atraviesa al rival con una lanza de luz.', 8, 30, 70, 40, 45, 100, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('heavy', { grab: 'Cuatro Brazos', pummel: 'Pinza', f: 'Empujón Sagrado', b: 'Ofrenda', u: 'Amanecer', d: 'Sepultura' }),
  },
  model: {
    hip: 15,
    parts: [
      { name: 'pelvis', at: [0, 15, 0], build: (v) => {
        v.rbox(0, 0, 0, 8, 4, 7, 2.6, iri(1));
        // linen shendyt kilt
        v.cone(0, 0, -6, 1, 10, 8, P.stripes('x', 2, LINEN, shade(LINEN, 0.9)));
        v.box(-3, -6, 7, 3, 1, 9, P.stripes('y', 2, LAPIS, metal(GOLD)));
      } },
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.rbox(0, 8, 0, 10, 9, 8, 2.4, iri(2));
        // broad collar (usekh) of lapis & gold
        v.cyl('y', 0, 0, 1, 11, 13, 15, P.stripes('y', 1, metal(GOLD), gloss(LAPIS)), 'add', 9.5);
        v.cyl('y', 0, 0, 1, 7, 13, 16, 0, 'sub', 5);
        // carapace elytra on the back with a seam
        v.ell(0, 9, -6, 11, 11, 6, iri(3));
        v.box(0, 0, -13, 0, 20, -8, metal(DARK), 'paint');
        // belly plates
        for (const y of [2, 5, 8]) v.box(-5, y, 7, 5, y, 8, metal(shade(GOLD, 0.8)), 'paint');
      } },
      { name: 'head', parent: 'torso', at: [0, 16, 1.5], build: (v) => {
        v.rbox(0, 5, 0, 8, 6.5, 7.5, 2.4, iri(4));
        // rhinoceros horn
        v.tube(0, 6, 6, 0, 13, 11, 2.6, 0.8, metal(GOLD_L));
        v.tube(0, 13, 11, 0, 15, 8, 0.9, 0.5, metal(GOLD_L));
        v.set(0, 15, 8, hot(SUN));
        // mandibles
        v.sym(() => v.tube(3, 1, 7, 2, 0, 10, 1.2, 0.6, metal(DARK)));
        // antennae
        v.sym(() => { v.tube(4, 11, 3, 7, 15, 1, 0.6, 0.5, metal(DARK)); v.sph(7, 15, 1, 1.2, metal(GOLD)); });
      } },
      ...eyes('head', 4.3, 5.5, 7.6, { w: 2.5, h: 2, iris: 0x2bd9c8, iris2: 0xa0fff0, sclera: null, glowIris: true, angry: 0.6 }, 0.25),
      { name: 'sun', parent: 'head', at: [0, 12, -9], spring: { k: 40, d: 0.3, amt: 1, max: 0.2 }, build: (v) => {
        v.cyl('z', 0, 0, 0, 8, 0, 1, P.rings(0, 0, 0, 2, hot(SUN), hot(0xffd060)));
        v.torus('z', 0, 0, 0, 9, 0.8, metal(GOLD));
        for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; v.tube(Math.cos(t) * 10, Math.sin(t) * 10, 0, Math.cos(t) * 13, Math.sin(t) * 13, 0, 0.9, 0.3, glow(0xffc84a)); }
      } },
      // upper arms: spear (R) and shield (L)
      { name: 'armL', parent: 'torso', at: [10, 14, 0], rot: [-0.4, 0, 0.3], build: (v) => { v.tube(0, 0, 0, 1, -6, 0, 2.6, 2, iri(5)); v.ell(1, 0, 0, 3.5, 3, 3.5, metal(GOLD)); } },
      { name: 'foreL', parent: 'armL', at: [1, -6, 0], rot: [-0.8, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 0, 2, 1.8, iri(6));
        // round shield facing forward
        const s = new Vox();
        s.cyl('z', 0, 0, 0, 9, 0, 1, P.rings(0, 0, 0, 2, gloss(LAPIS), metal(GOLD)));
        s.torus('z', 0, 0, 1, 9, 0.8, metal(GOLD_L));
        s.ell(0, 0, 2, 3, 3.5, 1, metal(GOLD_L)); s.box(-5, 0, 2, 5, 0, 2, metal(GOLD_L));
        s.set(0, 1, 3, hot(SUN));
        v.stamp(s, 2, -5, 3);
      } },
      { name: 'armR', parent: 'torso', at: [-10, 14, 0], rot: [-0.3, 0, -0.3], build: (v) => { v.tube(0, 0, 0, -1, -6, 0, 2.6, 2, iri(7)); v.ell(-1, 0, 0, 3.5, 3, 3.5, metal(GOLD)); } },
      { name: 'foreR', parent: 'armR', at: [-1, -6, 0], rot: [-0.9, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 0, 2, 1.8, iri(8));
        // spear: lapis shaft, gold head
        v.cyl('z', 0, -5, 0, 0.8, -14, 22, P.stripes('z', 5, gloss(LAPIS), metal(GOLD)));
        v.tube(0, -5, 22, 0, -5, 29, 2.2, 0.3, metal(GOLD_L));
        v.box(0, -5, 23, 0, -5, 27, hot(0xfff0b0));
      } },
      // lower arms (second pair), crossed calmly
      { name: 'arm2L', parent: 'torso', at: [9, 7, 2], rot: [-0.9, 0, 0.6], build: (v) => { v.tube(0, 0, 0, 0, -6, 0, 1.8, 1.5, iri(9)); v.tube(0, -6, 0, -3, -9, 3, 1.5, 1.3, iri(10)); v.sph(-3, -9, 3, 1.8, metal(DARK)); } },
      { name: 'arm2R', parent: 'torso', at: [-9, 7, 2], rot: [-0.9, 0, -0.6], build: (v) => { v.tube(0, 0, 0, 0, -6, 0, 1.8, 1.5, iri(11)); v.tube(0, -6, 0, 3, -9, 3, 1.5, 1.3, iri(12)); v.sph(3, -9, 3, 1.8, metal(DARK)); } },
      { name: 'legL', parent: 'pelvis', at: [4.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 2.6, 2.2, iri(13)); } },
      { name: 'shinL', parent: 'legL', at: [0, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 0, 2.2, 2, metal(DARK)); v.cyl('y', 0, 0, 0, 2.8, -2, -1, metal(GOLD)); v.rbox(0, -6, 2, 3, 1.6, 4.4, 2.6, metal(DARK)); for (const x of [-2, 0, 2]) v.tube(x, -6, 5, x, -7, 7, 0.6, 0.4, metal(GOLD)); } },
      { name: 'legR', parent: 'pelvis', at: [-4.5, -4, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 2.6, 2.2, iri(14)); } },
      { name: 'shinR', parent: 'legR', at: [0, -5, 0], build: (v) => { v.tube(0, 0, 0, 0, -4, 0, 2.2, 2, metal(DARK)); v.cyl('y', 0, 0, 0, 2.8, -2, -1, metal(GOLD)); v.rbox(0, -6, 2, 3, 1.6, 4.4, 2.6, metal(DARK)); for (const x of [-2, 0, 2]) v.tube(x, -6, 5, x, -7, 7, 0.6, 0.4, metal(GOLD)); } },
    ],
    sockets: { sun: { part: 'sun', at: [0, 0, 1] }, spear: { part: 'foreR', at: [0, -5, 29] } },
  },
  idle: { style: 'stand', breathRate: 0.3, breath: 0.03, bob: 0.4, sway: 0.015, armSpread: 0.05, gestureEvery: 8, gesture: 'meditate', blinkEvery: 6, loops: [{ part: 'sun', axis: 'z', amp: 3.14159, speed: 0.04 }, { part: 'sun', axis: 'y', amp: 0.6, speed: 0.4, pos: true }] },
  fx: [
    { socket: 'sun', kind: 'motes', color: 0xffc84a, color2: 0xfff0b0, rate: 6, size: 0.07, speed: 0.2, spread: 1, life: 1.4, gravity: -0.1 },
    { socket: 'spear', kind: 'sparkles', color: 0xfff0b0, rate: 2, size: 0.07, speed: 0.1, spread: 1, life: 0.8 },
  ],
  skins: [
    { id: 'scarabeo_base', name: 'Guardián', rarity: 'comun', desc: 'Oro, lapislázuli y sol.' },
    { id: 'scarabeo_jade', name: 'Jade', rarity: 'comun', desc: 'Caparazón de jade y bronce.', recolor: [{ hue: [35, 60], setHue: 140, sat: 0.7 }] },
    { id: 'scarabeo_faraon', name: 'Faraón', rarity: 'raro', desc: 'Nemes a rayas, cetro y barba ceremonial.' },
    { id: 'scarabeo_luna', name: 'Guardián Lunar', rarity: 'epico', element: 'luna', desc: 'Plata y obsidiana con un disco lunar: golpes que congelan en la noche.', recolor: [{ minSat: 0.3, setHue: 230, sat: 0.35, light: 1.2 }] },
    { id: 'scarabeo_oro', name: 'Tesoro de la Tumba', rarity: 'legendario', aura: 0xffd24a, desc: 'Oro puro con jeroglíficos que brillan.' },
    { id: 'scarabeo_ra', name: 'Avatar de Ra', rarity: 'mitico', aura: 0xffa31a, element: 'sol divino', desc: 'Su cuerpo se convierte en un sol viviente con alas de fuego; entra empujando un sol gigante por el cielo.' },
  ],
  voice: { pitch: 0.75, timbre: 'metal', sfx: 'Gongs, arena que corre y zumbido solar.' },
  quotes: { intro: 'El sol sale detrás del escenario y su silueta aparece empujándolo.', victory: ['El sol sale para todos. Hoy, para mí.', 'Paciencia: tres mil años de práctica.', 'El templo sigue en pie.'], defeat: 'Aplaude con los cuatro brazos, solemne.' },
  animNotes: 'Movimientos rituales, simétricos y pesados. Los cuatro brazos nunca se mueven igual: los inferiores acompañan con retraso. El disco solar gira despacio siempre.',
};
