// Humanoid skeleton with heroic proportions (head = 1/5..1/6 of height), A-pose bind.
// Bind orientation of every bone is identity (world-aligned), so animation rotations are authored
// around world axes: x = pitch (forward/back), y = yaw (twist), z = roll (side). Front = +z, left = +x.
import type { V3 } from '../sdf/sculpt.ts';

export interface BoneDef { name: string; parent: string | null; pos: V3 }

export interface Proportions {
  height: number;
  /** head height as a fraction of total height (0.16-0.2) */
  head?: number;
  /** half shoulder width / height */
  shoulder?: number;
  /** half hip joint spacing / height */
  hip?: number;
  /** hip joint height / height */
  leg?: number;
  /** total arm length / height */
  arm?: number;
  /** forward lean of chest, neck & head (m) */
  hunch?: number;
  /** arm angle below horizontal in bind pose (deg) */
  armAngle?: number;
  /** digitigrade legs (wolf, dragon) */
  digitigrade?: boolean;
  /** neck length / height */
  neck?: number;
}

export const CORE_BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'browL', 'browR',
  'clavL', 'armL', 'foreL', 'handL', 'fingL', 'thumbL', 'clavR', 'armR', 'foreR', 'handR', 'fingR', 'thumbR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'weapon'] as const;

export class Skel {
  bones: BoneDef[] = [];
  private map = new Map<string, number>();
  /** named landmark points (not bones): crown, chin, eyeL, mouth, ... */
  pts = new Map<string, V3>();
  readonly H: number;
  readonly headLen: number;

  constructor(readonly prop: Proportions) {
    const H = (this.H = prop.height);
    const head = (this.headLen = H * (prop.head ?? 0.18));
    const sw = H * (prop.shoulder ?? 0.115), hw = H * (prop.hip ?? 0.052);
    const legH = H * (prop.leg ?? 0.47);
    const hunch = prop.hunch ?? 0;
    const neckLen = H * (prop.neck ?? 0.035);
    const chin = H - head;
    const neckBase = chin - neckLen;
    const shY = neckBase - H * 0.022;
    this.add('root', null, [0, 0, 0]);
    this.add('hips', 'root', [0, legH + H * 0.025, 0]);
    this.add('spine', 'hips', [0, legH + H * 0.1, -0.005 + hunch * 0.3]);
    this.add('chest', 'spine', [0, legH + H * 0.2, 0.005 + hunch * 0.7]);
    this.add('neck', 'chest', [0, neckBase, -0.01 + hunch]);
    this.add('head', 'neck', [0, chin + head * 0.12, 0.005 + hunch * 1.1]);
    const hz = hunch * 1.1;
    this.add('jaw', 'head', [0, chin + head * 0.33, head * 0.08 + hz]);
    this.add('browL', 'head', [head * 0.17, chin + head * 0.62, head * 0.36 + hz]);
    this.add('browR', 'head', [-head * 0.17, chin + head * 0.62, head * 0.36 + hz]);
    this.pts.set('crown', [0, H, hz]);
    this.pts.set('chin', [0, chin, head * 0.32 + hz]);
    this.pts.set('headC', [0, chin + head * 0.55, hz]);
    // arms (A-pose)
    const ang = ((prop.armAngle ?? 52) * Math.PI) / 180;
    const armLen = H * (prop.arm ?? 0.43);
    const lu = armLen * 0.43, lf = armLen * 0.37, lh = armLen * 0.2;
    for (const side of [1, -1]) {
      const S = side > 0 ? 'L' : 'R';
      const dir: V3 = [Math.cos(ang) * side, -Math.sin(ang), 0.02];
      const sh: V3 = [sw * side, shY - H * 0.012, -0.01 + hunch * 0.7];
      this.add('clav' + S, 'chest', [H * 0.03 * side, shY + H * 0.005, 0.01 + hunch * 0.7]);
      this.add('arm' + S, 'clav' + S, sh);
      const el: V3 = [sh[0] + dir[0] * lu, sh[1] + dir[1] * lu, sh[2] + dir[2] * lu - 0.01];
      this.add('fore' + S, 'arm' + S, el);
      const wr: V3 = [el[0] + dir[0] * lf, el[1] + dir[1] * lf, el[2] + dir[2] * lf + 0.015];
      this.add('hand' + S, 'fore' + S, wr);
      this.add('fing' + S, 'hand' + S, [wr[0] + dir[0] * lh * 0.48, wr[1] + dir[1] * lh * 0.48, wr[2] + 0.005]);
      this.add('thumb' + S, 'hand' + S, [wr[0] + dir[0] * lh * 0.18, wr[1] + dir[1] * lh * 0.18, wr[2] + lh * 0.22]);
      this.pts.set('handEnd' + S, [wr[0] + dir[0] * lh, wr[1] + dir[1] * lh, wr[2]]);
      this.pts.set('armDir' + S, dir);
      // legs
      const hip: V3 = [hw * side, legH, 0];
      this.add('thigh' + S, 'hips', hip);
      if (prop.digitigrade) {
        const knee: V3 = [hw * side * 1.05, legH * 0.58, H * 0.05];
        const hock: V3 = [hw * side * 1.0, legH * 0.24, -H * 0.04];
        this.add('shin' + S, 'thigh' + S, knee);
        this.add('foot' + S, 'shin' + S, hock);
        this.add('toe' + S, 'foot' + S, [hw * side, H * 0.028, H * 0.06]);
        this.pts.set('toeEnd' + S, [hw * side, H * 0.02, H * 0.13]);
      } else {
        const knee: V3 = [hw * side * 1.02, legH * 0.52, H * 0.012];
        const ankle: V3 = [hw * side * 1.05, H * 0.05, -H * 0.005];
        this.add('shin' + S, 'thigh' + S, knee);
        this.add('foot' + S, 'shin' + S, ankle);
        this.add('toe' + S, 'foot' + S, [hw * side * 1.05, H * 0.02, H * 0.075]);
        this.pts.set('toeEnd' + S, [hw * side * 1.08, H * 0.02, H * 0.12]);
      }
    }
    // the weapon prop bone sits in the right hand grip
    const g = this.p('fingR');
    this.add('weapon', 'handR', [g[0], g[1], g[2] + 0.005]);
  }

  add(name: string, parent: string | null, pos: V3) {
    if (this.map.has(name)) { this.bones[this.map.get(name)!].pos = pos; return; }
    this.map.set(name, this.bones.length);
    this.bones.push({ name, parent, pos });
  }
  has(name: string) { return this.map.has(name); }
  index(name: string) {
    const i = this.map.get(name);
    if (i === undefined) throw new Error('unknown bone ' + name);
    return i;
  }
  /** bind position of a bone or landmark */
  p(name: string): V3 {
    const i = this.map.get(name);
    if (i !== undefined) return this.bones[i].pos;
    const pt = this.pts.get(name);
    if (!pt) throw new Error('unknown bone/point ' + name);
    return pt;
  }
  /** point at fraction t between two bones/landmarks, plus optional offset */
  lerp(a: string, b: string, t: number, off: V3 = [0, 0, 0]): V3 {
    const A = this.p(a), B = this.p(b);
    return [A[0] + (B[0] - A[0]) * t + off[0], A[1] + (B[1] - A[1]) * t + off[1], A[2] + (B[2] - A[2]) * t + off[2]];
  }
  /** a bone position plus an offset */
  at(name: string, off: V3): V3 { const A = this.p(name); return [A[0] + off[0], A[1] + off[1], A[2] + off[2]]; }
  /** add a chain of bones (tail, cape, tentacle...) */
  chain(prefix: string, parent: string, points: V3[]) {
    let par = parent;
    points.forEach((pt, i) => { const n = `${prefix}${i + 1}`; this.add(n, par, pt); par = n; });
  }
}

export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mirrorX = (a: V3): V3 => [-a[0], a[1], a[2]];
