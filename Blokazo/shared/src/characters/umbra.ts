import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glassGlow, shade, mv, grabKit, INK } from './kit.ts';

const FUR = 0x3a2f66, FUR_L = 0x5b4b94, FUR_D = 0x221a40, AME = 0xb35cff, AME_L = 0xe0a8ff, MOON = 0xfff2b0, SMOKE = 0x4a3a78, CLOTH = 0x2c2448;

const fur = (seed: number) => P.speckle(P.tones(FUR, 2.5, 0.14, seed), FUR_L, 0.08, seed + 1);
/** Smoky wisps: fur that fades into lighter smoke at the edges (by local y). */
const smoky = (seed: number) => (x: number, y: number, z: number) => ((x * 5 + y * 3 + z * 7 + seed) % 7 === 0 ? glow(0x5a4a90) : fur(seed)(x, y, z));

function crystal(v: Vox, x: number, y: number, z: number, h: number, tilt: number) {
  v.tube(x, y, z, x + tilt, y + h, z - 1, 2.2, 0.5, gloss(AME));
  v.tube(x, y + 1, z + 0.5, x + tilt * 0.6, y + h * 0.75, z, 1, 0.4, glow(AME_L));
}

function tailSeg(name: string, parent: string, at: [number, number, number], rot: [number, number, number], r0: number, r1: number, seed: number): PartDef {
  return {
    name, parent, at, rot, spring: { k: 30, d: 0.18, amt: 2.5, max: 0.6 }, build: (v) => {
      v.tube(0, 0, 0, 0, 0, -7, r0, r1, smoky(seed));
      for (let i = 1; i < 7; i += 2) v.sph(((i + seed) % 3) - 1, r0 * 0.5, -i, r0 * 0.7, fur(seed + i));
    },
  };
}

export const umbra: CharacterDef = {
  id: 'umbra', num: 17, name: 'UMBRA', epithet: 'Aullido de la Luna Nueva',
  archetype: 'Sigilo', weightClass: 'medio',
  bio: 'Un lobo hecho de humo y sombra que solo existe entre el atardecer y el alba. Las amatistas de su lomo guardan la luz de la luna que robó.',
  personality: 'Silencioso, orgulloso y protector con los débiles. Solo habla para decir una frase al final.',
  silhouette: 'Lobo bípedo encorvado con melena de humo, cristales de amatista en hombros y lomo, cola de humo enorme y una luna creciente en la frente.',
  palette: [FUR, FUR_L, AME, AME_L, MOON, SMOKE],
  rim: 0xb35cff, element: 'sombra', trail: 0x8f5cff,
  stats: { weight: 92, walk: 1.0, run: 2.0, dashInitial: 2.1, air: 1.05, airAccel: 0.07, gravity: 0.125, fall: 1.9, fastFall: 2.95, jumps: 2, jumpH: 3.4, hopH: 1.45, jumpsquat: 3, traction: 0.11 },
  ratings: { power: 7, speed: 8, defense: 4, range: 5, recovery: 6, difficulty: 7 },
  passive: { name: 'Acecho', desc: 'Los ataques que golpean al rival por la espalda hacen +25 % de daño y knockback. Quieto 1 s se funde con las sombras: la cámara pierde su contorno y el nombre del HUD parpadea.' },
  moves: {
    jab1: mv('Dentellada', 'Mordisco rápido.', 3, 2, 11, 2.5, 75, 15, 22),
    jab2: mv('Zarpa', 'Zarpazo cruzado.', 3, 2, 12, 2.5, 75, 15, 22),
    jab3: mv('Garra Lunar', 'Zarpazo ascendente con estela violeta.', 5, 3, 18, 5, 45, 50, 72),
    ftilt: mv('Zarpazo Sombrío', 'Zarpazo largo que deja un corte de sombra.', 6, 3, 16, 9, 40, 35, 88),
    utilt: mv('Aullido Corto', 'Aullido que golpea por encima.', 5, 5, 15, 7, 90, 35, 90),
    dtilt: mv('Barrido de Cola', 'Cola de humo a ras de suelo.', 5, 4, 14, 6, 70, 40, 55),
    dash: mv('Salto del Cazador', 'Abalanza con las dos garras.', 7, 6, 20, 9, 50, 55, 72),
    fsmash: mv('Colmillo de Amatista', 'Mordisco con cristales que salen del suelo.', 14, 3, 30, 17, 361, 40, 98, { tags: ['charge'] }),
    usmash: mv('Luna Creciente', 'Voltereta hacia arriba trazando una media luna.', 11, 6, 28, 15, 88, 30, 98, { tags: ['charge'] }),
    dsmash: mv('Sombras Gemelas', 'Dos lobos de sombra muerden a ambos lados.', 10, 4, 28, 14, 30, 40, 92, { tags: ['charge'] }),
    nair: mv('Torbellino de Humo', 'Gira dentro de su propia cola.', 5, 10, 16, 8, 361, 25, 85, { ll: 7 }),
    fair: mv('Garra Descendente', 'Zarpazo vertical frontal.', 7, 3, 18, 10, 45, 30, 90, { ll: 8 }),
    bair: mv('Coz del Lobo', 'Patada trasera explosiva.', 7, 3, 18, 12, 361, 25, 100, { ll: 9 }),
    uair: mv('Mordisco al Cielo', 'Mordisco hacia arriba.', 5, 4, 16, 9, 85, 30, 94, { ll: 6 }),
    dair: mv('Caída Nocturna', 'Cae en picado con las garras.', 10, 5, 24, 11, 270, 20, 80, { ll: 12, tags: ['spike'] }),
    nspec: mv('Esquirla de Amatista', 'Lanza un cristal que se clava y estalla.', 13, 40, 22, 6, 45, 35, 55, { tags: ['projectile'] }),
    sspec: mv('Paso de Sombra', 'Se hunde en su sombra y emerge detrás del rival con un zarpazo.', 14, 4, 26, 10, 40, 50, 75, { tags: ['teleport', 'backstab'] }),
    uspec: mv('Ascenso de Humo', 'Se disuelve en humo y se recompone arriba con un mordisco.', 8, 18, 26, 8, 85, 45, 60, { tags: ['recovery'] }),
    dspec: mv('Eclipse', 'Oscurece el área: dentro, Umbra es invisible para el rival.', 16, 240, 22, 0, 0, 0, 0, { tags: ['zone'] }),
    super: mv('Noche Sin Luna', 'La pantalla se vuelve negra salvo dos ojos violeta; se oyen siete zarpazos y al volver la luz el rival sale despedido.', 6, 8, 60, 38, 45, 95, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Fauces', pummel: 'Mordisco', f: 'Embestida', b: 'Sombra Trasera', u: 'Aullido', d: 'Presa' }),
  },
  model: {
    hip: 14,
    parts: [
      { name: 'pelvis', at: [0, 14, 0], build: (v) => {
        v.ell(0, 0, 0, 6, 4, 5.5, fur(161));
        // tattered cloth wrap
        v.box(-7, -3, -6, 7, 1, 6, P.stripes('y', 2, CLOTH, shade(CLOTH, 1.3)), 'paint');
        v.sym(() => { v.tube(4, -2, 5, 5, -7, 6, 1.6, 0.6, CLOTH); });
      } },
      tailSeg('tail1', 'pelvis', [0, 0, -5], [-0.5, 0, 0], 4, 4.5, 162),
      tailSeg('tail2', 'tail1', [0, 0, -7], [-0.6, 0, 0], 4.5, 3.5, 163),
      tailSeg('tail3', 'tail2', [0, 0, -7], [-0.6, 0, 0], 3.5, 1.6, 164),
      { name: 'torso', parent: 'pelvis', at: [0, 2, 0], rot: [0.25, 0, 0], build: (v) => {
        v.rbox(0, 6, 0, 8, 7.5, 6, 2.2, fur(165));
        v.ell(0, 5, 4, 5, 5, 3, P.tones(FUR_L, 2, 0.1));
        // smoky mane
        for (const [x, y, z, r] of [[0, 13, -2, 6], [5, 11, -1, 4.5], [-5, 11, -1, 4.5], [0, 10, 4, 4.5], [4, 13, 3, 3.5], [-4, 13, 3, 3.5]]) v.sph(x, y, z, r, smoky(166 + x));
        // amethyst crystals: shoulders + spine
        v.sym(() => { crystal(v, 7, 11, -1, 6, 2); crystal(v, 6, 13, -3, 4, 1); });
        crystal(v, 0, 13, -5, 7, 0); crystal(v, 0, 9, -6, 5, 0); crystal(v, 0, 5, -6, 4, 0);
      } },
      { name: 'head', parent: 'torso', at: [0, 14, 2], rot: [-0.25, 0, 0], build: (v) => {
        v.rbox(0, 5, 0, 8, 6.5, 7, 2.3, fur(167));
        // muzzle
        v.rbox(0, 2, 8, 4, 3, 5, 2.4, fur(168));
        v.ell(0, 3.5, 13, 1.8, 1.2, 1, gloss(0x0a0814));
        for (const x of [-2, 2]) v.box(x, 0, 11, x, 0, 12, 0xffffff);
        for (let z = 6; z <= 12; z++) v.set(0, 0, z, INK);
        // cheek ruff
        v.sym(() => { v.tube(7, 3, 1, 10, 0, -1, 2.5, 0.8, smoky(169)); v.tube(7, 6, 0, 10, 4, -2, 2, 0.6, fur(170)); });
        // crescent moon on the forehead
        for (let a = 0; a <= 10; a++) { const t = Math.PI * (0.3 + 1.1 * a / 10); v.set(Math.round(Math.cos(t) * 3), 9 + Math.round(Math.sin(t) * 2.5), 7, hot(MOON)); }
      } },
      ...eyes('head', 3.5, 6, 6.8, { w: 2.5, h: 1.8, iris: AME, iris2: AME_L, sclera: null, glowIris: true, angry: 1 }, 0.25),
      { name: 'earL', parent: 'head', at: [4.5, 10, -1], rot: [0, 0, -0.2], spring: { k: 70, d: 0.25, amt: 1.5, max: 0.4 }, build: (v) => { for (let y = 0; y <= 7; y++) { const w = Math.round(3 * (1 - y / 8)); v.box(-w, y, -1, w, y, 1, fur(171)); } v.box(-1, 1, 2, 1, 4, 2, glow(AME)); } },
      { name: 'earR', parent: 'head', at: [-4.5, 10, -1], rot: [0, 0, 0.2], spring: { k: 70, d: 0.25, amt: 1.5, max: 0.4 }, build: (v) => { for (let y = 0; y <= 7; y++) { const w = Math.round(3 * (1 - y / 8)); v.box(-w, y, -1, w, y, 1, fur(172)); } v.box(-1, 1, 2, 1, 4, 2, glow(AME)); } },
      { name: 'armL', parent: 'torso', at: [7.5, 11, 0], rot: [0.3, 0, 0.3], build: (v) => { v.tube(0, 0, 0, 1, -6, 0, 2.6, 2.2, fur(173)); } },
      { name: 'foreL', parent: 'armL', at: [1, -6, 0], rot: [-0.5, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 1, 2.2, 2.4, fur(174));
        v.cyl('y', 0, 0, 1, 2.8, -3, -2, CLOTH);
        for (const x of [-1.5, 0, 1.5]) v.tube(x, -6, 2, x * 1.3, -9, 4, 0.7, 0.3, gloss(AME_L));
      } },
      { name: 'armR', parent: 'torso', at: [-7.5, 11, 0], rot: [0.3, 0, -0.3], build: (v) => { v.tube(0, 0, 0, -1, -6, 0, 2.6, 2.2, fur(175)); } },
      { name: 'foreR', parent: 'armR', at: [-1, -6, 0], rot: [-0.5, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -5, 1, 2.2, 2.4, fur(176));
        v.cyl('y', 0, 0, 1, 2.8, -3, -2, CLOTH);
        for (const x of [-1.5, 0, 1.5]) v.tube(x, -6, 2, x * 1.3, -9, 4, 0.7, 0.3, gloss(AME_L));
      } },
      // digitigrade legs
      { name: 'legL', parent: 'pelvis', at: [3.5, -2, 0], rot: [-0.5, 0, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 2.8, 2.2, fur(177)); } },
      { name: 'shinL', parent: 'legL', at: [0, -5, 0], rot: [1.0, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -4, 0, 2, 1.6, fur(178));
        v.tube(0, -4, 0, 0, -6, 3, 1.6, 1.8, fur(179));
        for (const x of [-1, 1]) v.tube(x, -6, 3, x, -7, 5, 0.6, 0.3, gloss(AME_L));
      } },
      { name: 'legR', parent: 'pelvis', at: [-3.5, -2, 0], rot: [-0.5, 0, 0], build: (v) => { v.tube(0, 0, 0, 0, -5, 0, 2.8, 2.2, fur(180)); } },
      { name: 'shinR', parent: 'legR', at: [0, -5, 0], rot: [1.0, 0, 0], build: (v) => {
        v.tube(0, 0, 0, 0, -4, 0, 2, 1.6, fur(181));
        v.tube(0, -4, 0, 0, -6, 3, 1.6, 1.8, fur(182));
        for (const x of [-1, 1]) v.tube(x, -6, 3, x, -7, 5, 0.6, 0.3, gloss(AME_L));
      } },
    ],
    sockets: { tail: { part: 'tail3', at: [0, 0, -7] }, mane: { part: 'torso', at: [0, 14, -2] }, moon: { part: 'head', at: [0, 10, 7] } },
  },
  idle: {
    style: 'stand', breathRate: 0.5, breath: 0.04, bob: 0.6, sway: 0.03, armSpread: 0.15, gestureEvery: 6, gesture: 'lookAround', blinkEvery: 5,
    loops: [{ part: 'tail1', axis: 'y', amp: 0.3, speed: 0.4 }, { part: 'tail2', axis: 'y', amp: 0.3, speed: 0.4, phase: 0.8 }, { part: 'tail3', axis: 'y', amp: 0.3, speed: 0.4, phase: 1.6 }],
  },
  fx: [
    { socket: 'tail', kind: 'smoke', color: 0x3a2d64, rate: 8, size: 0.35, speed: 0.3, spread: 0.6, life: 1.6, gravity: -0.15 },
    { socket: 'mane', kind: 'smoke', color: 0x2a2050, rate: 5, size: 0.3, speed: 0.25, spread: 0.8, life: 1.4, gravity: -0.2 },
    { socket: 'moon', kind: 'motes', color: 0xfff2b0, color2: 0xe0a8ff, rate: 2, size: 0.05, speed: 0.1, spread: 1, life: 1.2 },
  ],
  skins: [
    { id: 'umbra_base', name: 'Luna Nueva', rarity: 'comun', desc: 'Humo índigo y amatista.' },
    { id: 'umbra_ceniza', name: 'Ceniza', rarity: 'comun', desc: 'Humo gris y cristales de rubí.', recolor: [{ hue: [240, 290], minSat: 0.25, setHue: 350 }, { hue: [240, 290], sat: 0.2 }] },
    { id: 'umbra_ronin', name: 'Ronin de la Niebla', rarity: 'raro', desc: 'Sombrero de paja, bufanda larga y tobilleras de cuerda.' },
    { id: 'umbra_aurora', name: 'Lobo Boreal', rarity: 'epico', element: 'aurora', desc: 'Pelaje de noche polar con cristales de aurora verdes.', recolor: [{ hue: [260, 310], setHue: 150 }] },
    { id: 'umbra_oro', name: 'Eclipse Dorado', rarity: 'legendario', aura: 0xffd24a, desc: 'Humo negro con anillo de eclipse dorado y cristales de citrino.' },
    { id: 'umbra_fenrir', name: 'Devorador de Lunas', rarity: 'mitico', aura: 0x8f5cff, element: 'vacío', desc: 'Un lobo cósmico gigante con una luna atrapada entre las fauces; entra saltando desde dentro de la luna.' },
  ],
  voice: { pitch: 0.7, timbre: 'ruido', sfx: 'Aullidos lejanos, cristal que vibra y humo que sisea.' },
  quotes: { intro: 'Una sombra cruza el suelo, se levanta en humo y forma al lobo, que aúlla.', victory: ['…', 'La noche es mía.', 'Duerme.'], defeat: 'Agacha las orejas y da dos palmadas silenciosas.' },
  animNotes: 'Movimientos de cazador: pausas largas de acecho y explosiones de 1-2 frames. Postura baja y encorvada. Humo constante en cola y melena; los dashes dejan siluetas de humo.',
};
