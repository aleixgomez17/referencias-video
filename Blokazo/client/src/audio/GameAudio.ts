// Bridges simulation events to sound: impacts by material and power, swishes when a move starts,
// locomotion foley, voices, the announcer and the stage music (intensity follows the match).
import { ROSTER } from '@shared/characters/index.ts';
import { MOVE_IDS } from '@shared/characters/types.ts';
import { S, type Match, type SimEvent } from '@shared/sim/types.ts';
import { music } from './music.ts';
import * as sfx from './sfx.ts';
import { PDEFS } from '@shared/sim/specials.ts';

const panOf = (x: number) => Math.max(-0.8, Math.min(0.8, x / 14));

export class GameAudio {
  private mats: sfx.Material[];
  private lastStep: number[] = [];
  private lastVoice: number[] = [];
  private prevSt: number[] = [];
  private started = false;
  private endT = -1;

  constructor(m: Match) {
    this.mats = m.fighters.map((f) => sfx.materialOf(ROSTER[f.ci]));
    music.play(m.rules.stage);
  }

  onEvents(evs: SimEvent[], m: Match) {
    for (const e of evs) {
      switch (e.k) {
        case 'hit': {
          const pan = panOf(e.x);
          if (e.clank) { sfx.clank(pan); break; }
          if (e.parry) { sfx.parry(pan); break; }
          if (e.shield) { sfx.shieldHit(Math.min(1, e.dmg / 20), pan); break; }
          const power = Math.min(1, e.kb / 160);
          const id = e.move >= 0 ? MOVE_IDS[e.move] ?? '' : '';
          const mat = e.a >= 0 ? this.mats[e.a] : 'stone';
          sfx.hit(power, mat, pan, /smash|super/.test(id));
          const v = m.fighters[e.v];
          if (v && this.voiceOk(e.v, m.frame, 20)) sfx.voice(ROSTER[v.ci], power > 0.6 ? 'bighurt' : 'hurt', pan);
          break;
        }
        case 'move': {
          const f = m.fighters[e.v]; if (!f) break;
          const c = ROSTER[f.ci], id = MOVE_IDS[e.move] ?? '';
          if (/grab|throw/.test(id)) break;
          const heavy = /smash|super/.test(id);
          // the swish lands on the strike, not on the wind-up
          const startup = c.moves[id as keyof typeof c.moves]?.startup ?? 6;
          const armed = !['fists', 'claws', 'kicks', 'tome', 'tendrils'].includes(c.body.weapon);
          const delay = Math.max(0, (startup - 2) / 60);
          setTimeout(() => sfx.swish(c.stats.weight / 120, heavy ? 1.3 : 1, panOf(f.x), armed), delay * 1000);
          if ((heavy || Math.random() < 0.3) && this.voiceOk(e.v, m.frame, 25)) sfx.voice(c, 'effort', panOf(f.x));
          break;
        }
        case 'jump': sfx.jump(e.air, panOf(e.x)); break;
        case 'land': sfx.land(e.hard ? 1.2 : ROSTER[m.fighters[e.v].ci].stats.weight / 110, panOf(e.x)); break;
        case 'dash': sfx.step(1.2, panOf(e.x)); break;
        case 'ledge': sfx.ledge(panOf(e.x)); break;
        case 'tech': sfx.parry(panOf(e.x)); break;
        case 'shieldbreak': sfx.shieldBreak(panOf(e.x)); break;
        case 'ko': {
          sfx.ko(panOf(e.x));
          const f = m.fighters[e.v];
          if (f) sfx.voice(ROSTER[f.ci], 'ko', panOf(e.x));
          if (f && f.stocks > 0) setTimeout(() => sfx.announce('ko'), 350);
          break;
        }
        case 'respawn': sfx.respawn(); break;
        case 'proj': {
          if (!e.spawn) break;
          const pr = m.projectiles.find((p) => p.id === e.id);
          if (pr && PDEFS[pr.kind].vis !== 'explosion' && !(pr.move < 0 && m.frame % 2)) sfx.shoot(PDEFS[pr.kind].vis, panOf(e.x));
          break;
        }
        case 'fx': {
          const pan = panOf(e.x);
          if (e.name === 'boom') sfx.boom(e.r ?? 1, pan);
          else if (e.name === 'teleport' || e.name === 'checkpoint') sfx.magic('teleport', pan);
          else if (e.name === 'reflect' || e.name === 'counter' || e.name === 'freeze' || e.name === 'heal' || e.name === 'glitch' || e.name === 'note' || e.name === 'tempo' || e.name === 'vanish' || e.name === 'block' || e.name === 'overheat') sfx.magic(e.name, pan);
          else if (e.name === 'spring' || e.name === 'pulse' || e.name === 'bounce') sfx.jump(true, pan);
          else if (e.name === 'quack') sfx.item('quack', pan);
          else if (e.name === 'hammer') sfx.item('bonk', pan);
          else if (e.name === 'orbhit') sfx.item('orb', pan);
          else if (e.name === 'splat') sfx.item('splat', pan);
          break;
        }
        case 'item': {
          const pan = e.v >= 0 ? panOf(m.fighters[e.v].x) : 0;
          if (e.what === 'pick') sfx.item(e.kind === 4 ? 'star' : 'pick', pan);
          else if (e.what === 'throw') sfx.item('throw', pan);
          else if (e.what === 'spawn') sfx.item('spawn', 0);
          else if (e.what === 'break') sfx.item('break', pan);
          break;
        }
        case 'event': if (e.name.startsWith('warn:')) sfx.alarm(); break;
        case 'super': {
          const f = m.fighters[e.v];
          if (e.phase === 0) { sfx.superRise(panOf(f.x)); sfx.voice(ROSTER[f.ci], 'taunt', panOf(f.x)); music.intensity = 1; }
          else { sfx.hit(1, this.mats[e.v], 0, true); sfx.boom(1.6, 0); }
          break;
        }
        case 'end': this.endT = m.frame; setTimeout(() => sfx.announce('game'), 200); music.intensity = 0.1; break;
        default: break;
      }
    }
  }

  private voiceOk(slot: number, frame: number, gap: number) {
    if (frame - (this.lastVoice[slot] ?? -999) < gap) return false;
    this.lastVoice[slot] = frame; return true;
  }

  /** per-frame: footsteps, charge hum, intro announcer, music intensity */
  update(m: Match) {
    if (!this.started && m.fighters.some((f) => f.st !== S.ENTRANCE)) { this.started = true; sfx.announce('go'); }
    let maxD = 0, lastStock = false;
    for (const f of m.fighters) {
      const c = ROSTER[f.ci];
      if (f.st === S.TAUNT && this.prevSt[f.slot] !== S.TAUNT) sfx.voice(c, 'taunt', panOf(f.x));
      this.prevSt[f.slot] = f.st;
      if ((f.st === S.RUN || f.st === S.WALK) && f.gnd >= 0) {
        const period = f.st === S.RUN ? 15 : 24;
        if (m.frame - (this.lastStep[f.slot] ?? -99) >= period) { this.lastStep[f.slot] = m.frame; sfx.step(c.stats.weight / 100 * (f.st === S.RUN ? 1 : 0.6), panOf(f.x)); }
      }
      if (f.st === S.ATTACK && f.charge > 0 && f.charge % 12 === 1) sfx.charge(Math.min(1, f.charge / 60), panOf(f.x));
      if (f.st !== S.OUT) { maxD = Math.max(maxD, f.dmg); if (f.stocks === 1 && m.rules.stocks > 1) lastStock = true; }
    }
    if (this.endT < 0) music.intensity = Math.min(1, 0.35 + maxD / 220 + (lastStock ? 0.35 : 0) + (m.suddenDeath ? 0.4 : 0));
  }

  dispose() { music.stop(); }
}
