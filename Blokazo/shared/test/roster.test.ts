import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/characters/index.ts';
import type { MoveId } from '../src/characters/types.ts';
import { Vox } from '../src/voxel/builder.ts';
import { meshVox } from '../src/voxel/mesher.ts';

const MOVES: MoveId[] = ['jab1', 'jab2', 'jab3', 'ftilt', 'utilt', 'dtilt', 'dash', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair',
  'nspec', 'sspec', 'uspec', 'dspec', 'super', 'grab', 'pummel', 'fthrow', 'bthrow', 'uthrow', 'dthrow'];
const LADDER = ['comun', 'comun', 'raro', 'epico', 'legendario', 'mitico'];
// Names that must never appear anywhere in character data (originality guard).
const BANNED = /\b(mario|luigi|pikachu|kirby|link|zelda|samus|fox mccloud|sonic|smash bros|nintendo|pok[eé]mon|donkey kong|yoshi|bowser|sega|capcom)\b/i;

describe('roster', () => {
  it('has 20 characters numbered 1..20 with unique ids and names', () => {
    expect(ROSTER).toHaveLength(20);
    expect(ROSTER.map((c) => c.num)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(new Set(ROSTER.map((c) => c.id)).size).toBe(20);
    expect(new Set(ROSTER.map((c) => c.name)).size).toBe(20);
  });

  for (const c of ROSTER) {
    describe(c.name, () => {
      it('has sane stats, ratings and palette', () => {
        expect(c.stats.weight).toBeGreaterThanOrEqual(60);
        expect(c.stats.weight).toBeLessThanOrEqual(135);
        expect(c.stats.jumps).toBeGreaterThanOrEqual(2);
        expect(c.stats.jumpsquat).toBeGreaterThanOrEqual(3);
        expect(c.stats.jumpsquat).toBeLessThanOrEqual(5);
        for (const r of Object.values(c.ratings)) { expect(r).toBeGreaterThanOrEqual(1); expect(r).toBeLessThanOrEqual(10); }
        expect(c.palette).toHaveLength(6);
      });

      it('defines all 26 moves with valid frame data', () => {
        expect(Object.keys(c.moves).sort()).toEqual([...MOVES].sort());
        for (const id of MOVES) {
          const m = c.moves[id];
          expect(m.name.length, id).toBeGreaterThan(0);
          expect(Number.isInteger(m.startup) && m.startup >= 1, `${id} startup`).toBe(true);
          expect(Number.isInteger(m.active) && m.active >= 1, `${id} active`).toBe(true);
          expect(Number.isInteger(m.endlag) && m.endlag >= 0, `${id} endlag`).toBe(true);
          expect(m.dmg, id).toBeGreaterThanOrEqual(0);
          expect(m.angle === 361 || (m.angle >= 0 && m.angle < 360), `${id} angle`).toBe(true);
          if (['nair', 'fair', 'bair', 'uair', 'dair'].includes(id)) expect(m.ll, `${id} landing lag`).toBeGreaterThan(0);
        }
        expect(c.moves.super.tags).toContain('super');
        expect(c.moves.fsmash.startup).toBeGreaterThan(c.moves.jab1.startup);
      });

      it('has a consistent rig (parents first, sockets, fx and loops resolve)', () => {
        const names = new Set<string>();
        for (const p of c.model.parts) {
          expect(names.has(p.name), `duplicate part ${p.name}`).toBe(false);
          if (p.parent) expect(names.has(p.parent), `${p.name} → ${p.parent}`).toBe(true);
          names.add(p.name);
        }
        for (const req of ['pelvis', 'torso', 'head']) expect(names.has(req), req).toBe(true);
        // every character has readable eyes (Marejada is one-eyed on purpose: pirate eyepatch)
        expect(c.model.parts.filter((p) => p.tags?.includes('eye')).length).toBeGreaterThanOrEqual(1);
        for (const [s, def] of Object.entries(c.model.sockets)) expect(names.has(def.part), `socket ${s}`).toBe(true);
        for (const f of c.fx) expect(c.model.sockets[f.socket], `fx socket ${f.socket}`).toBeDefined();
        for (const l of c.idle.loops ?? []) expect(names.has(l.part), `loop ${l.part}`).toBe(true);
      });

      it('builds a voxel model of reasonable size', () => {
        let total = 0;
        for (const p of c.model.parts) { const v = new Vox(); p.build(v); total += v.size; }
        expect(total).toBeGreaterThan(2500);
        expect(total).toBeLessThan(60000);
        const head = new Vox(); c.model.parts.find((p) => p.name === 'head')!.build(head);
        expect(meshVox(head).opaque.quads + meshVox(head).translucent.quads).toBeGreaterThan(50);
      });

      it('has the 6-skin rarity ladder and complete presentation data', () => {
        expect(c.skins.map((s) => s.rarity)).toEqual(LADDER);
        expect(new Set(c.skins.map((s) => s.id)).size).toBe(6);
        expect(c.quotes.victory.length).toBeGreaterThanOrEqual(3);
        expect(c.bio.length).toBeGreaterThan(40);
        expect(c.passive.desc.length).toBeGreaterThan(20);
      });

      it('uses only original names', () => {
        const text = JSON.stringify(c, (_k, v) => (typeof v === 'function' ? undefined : v));
        expect(text).not.toMatch(BANNED);
      });
    });
  }
});
