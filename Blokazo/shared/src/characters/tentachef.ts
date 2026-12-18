import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, metal, gloss, shade, mv, grabKit, INK } from './kit.ts';

const PURP = 0x8a4fd1, PURP_L = 0xb98cf0, PURP_D = 0x5e2f99, SUCK = 0xffb4d6, HAT = 0xfffaf0, CREAM = 0xf3e6c8, RED = 0xe23a4e, STEEL = 0xc8d0dc, WOOD = 0x9a6234, MUST = 0x2b1a3a;

const skin = P.spots(P.tones(PURP, 3, 0.1, 91), PURP_L, 2.2, 0.74, 92);

type Tool = 'spatula' | 'ladle' | 'whisk' | 'pan' | 'pin' | 'fork' | 'none';
function tool(v: Vox, t: Tool) {
  switch (t) {
    case 'spatula': v.tube(0, 0, 0, 0, -7, 0, 0.7, 0.7, WOOD); v.box(-2, -12, 0, 2, -8, 0, metal(STEEL)); for (const x of [-1, 1]) v.box(x, -11, 0, x, -9, 0, metal(0x707884)); break;
    case 'ladle': v.tube(0, 0, 0, 0, -8, 0, 0.6, 0.6, metal(STEEL)); v.ell(0, -10, 1, 2.5, 2, 2.5, metal(STEEL)); v.ell(0, -9, 1, 2, 1.5, 2, 0, 'sub'); v.ell(0, -10, 1, 1.5, 1, 1.5, glow(0xffb347), 'under'); break;
    case 'whisk': v.tube(0, 0, 0, 0, -5, 0, 0.8, 0.8, RED); for (let a = 0; a < 4; a++) { const t = a * Math.PI / 4; v.torus('x', 0, -9, 0, 3, 0.4, metal(STEEL)); v.torus('z', 0, -9, 0, 3, 0.4, metal(STEEL)); } break;
    case 'pan': v.tube(0, 0, 0, 0, -6, 0, 0.8, 0.8, 0x2a2a30); v.cyl('y', 0, -9, 0, 4.5, -9, -8, metal(0x3a3a44)); v.cyl('y', 0, 0, 0, 3.6, -8, -8, metal(0x2a2a30)); v.ell(0, -7.5, 0, 2, 0.6, 2, 0xfff6d8); v.ell(0, -7.2, 0, 0.9, 0.5, 0.9, gloss(0xffb020)); break;
    case 'pin': v.cyl('x', 0, -2, 0, 1.6, -6, 6, P.stripes('x', 4, 0xe0b37a, 0xcfa06a)); v.cyl('x', 0, -2, 0, 0.7, -8, 8, RED); break;
    case 'fork': v.tube(0, 0, 0, 0, -7, 0, 0.6, 0.6, metal(STEEL)); v.box(-2, -8, 0, 2, -8, 0, metal(STEEL)); for (const x of [-2, 0, 2]) v.box(x, -11, 0, x, -9, 0, metal(STEEL)); break;
  }
}

/** Two-segment tentacle with suckers; second segment holds a utensil. */
function tentacle(name: string, at: [number, number, number], rot: [number, number, number], t: Tool, legs = false): PartDef[] {
  const len = legs ? 6 : 8;
  return [
    { name, parent: 'pelvis', at, rot, spring: { k: 45, d: 0.22, amt: 1.5, max: 0.5 }, build: (v) => {
      v.tube(0, 0, 0, 0, -len, 0, 2.6, 2.2, skin);
      for (let y = -2; y > -len; y -= 2) v.set(0, y, 2, gloss(SUCK));
    } },
    { name: name + 'b', parent: name, at: [0, -len, 0], rot: legs ? [0.6, 0, 0] : [-0.5, 0, 0], spring: { k: 35, d: 0.18, amt: 2, max: 0.7 }, build: (v) => {
      v.tube(0, 0, 0, 0, -6, 1, 2.2, 1.2, skin);
      for (let y = -1; y > -6; y -= 2) v.set(0, y, 2, gloss(SUCK));
      if (!legs) { v.tube(0, -6, 1, 0, -6, 3, 1.4, 1, skin); }
      if (t !== 'none') { const tv = new Vox(); tool(tv, t); v.stamp(tv, 0, -6, 2); }
    } },
  ];
}

export const tentachef: CharacterDef = {
  id: 'tentachef', num: 5, name: 'TENTACHEF', epithet: 'Maestro de los Seis Fogones',
  archetype: 'Trampas', weightClass: 'medio',
  bio: 'Pulpo cocinero con tres estrellas de mar Michelin. Cocina con seis tentáculos a la vez y pelea igual: el escenario es su cocina y tú eres el ingrediente.',
  personality: 'Exigente, dramático y apasionado. Grita «¡Servido!» cada vez que remata.',
  silhouette: 'Cabeza-manto bulbosa coronada por un gorro de chef enorme, bigote rizado y seis tentáculos que sostienen utensilios en abanico.',
  palette: [PURP, PURP_L, SUCK, HAT, RED, STEEL],
  rim: 0xc77dff, element: 'aceite', trail: 0xffd27a,
  stats: { weight: 96, walk: 0.85, run: 1.5, dashInitial: 1.6, air: 0.92, airAccel: 0.05, gravity: 0.105, fall: 1.65, fastFall: 2.6, jumps: 2, jumpH: 3.2, hopH: 1.4, jumpsquat: 4, traction: 0.09 },
  ratings: { power: 6, speed: 4, defense: 6, range: 8, recovery: 6, difficulty: 8 },
  passive: { name: 'Aceite Hirviendo', desc: 'Algunos ataques dejan charcos de aceite (máx. 3, 8 s). Los rivales resbalan en ellos (sin tracción) y sus ataques de fuego los incendian.' },
  moves: {
    jab1: mv('Cucharón', 'Golpe con el cucharón.', 4, 2, 12, 2.5, 70, 20, 25),
    jab2: mv('Batidora', 'Batidor en remolino, multigolpe.', 4, 10, 14, 0.8, 80, 10, 10, { tags: ['multihit'] }),
    jab3: mv('¡Servido!', 'Sartenazo final que lanza.', 6, 3, 20, 5, 45, 55, 75),
    ftilt: mv('Rodillo', 'Barrido largo con el rodillo.', 8, 4, 20, 9, 40, 35, 85),
    utilt: mv('Salto de Sartén', 'Voltea la sartén por encima.', 7, 5, 18, 8, 90, 40, 85),
    dtilt: mv('Derrame', 'Barrido de tentáculo que deja un charco de aceite.', 7, 4, 18, 6, 30, 40, 50, { tags: ['trap'] }),
    dash: mv('Plato del Día', 'Se desliza con una bandeja por delante.', 9, 8, 22, 8, 55, 55, 65),
    fsmash: mv('Gran Sartenazo', 'Sartén de hierro fundido a dos tentáculos.', 16, 4, 34, 17, 40, 40, 100, { tags: ['charge'] }),
    usmash: mv('Flambeado', 'Llamarada de cocina hacia arriba.', 13, 8, 30, 15, 90, 35, 95, { tags: ['charge'] }),
    dsmash: mv('Seis Fogones', 'Los seis tentáculos golpean el suelo en círculo.', 12, 8, 32, 14, 30, 40, 90, { tags: ['charge', 'multihit'] }),
    nair: mv('Remolino de Cocina', 'Gira con todos los utensilios.', 6, 14, 20, 9, 361, 25, 85, { ll: 9, tags: ['multihit'] }),
    fair: mv('Cuchillada de Espátula', 'Espatulazo frontal.', 8, 4, 20, 10, 45, 30, 90, { ll: 10 }),
    bair: mv('Tenedor Trasero', 'Pincha hacia atrás con el tenedor.', 9, 3, 22, 12, 361, 25, 98, { ll: 10 }),
    uair: mv('Lanzapanqueques', 'Sartén arriba con un panqueque que también golpea.', 7, 6, 18, 8, 85, 30, 92, { ll: 8 }),
    dair: mv('Ablandador', 'Cae con el rodillo hacia abajo.', 14, 5, 28, 12, 270, 20, 80, { ll: 15, tags: ['spike'] }),
    nspec: mv('Sopa del Chef', 'Lanza un cucharón de sopa hirviendo en arco; deja charco.', 14, 40, 22, 7, 60, 40, 50, { tags: ['projectile', 'trap'] }),
    sspec: mv('Tinta de Calamar', 'Escupe un chorro de tinta que ciega la cámara del rival 1 s.', 12, 12, 26, 4, 45, 30, 30, { tags: ['projectile', 'status'] }),
    uspec: mv('Hélice de Tentáculos', 'Gira los tentáculos como una hélice y asciende.', 7, 24, 26, 2, 80, 30, 20, { tags: ['recovery', 'multihit'] }),
    dspec: mv('Olla a Presión', 'Coloca una olla que explota a los 3 s.', 18, 180, 20, 14, 70, 50, 85, { tags: ['trap'] }),
    super: mv('Menú Degustación', 'El escenario se convierte en cocina: el rival es cortado, salteado, flambeado y emplatado en 7 platos.', 6, 10, 60, 40, 60, 90, 85, { tags: ['super', 'cinematic'] }),
    ...grabKit('mid', { grab: 'Abrazo de Ocho', pummel: 'Ventosa', f: 'Al Horno', b: 'A la Plancha', u: 'Salteado', d: 'Machacado' }),
  },
  model: {
    hip: 14,
    parts: [
      { name: 'pelvis', at: [0, 14, 0], build: (v) => {
        v.ell(0, 0, 0, 7.5, 4, 7, skin);
        // apron front
        v.box(-6, -4, 6, 6, 4, 7, P.stripes('y', 3, CREAM, shade(CREAM, 0.93)));
        v.box(-6, 3, 6, 6, 3, 7, RED);
      } },
      ...tentacle('tenFL', [4, -3, 3], [0.1, 0, 0.15], 'none', true),
      ...tentacle('tenFR', [-4, -3, 3], [0.1, 0, -0.15], 'none', true),
      ...tentacle('ten1', [7, 0, 0], [0, 0, 1.6], 'spatula'),
      ...tentacle('ten2', [6, -1, -4], [-0.6, 0.4, 1.15], 'whisk'),
      ...tentacle('ten3', [3, -2, -6], [-1.2, 0.3, 0.5], 'ladle'),
      ...tentacle('ten4', [-7, 0, 0], [0, 0, -1.6], 'pan'),
      ...tentacle('ten5', [-6, -1, -4], [-0.6, -0.4, -1.15], 'fork'),
      ...tentacle('ten6', [-3, -2, -6], [-1.2, -0.3, -0.5], 'pin'),
      { name: 'torso', parent: 'pelvis', at: [0, 3, 0], build: (v) => {
        v.ell(0, 3, 0, 7, 4, 6.5, skin);
        // red neckerchief with knot
        v.torus('y', 0, 5, 0, 6, 1.6, P.stripes('x', 3, RED, shade(RED, 0.8)));
        v.ell(0, 4, 7, 2, 1.6, 1.5, RED);
        v.tube(0, 3, 7, -2, -1, 8, 1.2, 0.6, RED); v.tube(0, 3, 7, 2, -1, 8, 1.2, 0.6, RED);
      } },
      { name: 'head', parent: 'torso', at: [0, 6, 0], build: (v) => {
        // bulbous mantle, leaning back
        v.ell(0, 9, -2, 11, 11, 11, skin);
        v.ell(0, 15, -6, 9, 8, 9, skin);
        // mustache (curly)
        v.sym(() => { v.tube(1, 5, 10, 5, 4, 10, 1.3, 1, MUST); v.tube(5, 4, 10, 7, 6, 9, 1, 0.6, MUST); v.set(7, 7, 9, MUST); });
        v.set(0, 3, 10, INK); v.set(1, 2, 10, 0xff6f8f); v.set(-1, 2, 10, 0xff6f8f);
        // chef hat sits on the back of the head
        v.cyl('y', 0, 0, -3, 8, 17, 18, P.stripes('x', 2, HAT, shade(HAT, 0.95)));
        for (const [x, z, r] of [[0, -3, 7], [5, -3, 5], [-5, -3, 5], [0, 2, 5], [0, -8, 5], [3, -1, 5], [-3, -6, 5]] as const)
          v.sph(x, 23, z, r, P.tones(HAT, 3, 0.04, 93));
        v.cyl('y', 0, 0, -3, 8.6, 17, 18, 0xf0e2c8);
      } },
      ...eyes('head', 4.2, 9.5, 9.8, { w: 3, h: 3.5, iris: 0x1f8f5a, iris2: 0x6fe0a0, sclera: 0xfffbea }, 0.2),
      { name: 'lids', parent: 'head', at: [0, 12.5, 10], build: (v) => { v.sym(() => v.box(1, 0, 0, 7, 1, 1, PURP_D)); } },
    ],
    sockets: { hat: { part: 'head', at: [0, 28, -3] }, ladle: { part: 'ten3b', at: [0, -10, 1] }, pan: { part: 'ten4b', at: [0, -8, 0] } },
  },
  idle: {
    style: 'stand', breathRate: 0.5, breath: 0.04, bob: 0.8, sway: 0.04, gestureEvery: 6, gesture: 'pulse', blinkEvery: 3.5,
    loops: [
      { part: 'ten1', axis: 'x', amp: 0.2, speed: 0.6 }, { part: 'ten2', axis: 'x', amp: 0.2, speed: 0.55, phase: 1 },
      { part: 'ten3', axis: 'z', amp: 0.2, speed: 0.5, phase: 2 }, { part: 'ten4', axis: 'x', amp: 0.2, speed: 0.6, phase: 3 },
      { part: 'ten5', axis: 'x', amp: 0.2, speed: 0.55, phase: 4 }, { part: 'ten6', axis: 'z', amp: 0.2, speed: 0.5, phase: 5 },
      { part: 'ten1b', axis: 'z', amp: 0.25, speed: 0.8 }, { part: 'ten4b', axis: 'z', amp: 0.25, speed: 0.8, phase: 1.5 },
    ],
  },
  fx: [
    { socket: 'ladle', kind: 'steam', color: 0xfff6ea, rate: 3, size: 0.25, speed: 0.4, spread: 0.3, life: 1.8, gravity: -0.2 },
    { socket: 'pan', kind: 'steam', color: 0xfff6ea, rate: 2, size: 0.25, speed: 0.4, spread: 0.3, life: 1.8, gravity: -0.2 },
  ],
  skins: [
    { id: 'tentachef_base', name: 'Chef Ejecutivo', rarity: 'comun', desc: 'Gorro impoluto y pañuelo rojo.' },
    { id: 'tentachef_coral', name: 'Pulpo Coral', rarity: 'comun', desc: 'Piel coral con motas crema.', recolor: [{ hue: [250, 300], setHue: 10, sat: 1.1 }] },
    { id: 'tentachef_sushi', name: 'Itamae', rarity: 'raro', desc: 'Hachimaki, delantal azul y seis palillos gigantes.' },
    { id: 'tentachef_volcan', name: 'Cocina Volcánica', rarity: 'epico', element: 'fuego', desc: 'Piel de magma y utensilios al rojo; todo lo que toca se flambea.', recolor: [{ hue: [250, 300], setHue: 15, light: 0.8 }] },
    { id: 'tentachef_oro', name: 'Estrella Dorada', rarity: 'legendario', aura: 0xffd24a, desc: 'Utensilios de oro y gorro con tres estrellas brillantes.' },
    { id: 'tentachef_kraken', name: 'Kraken Gourmet', rarity: 'mitico', aura: 0x3fd0ff, element: 'abismo', desc: 'Se transforma en un kraken colosal con un restaurante hundido en la espalda; entra emergiendo de un caldero.' },
  ],
  voice: { pitch: 0.95, timbre: 'burbuja', sfx: 'Chisporroteo de aceite, campanilla de cocina y ventosas.' },
  quotes: { intro: 'Sale de una cloche de plata gigante que se levanta con vapor.', victory: ['¡Servido!', 'Un plato… exquisito.', '¡A la mesa siete!'], defeat: 'Aplaude con seis tentáculos, de mala gana.' },
  animNotes: 'Cada tentáculo con desfase (overlap) — nunca se mueven todos a la vez. Camina sobre dos tentáculos con ondulación. Los utensilios rebotan con muelle al golpear.',
};
