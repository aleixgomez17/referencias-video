// Regenerates the roster section of docs/GDD.md from the character data files (single source of truth).
// Usage: npm run docs   (vite-node tools/gen-docs.ts)
import { readFileSync, writeFileSync } from 'node:fs';
import { ROSTER } from '../shared/src/characters/index.ts';
import type { CharacterDef, MoveId } from '../shared/src/characters/types.ts';

const GDD = new URL('../docs/GDD.md', import.meta.url);
const ORDER: [MoveId, string][] = [
  ['jab1', 'Jab 1'], ['jab2', 'Jab 2'], ['jab3', 'Jab 3'], ['ftilt', 'Tilt lateral'], ['utilt', 'Tilt arriba'], ['dtilt', 'Tilt abajo'], ['dash', 'Ataque en carrera'],
  ['fsmash', 'Smash lateral'], ['usmash', 'Smash arriba'], ['dsmash', 'Smash abajo'],
  ['nair', 'Aéreo neutro'], ['fair', 'Aéreo delante'], ['bair', 'Aéreo atrás'], ['uair', 'Aéreo arriba'], ['dair', 'Aéreo abajo'],
  ['nspec', 'Especial neutro'], ['sspec', 'Especial lateral'], ['uspec', 'Especial arriba'], ['dspec', 'Especial abajo'], ['super', 'SÚPER'],
  ['grab', 'Agarre'], ['pummel', 'Golpe agarrado'], ['fthrow', 'Lanz. delante'], ['bthrow', 'Lanz. atrás'], ['uthrow', 'Lanz. arriba'], ['dthrow', 'Lanz. abajo'],
];
const RAR: Record<string, string> = { comun: 'Común', raro: 'Raro', epico: 'Épico', legendario: 'Legendario', mitico: 'Mítico' };
const bar = (n: number) => '■'.repeat(n) + '□'.repeat(10 - n);
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const esc = (s: string) => s.replace(/\|/g, '\\|');

function charSection(c: CharacterDef): string {
  const s = c.stats, r = c.ratings;
  const L: string[] = [];
  L.push(`### ${String(c.num).padStart(2, '0')} · ${c.name} — *${c.epithet}*`, '');
  L.push(`**Arquetipo:** ${c.archetype} · **Peso:** ${c.weightClass} (${s.weight}) · **Elemento:** ${c.element} · **Paleta:** ${c.palette.map(hex).join(' ')}`, '');
  L.push(`> ${c.bio}`, '');
  L.push(`**Personalidad:** ${c.personality}  `, `**Silueta:** ${c.silhouette}`, '');
  L.push(`| Poder | Velocidad | Defensa | Alcance | Recuperación | Dificultad |`, `|---|---|---|---|---|---|`);
  L.push(`| ${bar(r.power)} | ${bar(r.speed)} | ${bar(r.defense)} | ${bar(r.range)} | ${bar(r.recovery)} | ${bar(r.difficulty)} |`, '');
  L.push(`Andar ${s.walk} · Correr ${s.run} · Dash ${s.dashInitial} · Aire ${s.air} (acel. ${s.airAccel}) · Gravedad ${s.gravity} · Caída ${s.fall}/${s.fastFall} · Saltos ${s.jumps} · Salto ${s.jumpH}/${s.hopH} · Jumpsquat ${s.jumpsquat}f · Tracción ${s.traction}${s.glide ? ' · Planea' : ''}${s.float ? ' · Flota' : ''}`, '');
  L.push(`**Pasiva — ${c.passive.name}:** ${c.passive.desc}`, '');
  L.push(`| Ataque | Nombre | Inicio | Activo | Final | Total | Daño % | Ángulo | BKB | KBG | Lag ater. | Notas |`);
  L.push(`|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|`);
  for (const [id, label] of ORDER) {
    const m = c.moves[id];
    const total = m.startup + m.active + m.endlag;
    L.push(`| ${label} | **${esc(m.name)}** — ${esc(m.desc)} | ${m.startup} | ${m.active} | ${m.endlag} | ${total} | ${+m.dmg.toFixed(1)} | ${m.angle === 361 ? 'auto' : m.angle + '°'} | ${m.bkb} | ${m.kbg} | ${m.ll ?? '—'} | ${(m.tags ?? []).join(', ')} |`);
  }
  L.push('', `**Skins:** ${c.skins.map((k) => `${k.name} (${RAR[k.rarity]})`).join(' · ')}`, '');
  L.push(`**Entrada:** ${c.quotes.intro}  `, `**Victoria:** «${c.quotes.victory.join('» / «')}»  `, `**Derrota:** ${c.quotes.defeat}`, '');
  L.push(`**Voz/SFX:** ${c.voice.sfx} · **Animación:** ${c.animNotes}`, '');
  return L.join('\n');
}

const summary = [
  '| # | Personaje | Arquetipo | Peso | Pod | Vel | Def | Alc | Rec | Dif | Pasiva |',
  '|--:|---|---|--:|--:|--:|--:|--:|--:|--:|---|',
  ...ROSTER.map((c) => `| ${c.num} | **${c.name}** | ${c.archetype} | ${c.stats.weight} | ${c.ratings.power} | ${c.ratings.speed} | ${c.ratings.defense} | ${c.ratings.range} | ${c.ratings.recovery} | ${c.ratings.difficulty} | ${c.passive.name} |`),
].join('\n');

const block = `<!-- ROSTER:BEGIN (generado por tools/gen-docs.ts desde shared/src/characters — no editar a mano) -->\n\n${summary}\n\n${ROSTER.map(charSection).join('\n---\n\n')}\n<!-- ROSTER:END -->`;
const src = readFileSync(GDD, 'utf8');
const out = src.replace(/<!-- ROSTER:BEGIN[\s\S]*?<!-- ROSTER:END -->/, block);
if (out === src && !src.includes('ROSTER:BEGIN')) throw new Error('GDD.md has no ROSTER markers');
writeFileSync(GDD, out);
console.log(`GDD roster regenerated: ${ROSTER.length} characters`);
