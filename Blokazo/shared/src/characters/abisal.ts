import { CharacterDef, PartDef } from './types.ts';
import { P, Vox, eyes, glow, hot, metal, gloss, glass, glassGlow, shade, mv, grabKit, blush, INK } from './kit.ts';

const BELL = 0x7fe9ff, BELL2 = 0xb388ff, CORE = 0xff7ad9, CORE2 = 0xffc0f0, FRILL = 0xd2a8ff, LANT = 0xfff2a0, DEEP = 0x2b2f6e;

const bell = (x: number, y: number, z: number) => {
  const band = Math.floor((y + 40) / 2) % 2;
  return glassGlow(band ? BELL : (((x + z + 40) >> 1) % 3 === 0 ? BELL2 : 0x9ff1ff));
};

function tentacle(name: string, at: [number, number, number], rot: [number, number, number], len: number, lantern: boolean, phase: number): PartDef[] {
  return [
    { name, parent: 'head', at, rot, spring: { k: 30, d: 0.12, amt: 2.5, max: 0.6 }, build: (v) => {
      for (let i = 0; i < len; i++) v.sph(Math.round(Math.sin(i * 0.6 + phase) * 1.2), -i, 0, 1.3 - i * 0.03, glassGlow(i % 3 === 0 ? FRILL : BELL));
    } },
    { name: name + 'b', parent: name, at: [0, -len, 0], spring: { k: 22, d: 0.1, amt: 3, max: 0.8 }, build: (v) => {
      for (let i = 0; i < len; i++) v.sph(Math.round(Math.sin(i * 0.6 + phase + 2) * 1.2), -i, 0, 1.1 - i * 0.04, glassGlow(i % 3 === 0 ? FRILL : BELL));
      if (lantern) { v.sph(0, -len - 2, 0, 2.4, glassGlow(0xfff9d0)); v.sph(0, -len - 2, 0, 1.3, hot(LANT)); }
      else v.sph(0, -len, 0, 1, hot(CORE));
    } },
  ];
}

export const abisal: CharacterDef = {
  id: 'abisal', num: 14, name: 'ABISAL', epithet: 'El Farol de las Profundidades',
  archetype: 'Escurridizo', weightClass: 'pluma',
  bio: 'Una medusa fantasma que guía a los barcos perdidos… hacia el fondo. Es tan translúcida que a veces ni ella sabe si está ahí.',
  personality: 'Tímida, curiosa y un poco espeluznante sin querer. Ríe en burbujas.',
  silhouette: 'Campana translúcida flotante con un núcleo rosa brillando dentro, volantes ondulantes y tentáculos larguísimos con faroles.',
  palette: [BELL, BELL2, CORE, FRILL, LANT, DEEP],
  rim: 0x7fe9ff, element: 'bioluminiscencia', trail: 0xb388ff,
  stats: { weight: 70, walk: 0.95, run: 1.6, dashInitial: 1.65, air: 1.08, airAccel: 0.08, gravity: 0.075, fall: 1.25, fastFall: 2.3, jumps: 3, jumpH: 3.1, hopH: 1.3, jumpsquat: 4, traction: 0.06, float: true },
  ratings: { power: 4, speed: 6, defense: 2, range: 8, recovery: 9, difficulty: 7 },
  passive: { name: 'Cuerpo Etéreo', desc: 'Atraviesa plataformas finas en cualquier dirección y puede pasar a través de los rivales. Los primeros 3 frames de cada esquiva la vuelven totalmente intangible.' },
  moves: {
    jab1: mv('Roce Urticante', 'Toque de tentáculo que pica.', 3, 3, 11, 2, 75, 15, 20),
    jab2: mv('Doble Roce', 'Otro tentáculo.', 3, 3, 11, 2, 75, 15, 20),
    jab3: mv('Picadura', 'Latigazo que paraliza un instante.', 5, 3, 20, 4, 45, 45, 70, { tags: ['stun'] }),
    ftilt: mv('Látigo de Medusa', 'Tentáculo largo al frente.', 7, 5, 18, 8, 38, 30, 80),
    utilt: mv('Pulso de Campana', 'La campana se contrae y empuja hacia arriba.', 6, 5, 16, 7, 90, 35, 88),
    dtilt: mv('Corriente Baja', 'Barrido de tentáculos a ras de suelo.', 5, 6, 14, 5, 70, 40, 50),
    dash: mv('Deriva', 'Se desliza atravesando al rival y le pica.', 8, 12, 20, 7, 60, 45, 65),
    fsmash: mv('Faro Abisal', 'El farol estalla en un destello cegador.', 14, 4, 32, 14, 361, 40, 95, { tags: ['charge'] }),
    usmash: mv('Columna de Burbujas', 'Columna de burbujas eléctricas.', 12, 10, 30, 13, 90, 30, 98, { tags: ['charge', 'multihit'] }),
    dsmash: mv('Medusa Abierta', 'Despliega todos los tentáculos en círculo.', 10, 8, 30, 12, 30, 40, 88, { tags: ['charge'] }),
    nair: mv('Pulso', 'La campana late y repele a todos.', 4, 6, 16, 7, 361, 30, 80, { ll: 6 }),
    fair: mv('Cortina de Tentáculos', 'Ola de tentáculos frontal.', 7, 8, 18, 9, 45, 30, 85, { ll: 7, tags: ['multihit'] }),
    bair: mv('Estela Fantasma', 'Tentáculos hacia atrás.', 7, 4, 18, 10, 361, 25, 95, { ll: 7 }),
    uair: mv('Corona', 'Volantes de la campana hacia arriba.', 5, 6, 16, 7, 85, 30, 90, { ll: 6 }),
    dair: mv('Ancla Fantasma', 'Tentáculos en lanza hacia abajo.', 11, 6, 22, 9, 270, 20, 70, { ll: 10, tags: ['spike'] }),
    nspec: mv('Farol Guía', 'Suelta un farol flotante que puede detonar.', 14, 180, 22, 8, 60, 40, 55, { tags: ['projectile', 'trap'] }),
    sspec: mv('Corriente Fantasma', 'Se convierte en estela y atraviesa al rival, girándolo.', 10, 14, 24, 6, 45, 40, 50, { tags: ['dash', 'intangible'] }),
    uspec: mv('Propulsión', 'Tres pulsos de campana dirigibles.', 5, 30, 24, 3, 80, 30, 30, { tags: ['recovery'] }),
    dspec: mv('Nube de Tinta Luminosa', 'Libera una nube que la oculta y confunde a la IA.', 12, 120, 20, 0, 0, 0, 0, { tags: ['utility'] }),
    super: mv('Abismo Sin Fondo', 'El escenario se inunda de oscuridad; miles de medusas luminosas atrapan al rival y lo arrastran a las profundidades.', 8, 60, 60, 36, 270, 80, 70, { tags: ['super', 'cinematic'] }),
    ...grabKit('light', { grab: 'Abrazo Urticante', pummel: 'Pica-pica', f: 'Corriente', b: 'Resaca', u: 'Burbuja', d: 'Fosa' }),
  },
  model: {
    hip: 22,
    parts: [
      { name: 'pelvis', at: [0, 22, 0], build: (v) => { v.sph(0, 0, 0, 2, glassGlow(FRILL)); } },
      { name: 'torso', parent: 'pelvis', at: [0, 0, 0], build: (v) => {
        // oral arms: frilly curtains in the centre
        for (let a = 0; a < 4; a++) {
          const t = (a / 4) * Math.PI * 2 + 0.4;
          for (let i = 0; i < 10; i++) v.sph(Math.round(Math.cos(t) * 2.5 + Math.sin(i) * 1), -i, Math.round(Math.sin(t) * 2.5), 1.6, glassGlow(i % 2 ? FRILL : CORE2));
        }
      } },
      { name: 'head', parent: 'torso', at: [0, 1, 0], build: (v) => {
        // translucent bell (dome) with a frilled rim
        v.ell(0, 6, 0, 12, 10, 11, bell);
        v.ell(0, 3, 0, 10, 8, 9, 0, 'sub');
        v.ell(0, 0, 0, 13, 2, 12, 0, 'sub');
        for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2; v.sph(Math.round(Math.cos(t) * 11.5), 1 + (a % 2), Math.round(Math.sin(t) * 10.5), 1.4, glassGlow(FRILL)); }
        // glowing heart-core (visible through the bell)
        v.sph(0, 8, -1, 4, P.speckle(hot(CORE), hot(CORE2), 0.25, 151));
        for (let a = 0; a < 4; a++) { const t = (a / 4) * Math.PI * 2; v.tube(0, 8, -1, Math.round(Math.cos(t) * 6), 5, Math.round(Math.sin(t) * 6), 1, 0.6, glow(CORE2)); }
        // cheeks
        blush(v, 5, 5, 11, 0xff9ad8);
        v.set(0, 5, 11, glow(DEEP)); v.set(-1, 6, 11, glow(DEEP)); v.set(1, 6, 11, glow(DEEP));
      } },
      ...eyes('head', 4, 8.5, 10.6, { w: 2, h: 2.5, iris: DEEP, iris2: 0x5a5fd0, sclera: null }, 0.3),
      ...tentacle('tenA', [7, 0, 4], [0.1, 0, 0.2], 9, true, 0),
      ...tentacle('tenB', [-7, 0, 4], [0.1, 0, -0.2], 9, false, 1),
      ...tentacle('tenC', [8, 0, -5], [-0.2, 0, 0.15], 10, false, 2),
      ...tentacle('tenD', [-8, 0, -5], [-0.2, 0, -0.15], 10, true, 3),
      ...tentacle('tenE', [0, 0, -9], [-0.25, 0, 0], 11, false, 4),
      ...tentacle('tenF', [0, 0, 8], [0.25, 0, 0], 8, false, 5),
      // short "arms" for gestures
      { name: 'armL', parent: 'head', at: [10, 2, 0], rot: [0, 0, 0.6], spring: { k: 40, d: 0.2, amt: 2 }, build: (v) => { for (let i = 0; i < 6; i++) v.sph(0, -i, 0, 1.4, glassGlow(BELL)); } },
      { name: 'foreL', parent: 'armL', at: [0, -6, 0], build: (v) => { for (let i = 0; i < 4; i++) v.sph(0, -i, 0, 1.1, glassGlow(FRILL)); } },
      { name: 'armR', parent: 'head', at: [-10, 2, 0], rot: [0, 0, -0.6], spring: { k: 40, d: 0.2, amt: 2 }, build: (v) => { for (let i = 0; i < 6; i++) v.sph(0, -i, 0, 1.4, glassGlow(BELL)); } },
      { name: 'foreR', parent: 'armR', at: [0, -6, 0], build: (v) => { for (let i = 0; i < 4; i++) v.sph(0, -i, 0, 1.1, glassGlow(FRILL)); } },
    ],
    sockets: { lanternA: { part: 'tenAb', at: [0, -11, 0] }, lanternD: { part: 'tenDb', at: [0, -12, 0] }, crown: { part: 'head', at: [0, 15, 0] } },
  },
  idle: {
    style: 'float', breathRate: 0.6, breath: 0.08, bob: 2.6, sway: 0.06, gestureEvery: 5, gesture: 'pulse', blinkEvery: 4,
    loops: [
      { part: 'tenA', axis: 'z', amp: 0.2, speed: 0.6 }, { part: 'tenB', axis: 'z', amp: 0.2, speed: 0.6, phase: 1 },
      { part: 'tenC', axis: 'x', amp: 0.2, speed: 0.6, phase: 2 }, { part: 'tenD', axis: 'x', amp: 0.2, speed: 0.6, phase: 3 },
      { part: 'tenE', axis: 'x', amp: 0.2, speed: 0.6, phase: 4 }, { part: 'tenF', axis: 'x', amp: 0.2, speed: 0.6, phase: 5 },
      { part: 'tenAb', axis: 'z', amp: 0.3, speed: 0.6, phase: 0.8 }, { part: 'tenDb', axis: 'x', amp: 0.3, speed: 0.6, phase: 3.8 },
    ],
  },
  fx: [
    { socket: 'lanternA', kind: 'motes', color: 0xfff2a0, rate: 4, size: 0.06, speed: 0.1, spread: 1, life: 1.6, gravity: -0.1 },
    { socket: 'lanternD', kind: 'motes', color: 0xfff2a0, rate: 4, size: 0.06, speed: 0.1, spread: 1, life: 1.6, gravity: -0.1 },
    { socket: 'crown', kind: 'bubbles', color: 0x9ff1ff, rate: 3, size: 0.1, speed: 0.4, spread: 0.6, life: 2, gravity: -0.2 },
  ],
  skins: [
    { id: 'abisal_base', name: 'Farol', rarity: 'comun', desc: 'Campana cian y núcleo rosa.' },
    { id: 'abisal_ambar', name: 'Medusa Ámbar', rarity: 'comun', desc: 'Campana dorada y núcleo naranja.', recolor: [{ hue: [170, 210], setHue: 40 }, { hue: [250, 290], setHue: 20 }, { hue: [300, 340], setHue: 10 }] },
    { id: 'abisal_vela', name: 'Velero Fantasma', rarity: 'raro', desc: 'Un pequeño barco hundido descansa sobre su campana.' },
    { id: 'abisal_toxica', name: 'Carabela Tóxica', rarity: 'epico', element: 'veneno', desc: 'Campana verde ácido con vela de carabela: deja estelas venenosas.', recolor: [{ minSat: 0.2, setHue: 110 }] },
    { id: 'abisal_oro', name: 'Perla Dorada', rarity: 'legendario', aura: 0xffd24a, desc: 'Campana de nácar dorado con una perla gigante por núcleo.' },
    { id: 'abisal_leviatan', name: 'Medusa Inmortal', rarity: 'mitico', aura: 0x7fe9ff, element: 'eternidad', desc: 'Una medusa del tamaño de una catedral que renace sin fin; entra reconstruyéndose desde partículas de luz.' },
  ],
  voice: { pitch: 1.4, timbre: 'burbuja', sfx: 'Burbujas, ecos submarinos y campanillas de vidrio.' },
  quotes: { intro: 'Sube flotando desde abajo de la pantalla con su farol encendido.', victory: ['Blub… gané… creo.', 'Sigue la luz…', 'El fondo es muy acogedor.'], defeat: 'Aplaude con dos tentáculos, que hacen un «plic» húmedo.' },
  animNotes: 'Todo en ciclos de pulso: la campana se contrae (anticipación) y se expande (acción) en cada ataque. Los tentáculos con retraso largo y ondas. Nunca toca el suelo.',
};
