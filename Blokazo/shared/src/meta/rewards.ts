// Coins earned by playing, and daily missions. Pure functions over a match summary.
import { ROSTER } from '../characters/index.ts';

/** What a finished match reports to the meta-game, per human player. */
export interface MatchSummary {
  mode: string;
  stage: string;
  char: string;
  won: boolean;
  /** number of opponents and their best CPU level (0 = humans) */
  opponents: number; cpuLevel: number;
  kos: number; falls: number; dealt: number; taken: number; hits: number; parries: number;
  frames: number;
  items: number; supers: number;
}

export function coinsFor(s: MatchSummary): number {
  if (s.mode === 'training' || s.mode === 'tutorial') return 0;
  let c = 25 + s.kos * 12 + Math.min(60, Math.floor(s.dealt / 10)) + s.parries * 4;
  if (s.won) c += 40 + s.opponents * 10 + s.cpuLevel * 6;
  return Math.min(400, Math.round(c));
}

export type MissionKind = 'win' | 'kos' | 'dealt' | 'parries' | 'play' | 'winOn' | 'winWith' | 'supers' | 'items' | 'beatLevel';
export interface Mission { id: string; kind: MissionKind; goal: number; arg?: string; reward: number; text: { es: string; en: string } }

const STAGE_NAMES: Record<string, string> = { forja: 'Forja del Volcán', picos: 'Picos de Escarcha', templo: 'Templo del Sol', catedral: 'Catedral de Mercurio', dojo: 'Dojo del Bonsái', arrecife: 'Arrecife Abisal', servidor: 'Servidor Corrupto', carpa: 'Gran Carpa', bosque: 'Bosque Champiñón', estacion: 'Estación Orbital Cometa' };

function h(n: number) { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; }

/** The three missions of a day (dayIndex = days since the Unix epoch, local time). */
export function dailyMissions(dayIndex: number): Mission[] {
  const out: Mission[] = [];
  const kinds: MissionKind[] = ['win', 'kos', 'dealt', 'parries', 'play', 'winOn', 'winWith', 'supers', 'items', 'beatLevel'];
  const used = new Set<MissionKind>();
  for (let k = 0; out.length < 3 && k < 40; k++) {
    const r = h(dayIndex * 7919 + k * 104729);
    const kind = kinds[r % kinds.length];
    if (used.has(kind)) continue;
    used.add(kind);
    const id = `${dayIndex}-${kind}`;
    const stage = Object.keys(STAGE_NAMES)[(r >>> 8) % 10];
    const char = ROSTER[(r >>> 12) % ROSTER.length];
    switch (kind) {
      case 'win': out.push({ id, kind, goal: 3, reward: 150, text: { es: 'Gana 3 combates', en: 'Win 3 matches' } }); break;
      case 'kos': out.push({ id, kind, goal: 10, reward: 150, text: { es: 'Consigue 10 KOs', en: 'Score 10 KOs' } }); break;
      case 'dealt': out.push({ id, kind, goal: 800, reward: 120, text: { es: 'Inflige 800 % de daño', en: 'Deal 800% damage' } }); break;
      case 'parries': out.push({ id, kind, goal: 5, reward: 180, text: { es: 'Haz 5 parrys', en: 'Land 5 parries' } }); break;
      case 'play': out.push({ id, kind, goal: 5, reward: 100, text: { es: 'Juega 5 combates', en: 'Play 5 matches' } }); break;
      case 'winOn': out.push({ id, kind, goal: 1, arg: stage, reward: 140, text: { es: `Gana en ${STAGE_NAMES[stage]}`, en: `Win on ${STAGE_NAMES[stage]}` } }); break;
      case 'winWith': out.push({ id, kind, goal: 1, arg: char.id, reward: 160, text: { es: `Gana con ${char.name}`, en: `Win as ${char.name}` } }); break;
      case 'supers': out.push({ id, kind, goal: 3, reward: 140, text: { es: 'Lanza 3 súpers', en: 'Unleash 3 supers' } }); break;
      case 'items': out.push({ id, kind, goal: 6, reward: 110, text: { es: 'Usa 6 objetos', en: 'Use 6 items' } }); break;
      case 'beatLevel': out.push({ id, kind, goal: 1, arg: '7', reward: 220, text: { es: 'Vence a una CPU de nivel 7 o más', en: 'Beat a level 7+ CPU' } }); break;
    }
  }
  return out;
}

/** Progress a mission gains from one match. */
export function missionProgress(m: Mission, s: MatchSummary): number {
  if (s.mode === 'training' || s.mode === 'tutorial') return 0;
  switch (m.kind) {
    case 'win': return s.won ? 1 : 0;
    case 'kos': return s.kos;
    case 'dealt': return Math.round(s.dealt);
    case 'parries': return s.parries;
    case 'play': return 1;
    case 'winOn': return s.won && s.stage.replace(':torneo', '') === m.arg ? 1 : 0;
    case 'winWith': return s.won && s.char === m.arg ? 1 : 0;
    case 'supers': return s.supers;
    case 'items': return s.items;
    case 'beatLevel': return s.won && s.cpuLevel >= Number(m.arg) ? 1 : 0;
  }
}

export const dayIndex = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
