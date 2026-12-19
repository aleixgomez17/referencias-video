// Game-feel director: turns simulation events into sparks, rings, flashes, smears, dust, shield
// bubbles, camera shake / punch-in, chromatic aberration pulses, KO blasts and slow motion.
import * as THREE from 'three';
import { ROSTER } from '@shared/characters/index.ts';
import { MOVE_IDS } from '@shared/characters/types.ts';
import { moveDef } from '@shared/sim/combat.ts';
import { phys } from '@shared/sim/phys.ts';
import { S, type Fighter, type Match, type SimEvent } from '@shared/sim/types.ts';
import type { StageGeo } from '@shared/sim/stage.ts';
import type { FighterView } from '../game/FighterView.ts';
import type { CameraRig } from '../game/CameraRig.ts';
import type { Post } from '../render/post.ts';
import { Particles, type PSpawn } from './Particles.ts';
import { Trail } from './Trail.ts';
import { ProjectileView } from './Projectiles.ts';
import { MK } from '@shared/sim/specials.ts';
import { MV } from '@shared/sim/fighter.ts';

export const PLAYER_COLORS = [0xff4a3a, 0x3a8cff, 0xffc02a, 0x3ae07a];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const D2R = Math.PI / 180;

type Element = 'fire' | 'ice' | 'bolt' | 'water' | 'shadow' | 'light' | 'nature' | 'data' | 'sound' | 'metal' | 'rock' | 'ink' | 'void';
function elementOf(e: string): Element {
  const s = e.toLowerCase();
  if (/fuego|sol|vapor/.test(s)) return 'fire';
  if (/hielo/.test(s)) return 'ice';
  if (/rayo/.test(s)) return 'bolt';
  if (/agua/.test(s)) return 'water';
  if (/sombra|abismo/.test(s)) return 'shadow';
  if (/luz|estrella/.test(s)) return 'light';
  if (/espina|espora|natur/.test(s)) return 'nature';
  if (/dato|ilusi/.test(s)) return 'data';
  if (/sonido/.test(s)) return 'sound';
  if (/mercurio/.test(s)) return 'metal';
  if (/impacto|gravedad/.test(s)) return 'rock';
  if (/tinta/.test(s)) return 'ink';
  return 'void';
}

interface PerFighter {
  trail: Trail; shield: THREE.Mesh; flash: number; flashColor: THREE.Color;
  weapon?: { bone: THREE.Bone; tip: number; base: number } | null;
  prevTips: Map<string, THREE.Vector3>;
  runT: number; chargeT: number; launchT: number; elem: Element; color: number;
}

const SHIELD_VERT = /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const SHIELD_FRAG = /* glsl */ `uniform vec3 uC; uniform float uA; uniform float uT; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float band = 0.5 + 0.5 * sin(vN.y * 18.0 + uT * 6.0);
  float a = uA * (0.12 + f * 0.9 + band * 0.05); gl_FragColor = vec4(uC * (0.6 + f * 2.2) * a, a); }`;

export class Fx {
  readonly group = new THREE.Group();
  readonly particles = new Particles(4096);
  readonly projectiles: ProjectileView;
  private host: HTMLElement | null = null;
  private sup: { el: HTMLDivElement; t: number; a: number; v: number; phase: number } | null = null;
  private per: PerFighter[] = [];
  private ca = 0;
  private overlay: HTMLDivElement | null = null;
  private flashA = 0;
  timeScale = 1;
  /** accessibility: screen flash multiplier */
  flashMul = 1;
  private slow: { t: number; scale: number }[] = [];
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private q = new THREE.Quaternion();

  constructor(readonly views: FighterView[], readonly cam: CameraRig, readonly post: Post | null, readonly stage: StageGeo, host?: HTMLElement) {
    this.group.add(this.particles.group);
    this.projectiles = new ProjectileView(this.particles);
    this.group.add(this.projectiles.group);
    this.host = host ?? null;
    for (const v of views) {
      const c = ROSTER[v.ci];
      const trail = new Trail(c.trail);
      const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
        vertexShader: SHIELD_VERT, fragmentShader: SHIELD_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uC: { value: new THREE.Color(PLAYER_COLORS[v.slot % 4]) }, uA: { value: 0 }, uT: { value: 0 } },
      }));
      shield.visible = false; shield.renderOrder = 12;
      this.group.add(trail.mesh, shield);
      this.per.push({ trail, shield, flash: 0, flashColor: new THREE.Color(1, 1, 1), prevTips: new Map(), runT: 0, chargeT: 0, launchT: 0, elem: elementOf(c.element), color: c.trail });
    }
    if (host) {
      this.overlay = document.createElement('div');
      this.overlay.className = 'fx-flash';
      host.appendChild(this.overlay);
    }
  }

  dispose() { this.overlay?.remove(); this.sup?.el.remove(); this.projectiles.dispose(); }

  // ---------------------------------------------------------------- events
  onEvents(evs: SimEvent[], m: Match) {
    this.projectiles.capture(m);
    for (const e of evs) {
      switch (e.k) {
        case 'hit': this.hit(e, m); break;
        case 'ko': this.ko(e, m); break;
        case 'land': this.dust(e.x, e.y, e.hard ? 14 : 6, e.hard ? 1.4 : 0.8); break;
        case 'jump': if (e.air) this.ring(e.x, e.y + 0.1, this.per[e.v]?.color ?? 0xffffff, 0.4, 1.6, 0.22, 1.6); else this.dust(e.x, e.y, 7, 1); break;
        case 'dash': this.dust(e.x - e.dir * 0.3, e.y, 6, 0.9, -e.dir); break;
        case 'shieldbreak':
          for (let i = 0; i < 26; i++) { const a = rnd(0, Math.PI * 2), s = rnd(4, 10); this.particles.spawn({ x: e.x, y: e.y + 1, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 3, color: PLAYER_COLORS[e.v % 4], hdr: 2.5, size: rnd(0.12, 0.3), life: rnd(0.5, 0.9), kind: 3, g: 14, spin: rnd(-10, 10) }); }
          this.ring(e.x, e.y + 1, 0xffffff, 0.5, 4, 0.35, 3); this.cam.shake(0.5); break;
        case 'tech': this.ring(e.x, e.y + 0.6, 0xffffff, 0.3, 2.2, 0.25, 2.2); this.sparkle(e.x, e.y + 0.6, 10, 0xffffff); break;
        case 'ledge': this.sparkle(e.x, e.y, 4, 0xffffff); break;
        case 'respawn': { const f = m.fighters[e.v]; this.ring(f.x, f.y, PLAYER_COLORS[e.v % 4], 0.5, 3, 0.5, 2.5); this.sparkle(f.x, f.y + 1, 20, PLAYER_COLORS[e.v % 4]); break; }
        case 'end': this.slowmo(1.6, 0.18); break;
        case 'fx': this.special(e, m); break;
        case 'super': this.superEvent(e, m); break;
        default: break;
      }
    }
  }

  private hit(e: Extract<SimEvent, { k: 'hit' }>, m: Match) {
    const a = e.a >= 0 ? m.fighters[e.a] : null;
    const pa = a ? this.per[a.slot] : null;
    const col = pa?.color ?? 0xffffff;
    const x = e.x, y = e.y, z = 0.6;
    if (e.clank) {
      this.burst(x, y, z, 0, 16, 0xffe08a, 8, 3, 0.25);
      this.ring(x, y, 0xffffff, 0.3, 2.2, 0.2, 3);
      this.cam.shake(0.25); this.pulseCA(0.5);
      return;
    }
    if (e.parry) {
      this.particles.spawn({ x, y, z, color: 0xffffff, hdr: 5, size: 2.4, life: 0.25, kind: 4, grow: 1.4 });
      this.ring(x, y, 0x9ad8ff, 0.4, 4.2, 0.35, 3.5);
      this.burst(x, y, z, 0, 20, 0xbfe8ff, 10, 3, 0.3);
      this.cam.shake(0.3); this.pulseCA(1); this.flashScreen(0.25);
      return;
    }
    if (e.shield) {
      this.burst(x, y, z, a ? (a.face > 0 ? 0 : 180) : 0, 8, PLAYER_COLORS[e.v % 4], 6, 2.2, 0.18, 70);
      this.ring(x, y, PLAYER_COLORS[e.v % 4], 0.3, 1.4, 0.16, 2);
      this.cam.shake(0.08 + e.dmg * 0.006);
      return;
    }
    const kb = e.kb, power = Math.min(1, kb / 180);
    // core flash + star
    this.particles.spawn({ x, y, z, color: 0xffffff, hdr: 4, size: 0.6 + power * 1.2, life: 0.08 + power * 0.05, kind: 4, grow: 1.5, rot: rnd(0, 1) });
    this.particles.spawn({ x, y, z, color: col, hdr: 2.2, size: 0.8 + power * 1.4, life: 0.14, kind: 1, grow: 1.3 });
    // directional sparks along the launch
    this.burst(x, y, z, e.angle, 10 + Math.round(power * 22), col, 9 + power * 12, 3.2, 0.2 + power * 0.15, 55);
    this.burst(x, y, z, e.angle, 4 + Math.round(power * 8), 0xffffff, 12 + power * 14, 4, 0.12, 30);
    this.ring(x, y, col, 0.3, 1.6 + power * 3.2, 0.16 + power * 0.1, 3);
    this.elemental(pa?.elem ?? 'void', x, y, z, e.angle, power, col);
    // victim flash, camera
    const pv = this.per[e.v];
    if (pv) { pv.flash = 0.8; pv.flashColor.setHex(0xffffff); pv.launchT = power > 0.45 ? 0.6 + power : 0; }
    const dir = new THREE.Vector2(Math.cos(e.angle * D2R), Math.sin(e.angle * D2R));
    this.cam.shake(0.1 + power * 0.5, dir.x, dir.y);
    const smash = e.move >= 0 && /smash|super/.test(MOVE_IDS[e.move] ?? '');
    if (kb > 140 || smash && kb > 100) { this.cam.punch = Math.min(1, 0.4 + power * 0.5); this.cam.punchAt.set(x, y, 0); }
    this.pulseCA(0.25 + power * 0.9);
    if (kb > 190) this.flashScreen(0.12);
  }

  private ko(e: Extract<SimEvent, { k: 'ko' }>, m: Match) {
    // explosion at the edge of the visible area, pointing back toward the stage
    const c = this.stage.cam;
    const x = THREE.MathUtils.clamp(e.x, c.l + 1, c.r - 1), y = THREE.MathUtils.clamp(e.y, c.b + 1, c.t - 1);
    const col = PLAYER_COLORS[e.v % 4];
    const ang = Math.atan2(-y + 2, -x) / D2R;
    this.burst(x, y, 0.5, ang, 70, col, 26, 6, 0.6, 50);
    this.burst(x, y, 0.5, ang, 30, 0xffffff, 34, 7, 0.4, 25);
    // the KO beam
    for (let i = 0; i < 3; i++) this.particles.spawn({ x, y, z: 0.4, vx: Math.cos(ang * D2R) * (60 + i * 20), vy: Math.sin(ang * D2R) * (60 + i * 20), color: i ? col : 0xffffff, hdr: 4, size: 1.6 - i * 0.4, life: 0.55, kind: 0, stretch: 0.25, drag: 3 });
    this.ring(x, y, col, 0.6, 9, 0.6, 4);
    this.particles.spawn({ x, y, z: 0.5, color: 0xffffff, hdr: 6, size: 7, life: 0.25, kind: 4, grow: 1.3 });
    this.cam.shake(1, Math.cos(ang * D2R), Math.sin(ang * D2R));
    this.pulseCA(1.6); this.flashScreen(0.35);
    const last = m.fighters.filter((f) => f.stocks > 0).length <= 1;
    this.slowmo(last ? 1.8 : 0.45, last ? 0.15 : 0.3);
    void e.by;
  }

  // ---------------------------------------------------------------- per-frame
  update(dt: number, m: Match, alpha = 1) {
    this.projectiles.update(dt, alpha, m);
    this.superUpdate(dt, m);
    // slow motion bookkeeping (real time)
    this.timeScale = 1;
    for (const s of this.slow) { s.t -= dt; if (s.t > 0) this.timeScale = Math.min(this.timeScale, s.scale); }
    this.slow = this.slow.filter((s) => s.t > 0);
    const time = performance.now() / 1000;
    for (const v of this.views) {
      const f = m.fighters[v.slot], p = this.per[v.slot];
      if (!v.ready || !p) continue;
      // flash decay on the model
      p.flash = Math.max(0, p.flash - dt * 9);
      let fl = p.flash, flc = p.flashColor;
      const charging = f.st === S.ATTACK && f.charge > 0 && f.mf === Math.max(0, moveDef(f, f.move).startup - 3);
      if (charging) { fl = Math.max(fl, 0.1 + 0.08 * Math.sin(time * 30)); flc = _tc.setHex(p.color); }
      if (f.inv > 0 && f.st !== S.ENTRANCE && Math.floor(time * 12) % 2 === 0) { fl = Math.max(fl, 0.35); flc = _tc.setHex(0xffffff); }
      // statuses
      const st = this.statusLook(f, time, dt, v.holder.position);
      if (st && st[1] > fl) { fl = st[1]; flc = _tc.setHex(st[0]); }
      v.model.flash(flc, fl);
      // invisibility (Prisma's vanish, Umbra's shadows, smoke clouds)
      v.model.setOpacity(f.invis > 0 ? 0.16 + 0.06 * Math.sin(time * 9) : 1);
      // shield bubble
      const showSh = (f.st === S.SHIELD || (f.st === S.SHIELDDROP && f.t < 3)) && f.hitlag >= 0;
      p.shield.visible = showSh;
      if (showSh) {
        const ph = phys(f.ci);
        const k = Math.max(0.25, f.shield / 50);
        p.shield.position.set(v.holder.position.x, v.holder.position.y + ph.h * 0.5, 0.2);
        p.shield.scale.setScalar(ph.h * (0.38 + 0.32 * k));
        const u = (p.shield.material as THREE.ShaderMaterial).uniforms;
        u.uA.value = 0.55 + (k < 0.35 ? 0.3 * Math.sin(time * 40) : 0); u.uT.value = time;
      }
      // smears
      p.trail.update(dt, ...this.strikeLimb(v, f, p, dt));
      // smash charge: energy gathering
      if (charging) {
        p.chargeT += dt;
        if (p.chargeT > 0.03) {
          p.chargeT = 0;
          const ph = phys(f.ci);
          const a = rnd(0, Math.PI * 2), r = rnd(1, 1.8);
          const cx = f.x, cy = f.y + ph.h * 0.55;
          this.particles.spawn({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, z: 0.5, vx: -Math.cos(a) * r * 4, vy: -Math.sin(a) * r * 4, color: p.color, hdr: 3, size: 0.09, life: 0.22, kind: 0, stretch: 0.05 });
        }
      }
      // running dust
      if (f.st === S.RUN || f.st === S.DASH) { p.runT += dt; if (p.runT > 0.16) { p.runT = 0; this.dust(f.x - f.face * 0.2, f.y, 2, 0.55, -f.face); } } else p.runT = 0;
      // launch trail
      if (p.launchT > 0 && f.st === S.HITSTUN) {
        p.launchT -= dt;
        const ph = phys(f.ci);
        this.particles.spawn({ x: v.holder.position.x + rnd(-0.1, 0.1), y: v.holder.position.y + ph.h * 0.5 + rnd(-0.1, 0.1), z: 0.2, color: 0x2a2630, size: rnd(0.35, 0.6), grow: 2.2, life: rnd(0.4, 0.7), kind: 2, alpha: 0.6, drag: 2 });
        if (Math.random() < 0.6) this.particles.spawn({ x: v.holder.position.x, y: v.holder.position.y + ph.h * 0.5, z: 0.4, color: p.color, hdr: 2.5, size: rnd(0.08, 0.16), life: 0.35, kind: 1, vx: rnd(-1, 1), vy: rnd(-1, 1) });
      } else if (f.st !== S.HITSTUN) p.launchT = 0;
    }
    this.particles.update(dt);
    // CA + screen flash
    this.ca = Math.max(0, this.ca - dt * 6);
    if (this.post) this.post.ca.offset.set(this.ca * 0.0035, this.ca * 0.0022);
    this.flashA = Math.max(0, this.flashA - dt * 4);
    if (this.overlay) this.overlay.style.opacity = String(this.flashA * this.flashMul);
  }

  /** world tip/base of the limb or weapon that is striking right now (null when not attacking) */
  private strikeLimb(v: FighterView, f: Fighter, p: PerFighter, dt: number): [THREE.Vector3 | null, THREE.Vector3 | null] {
    if (f.st !== S.ATTACK && f.st !== S.THROW || f.move < 0) { p.prevTips.clear(); return [null, null]; }
    const d = moveDef(f, f.move);
    if (f.mf < d.startup - 2 || f.mf > d.startup + d.active + 3) { p.prevTips.clear(); return [null, null]; }
    const model = v.model;
    model.root.updateMatrixWorld(true);
    if (p.weapon === undefined) p.weapon = this.findWeapon(v);
    const cands: [string, THREE.Vector3, THREE.Vector3][] = [];
    if (p.weapon) {
      const b = p.weapon.bone;
      b.getWorldPosition(this.v); b.getWorldQuaternion(this.q);
      const ax = this.v2.set(0, 0, 1).applyQuaternion(this.q);
      const s = model.root.scale.x;
      cands.push(['w', this.v.clone().addScaledVector(ax, p.weapon.tip * s), this.v.clone().addScaledVector(ax, Math.max(p.weapon.base, p.weapon.tip * 0.35) * s)]);
    }
    for (const [end, mid] of [['handR', 'foreR'], ['handL', 'foreL'], ['footR', 'shinR'], ['footL', 'shinL']] as const) {
      const be = model.bones.get(end), bm = model.bones.get(mid);
      if (!be || !bm) continue;
      const pe = be.getWorldPosition(new THREE.Vector3()), pm = bm.getWorldPosition(new THREE.Vector3());
      cands.push([end, pe.clone().addScaledVector(pe.clone().sub(pm), 0.35), pm.lerp(pe, 0.4)]);
    }
    let best: [THREE.Vector3, THREE.Vector3] | null = null, bestSp = 0;
    for (const [k, tip, base] of cands) {
      const prev = p.prevTips.get(k);
      const sp = prev ? prev.distanceTo(tip) / Math.max(1e-3, dt) : 0;
      p.prevTips.set(k, tip.clone());
      const w = k === 'w' ? sp * 1.6 : sp;
      if (w > bestSp) { bestSp = w; best = [tip, base]; }
    }
    if (!best || bestSp < 6) return [null, null];
    return best;
  }
  private findWeapon(v: FighterView): PerFighter['weapon'] {
    const b = v.model.bones.get('weapon');
    if (!b) return null;
    const meshes: THREE.Mesh[] = [];
    b.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== b) meshes.push(o as THREE.Mesh); });
    if (!meshes.length) return null;
    v.model.root.updateMatrixWorld(true);
    const inv = b.matrixWorld.clone().invert();
    let tip = 0, base = 0;
    const pt = new THREE.Vector3();
    for (const m of meshes) {
      const pos = m.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step) {
        pt.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        tip = Math.max(tip, pt.z); base = Math.min(base, pt.z);
      }
    }
    // bone-local units are model units (the model root carries the scale)
    return tip > 0.15 ? { bone: b, tip, base: Math.max(0, tip * 0.25) } : null;
  }

  // ---------------------------------------------------------------- primitives
  burst(x: number, y: number, z: number, angDeg: number, n: number, color: number, speed: number, hdr = 3, life = 0.25, spread = 180) {
    for (let i = 0; i < n; i++) {
      const a = (angDeg + rnd(-spread, spread) * Math.pow(Math.random(), 1.5)) * D2R;
      const s = speed * rnd(0.35, 1);
      this.particles.spawn({ x, y, z: z + rnd(-0.3, 0.3), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(-1, 1), color, hdr, size: rnd(0.05, 0.11), life: life * rnd(0.6, 1.2), kind: 0, stretch: 0.045, drag: 5, g: 4 });
    }
  }
  ring(x: number, y: number, color: number, r0: number, r1: number, life: number, hdr = 2.5) {
    this.particles.spawn({ x, y, z: 0.6, color, hdr, size: r0 * 2, grow: r1 / r0, life, kind: 5, rot: 0 });
  }
  sparkle(x: number, y: number, n: number, color: number) {
    for (let i = 0; i < n; i++) this.particles.spawn({ x: x + rnd(-0.5, 0.5), y: y + rnd(-0.5, 0.8), z: 0.5, vy: rnd(0.5, 2), color, hdr: 3, size: rnd(0.08, 0.2), life: rnd(0.3, 0.7), kind: 4, spin: rnd(-3, 3) });
  }
  dust(x: number, y: number, n: number, scale = 1, dir = 0) {
    for (let i = 0; i < n; i++) {
      const sx = dir ? dir * rnd(0.5, 3) : rnd(-3, 3);
      this.particles.spawn({ x: x + rnd(-0.2, 0.2), y: y + 0.08, z: rnd(-0.3, 0.6), vx: sx * scale, vy: rnd(0.2, 1.4) * scale, color: 0x8a7f74, size: rnd(0.25, 0.45) * scale, grow: 2.4, life: rnd(0.35, 0.65), kind: 2, alpha: 0.55, drag: 4 });
    }
  }
  private elemental(el: Element, x: number, y: number, z: number, ang: number, power: number, col: number) {
    const n = 4 + Math.round(power * 10);
    const sp = (extra: Partial<PSpawn>) => this.particles.spawn({ x, y, z, color: col, size: 0.1, life: 0.5, ...extra } as PSpawn);
    for (let i = 0; i < n; i++) {
      const a = (ang + rnd(-70, 70)) * D2R, s = rnd(2, 6 + power * 6);
      switch (el) {
        case 'fire': sp({ vx: Math.cos(a) * s * 0.6, vy: Math.sin(a) * s * 0.6 + 2, color: Math.random() < 0.5 ? 0xff7a22 : 0xffc040, hdr: 3, size: rnd(0.06, 0.14), life: rnd(0.4, 0.9), kind: 1, g: -3, drag: 2 }); break;
        case 'ice': sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, color: 0xbff0ff, hdr: 2.4, size: rnd(0.08, 0.18), life: rnd(0.4, 0.7), kind: 3, g: 12, spin: rnd(-8, 8) }); break;
        case 'bolt': sp({ vx: Math.cos(a) * s * 3, vy: Math.sin(a) * s * 3, color: i % 2 ? 0xfff6a0 : 0xffffff, hdr: 5, size: 0.05, life: 0.12, kind: 0, stretch: 0.03 }); break;
        case 'water': sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s + 3, color: 0x9ae8ff, hdr: 1.8, size: rnd(0.06, 0.13), life: rnd(0.5, 0.8), kind: 1, g: 16 }); break;
        case 'shadow': case 'ink': sp({ vx: Math.cos(a) * s * 0.5, vy: Math.sin(a) * s * 0.5, color: el === 'ink' ? 0x1a1030 : 0x24103a, size: rnd(0.3, 0.55), grow: 2, life: rnd(0.4, 0.7), kind: 2, alpha: 0.75, drag: 3 }); break;
        case 'light': sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: 0xfff0b8, hdr: 3.5, size: rnd(0.08, 0.2), life: rnd(0.3, 0.6), kind: 4, spin: rnd(-4, 4), drag: 3 }); break;
        case 'nature': sp({ vx: Math.cos(a) * s * 0.7, vy: Math.sin(a) * s * 0.7 + 1, color: i % 3 ? 0xc8ff9a : 0xffc0d8, hdr: 1.6, size: rnd(0.07, 0.14), life: rnd(0.6, 1), kind: 3, g: 2, drag: 2, spin: rnd(-6, 6) }); break;
        case 'data': sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: i % 2 ? 0xff2bd6 : 0x2bf0ff, hdr: 3, size: rnd(0.06, 0.12), life: rnd(0.2, 0.4), kind: 3, drag: 6 }); break;
        case 'sound': if (i < 3) this.ring(x, y, col, 0.2 + i * 0.3, 2 + i, 0.3 + i * 0.08, 2); break;
        case 'metal': sp({ vx: Math.cos(a) * s * 1.6, vy: Math.sin(a) * s * 1.6 + 2, color: 0xd8eaff, hdr: 3, size: rnd(0.05, 0.1), life: rnd(0.3, 0.5), kind: 1, g: 14 }); break;
        case 'rock': sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s + 3, color: 0x5a5048, size: rnd(0.1, 0.2), life: rnd(0.5, 0.8), kind: 3, g: 18, spin: rnd(-8, 8), alpha: 1, hdr: 0.8 }); break;
        default: sp({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, hdr: 2.5, kind: 1, drag: 4 });
      }
    }
  }
  // ---------------------------------------------------------------- specials
  private special(e: Extract<SimEvent, { k: 'fx' }>, m: Match) {
    const pf = this.per[e.v], col = pf?.color ?? 0xffffff;
    const f = m.fighters[e.v];
    switch (e.name) {
      case 'boom': {
        const r = e.r ?? 1;
        this.particles.spawn({ x: e.x, y: e.y, z: 0.6, color: 0xffffff, hdr: 4, size: r * 1.6, life: 0.1, kind: 4, grow: 1.4 });
        this.particles.spawn({ x: e.x, y: e.y, z: 0.4, color: 0xff8a30, hdr: 3, size: r * 2.4, life: 0.25, kind: 1, grow: 1.5 });
        this.burst(e.x, e.y, 0.5, 90, 26 + Math.round(r * 10), 0xffb040, 9 + r * 4, 3, 0.35);
        this.ring(e.x, e.y, col, 0.3, r * 2.2, 0.3, 3);
        for (let i = 0; i < 10; i++) this.particles.spawn({ x: e.x + rnd(-r, r) * 0.5, y: e.y + rnd(-r, r) * 0.4, z: rnd(-0.2, 0.6), vx: rnd(-2, 2), vy: rnd(0.5, 2.5), color: 0x2a2430, size: rnd(0.4, 0.8) * r, grow: 2, life: rnd(0.6, 1.1), kind: 2, alpha: 0.6, drag: 2 });
        this.cam.shake(0.18 + r * 0.12); this.pulseCA(0.4);
        break;
      }
      case 'teleport': {
        const x2 = e.x2 ?? e.x, y2 = e.y2 ?? e.y, h = f ? phys(f.ci).h * 0.5 : 1;
        this.sparkle(e.x, e.y + h, 14, col); this.sparkle(x2, y2 + h, 18, col);
        this.ring(x2, y2 + h, col, 0.3, 2.2, 0.25, 3);
        const n = 14;
        for (let i = 0; i <= n; i++) { const k = i / n; this.particles.spawn({ x: e.x + (x2 - e.x) * k, y: e.y + h + (y2 - e.y) * k, z: 0.4, color: col, hdr: 3, size: 0.25 * (1 - k * 0.5), life: 0.25 + k * 0.1, kind: 1 }); }
        break;
      }
      case 'reflect': this.ring(e.x, e.y, 0xbfe8ff, 0.3, 2.4, 0.22, 3.5); this.burst(e.x, e.y, 0.5, 0, 14, 0xbfe8ff, 9, 3, 0.2); this.pulseCA(0.5); break;
      case 'block': this.burst(e.x, e.y, 0.5, 0, 8, 0xffe8b0, 6, 2.5, 0.18); this.ring(e.x, e.y, 0xffffff, 0.2, 1.2, 0.15, 2); break;
      case 'counter':
        this.particles.spawn({ x: e.x, y: e.y, z: 0.6, color: 0xffffff, hdr: 5, size: 2.2, life: 0.2, kind: 4, grow: 1.3 });
        this.ring(e.x, e.y, col, 0.4, 3.6, 0.3, 3.5); this.flashScreen(0.2); this.pulseCA(1); this.slowmo(0.3, 0.25); break;
      case 'freeze':
        for (let i = 0; i < 22; i++) { const a = rnd(0, Math.PI * 2), s = rnd(2, 7); this.particles.spawn({ x: e.x, y: e.y + 1, z: 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, color: 0xcff4ff, hdr: 2.6, size: rnd(0.1, 0.22), life: rnd(0.4, 0.8), kind: 3, g: 10, spin: rnd(-8, 8) }); }
        this.ring(e.x, e.y + 1, 0x9adfff, 0.3, 2.6, 0.3, 3); break;
      case 'heal': for (let i = 0; i < 18; i++) this.particles.spawn({ x: e.x + rnd(-0.6, 0.6), y: e.y + rnd(-0.8, 0.8), z: 0.5, vy: rnd(1, 3), color: 0x8aff9a, hdr: 2.5, size: rnd(0.1, 0.2), life: rnd(0.5, 0.9), kind: 4 }); break;
      case 'glitch': case 'glitch-ready':
        for (let i = 0; i < (e.name === 'glitch' ? 30 : 10); i++) this.particles.spawn({ x: e.x + rnd(-0.6, 0.6), y: e.y + rnd(-0.2, 1.6), z: 0.5, vx: rnd(-4, 4), vy: rnd(-1, 3), color: i % 2 ? 0xff2bd6 : 0x2bf0ff, hdr: 3, size: rnd(0.08, 0.2), life: rnd(0.2, 0.45), kind: 3, drag: 5 });
        if (e.name === 'glitch') { this.pulseCA(1.6); this.cam.shake(0.15); }
        break;
      case 'overheat': for (let i = 0; i < 26; i++) this.particles.spawn({ x: e.x + rnd(-0.6, 0.6), y: e.y + rnd(0, 2.2), z: 0.4, vy: rnd(1, 4), color: i % 2 ? 0xff5a12 : 0xffb02e, hdr: 3, size: rnd(0.1, 0.25), life: rnd(0.5, 1), kind: 1, g: -2 }); this.cam.shake(0.2); break;
      case 'note': this.particles.spawn({ x: e.x, y: e.y + 2.2, z: 0.5, vy: 1.2, color: 0xffd84a, hdr: 3, size: 0.35, life: 0.6, kind: 4, spin: 3 }); this.ring(e.x, e.y + 1, 0xffd84a, 0.3, 1.6, 0.25, 2); break;
      case 'tempo': for (let i = 0; i < 3; i++) this.ring(e.x, e.y, col, 0.3 + i * 0.4, 2.5 + i, 0.3 + i * 0.1, 2.5); break;
      case 'quack': this.sparkle(e.x, e.y + 0.4, 8, 0xffe040); this.ring(e.x, e.y + 0.4, 0xffe040, 0.2, 1.4, 0.2, 2); break;
      case 'hammer': this.burst(e.x, e.y, 0.3, 0, 6, 0xffe0a0, 4, 2, 0.15); break;
      case 'orbhit': this.ring(e.x, e.y, 0xd080ff, 0.3, 2.2, 0.25, 3); this.burst(e.x, e.y, 0.5, 0, 16, 0xe0a0ff, 7, 3, 0.25); this.pulseCA(0.4); break;
      case 'splat': for (let i = 0; i < 14; i++) this.particles.spawn({ x: e.x, y: e.y + 0.2, z: 0.4, vx: rnd(-3, 3), vy: rnd(1, 4), color: 0xff9ab0, hdr: 1.4, size: rnd(0.08, 0.16), life: rnd(0.4, 0.7), kind: 1, g: 14 }); break;
      case 'spring': case 'pulse': case 'bounce': this.ring(e.x, e.y + 0.1, col, 0.3, 1.8, 0.22, 2.5); this.dust(e.x, e.y, 6, 0.8); break;
      case 'vanish': for (let i = 0; i < 24; i++) this.particles.spawn({ x: e.x + rnd(-0.5, 0.5), y: e.y + rnd(-0.8, 0.8), z: 0.5, vx: rnd(-2, 2), vy: rnd(0, 3), color: [0xff6ad5, 0x6ad5ff, 0xffe06a, 0x8aff8a][i % 4], hdr: 2.6, size: rnd(0.06, 0.12), life: rnd(0.4, 0.8), kind: 3, g: 4, spin: rnd(-9, 9) }); break;
      case 'checkpoint': case 'distill': this.ring(e.x, e.y + 0.05, col, 0.2, 1.6, 0.35, 3); this.sparkle(e.x, e.y + 1, 10, col); break;
    }
  }

  private statusLook(f: Fighter, time: number, dt: number, at: THREE.Vector3): [number, number] | null {
    const h = phys(f.ci).h;
    let out: [number, number] | null = null;
    const chance = (r: number) => Math.random() < dt * r;
    if (f.st === S.FROZEN) {
      if (f.status === 1) { out = [0x9adfff, 0.55]; if (chance(10)) this.particles.spawn({ x: at.x + rnd(-0.5, 0.5), y: at.y + rnd(0, h), z: 0.6, color: 0xe0f8ff, hdr: 3, size: rnd(0.08, 0.16), life: 0.5, kind: 4 }); }
      else if (f.status === 4) out = [0x101018, 0.45];
      else { out = [0xfff06a, 0.25 + 0.15 * Math.sin(time * 30)]; if (chance(14)) this.particles.spawn({ x: at.x + rnd(-0.4, 0.4), y: at.y + h * 1.05, z: 0.5, vx: rnd(-1, 1), color: 0xfff06a, hdr: 3, size: 0.12, life: 0.3, kind: 4 }); }
    } else if (f.st === S.SLEEP) {
      if (chance(2.5)) this.particles.spawn({ x: at.x + 0.3, y: at.y + h * 1.02, z: 0.5, vx: 0.5, vy: 0.8, color: 0xc8b8ff, hdr: 2, size: 0.22, grow: 1.6, life: 1.2, kind: 5 });
      out = [0x8070c0, 0.15];
    }
    if (f.marks[MK.POISON] > 0) { const k = 0.18 + 0.12 * Math.sin(time * 8); if (!out || k > out[1]) out = [0x6aff3a, k]; if (chance(8)) this.particles.spawn({ x: at.x + rnd(-0.4, 0.4), y: at.y + rnd(0.2, h), z: 0.5, vy: 0.8, color: 0x7aff4a, hdr: 2, size: 0.1, life: 0.6, kind: 1 }); }
    if (f.marks[MK.INK] > 0) { if (!out || out[1] < 0.3) out = [0x150a26, 0.32]; if (chance(5)) this.particles.spawn({ x: at.x + rnd(-0.4, 0.4), y: at.y + rnd(0.1, h * 0.7), z: 0.5, vy: -1.5, color: 0x1a1030, size: 0.12, life: 0.5, kind: 1, alpha: 0.8 }); }
    if (f.marks[MK.SLOW] > 0) { if (!out || out[1] < 0.25) out = [0x3aaa5a, 0.28]; }
    if (f.marks[MK.FROST] > 0 && chance(3 * f.marks[MK.FROST])) this.particles.spawn({ x: at.x + rnd(-0.4, 0.4), y: at.y + rnd(0.2, h), z: 0.6, color: 0xcff4ff, hdr: 2.5, size: 0.08, life: 0.4, kind: 4 });
    return out;
  }

  // ---------------------------------------------------------------- super cinematic
  private superEvent(e: Extract<SimEvent, { k: 'super' }>, m: Match) {
    const f = m.fighters[e.v], c = ROSTER[f.ci];
    if (e.phase === 0) {
      this.sup?.el.remove();
      const el = document.createElement('div');
      el.className = 'super-cine';
      const col = '#' + new THREE.Color(c.trail).getHexString();
      el.style.setProperty('--sc', col);
      el.innerHTML = `<div class="sc-bar top"></div><div class="sc-bar bot"></div><div class="sc-vig"></div>
        <div class="sc-banner"><div class="sc-who">${c.name}</div><div class="sc-name">${c.moves.super.name}</div></div>`;
      this.host?.appendChild(el);
      this.sup = { el, t: 0, a: e.v, v: f.passive[3] - 1, phase: 0 };
      this.flashScreen(0.5); this.pulseCA(1.2);
    } else {
      const v = this.sup ? m.fighters[this.sup.v] : null;
      if (this.sup) { this.sup.el.classList.add('out'); const el = this.sup.el; setTimeout(() => el.remove(), 700); this.sup = null; }
      if (v) {
        const x = v.x, y = v.y + phys(v.ci).h * 0.5, col = this.per[e.v]?.color ?? 0xffffff;
        this.particles.spawn({ x, y, z: 0.6, color: 0xffffff, hdr: 3.5, size: 2.2, life: 0.14, kind: 4, grow: 1.5 });
        for (let i = 0; i < 3; i++) this.ring(x, y, i ? col : 0xffffff, 0.4, 5 + i * 2.5, 0.35 + i * 0.12, 4);
        this.burst(x, y, 0.5, 0, 60, col, 22, 3, 0.45);
        this.elemental(this.per[e.v]?.elem ?? 'void', x, y, 0.5, 0, 1, col);
        this.elemental(this.per[e.v]?.elem ?? 'void', x, y, 0.5, 180, 1, col);
        this.cam.shake(1.2); this.pulseCA(1.6); this.flashScreen(0.3); this.slowmo(0.9, 0.2);
        this.cam.punch = 1; this.cam.punchAt.set(x, y, 0);
      }
    }
  }
  private superUpdate(dt: number, m: Match) {
    const s = this.sup;
    if (!s) return;
    s.t += dt;
    const a = m.fighters[s.a], v = m.fighters[s.v];
    if (!a) return;
    const total = 110 / 60;
    const focus = s.t < total * 0.42 || !v ? a : v;
    const ph = phys(focus.ci);
    this.cam.punch = Math.max(this.cam.punch, 0.95);
    this.cam.punchAt.set(focus.x, focus.y + ph.h * 0.55, 0);
    const pa = this.per[s.a];
    const el = pa?.elem ?? 'void', col = pa?.color ?? 0xffffff;
    // gathering power around the attacker, then the element storm engulfs the victim
    if (s.t < total * 0.42) {
      const hA = phys(a.ci).h;
      for (let i = 0; i < 3; i++) { const ang = rnd(0, Math.PI * 2), r = rnd(1.2, 2.4); this.particles.spawn({ x: a.x + Math.cos(ang) * r, y: a.y + hA * 0.55 + Math.sin(ang) * r, z: 0.6, vx: -Math.cos(ang) * r * 3.5, vy: -Math.sin(ang) * r * 3.5, color: col, hdr: 3.5, size: 0.1, life: 0.28, kind: 0, stretch: 0.06 }); }
      if (Math.random() < dt * 8) this.ring(a.x, a.y + hA * 0.55, col, 2.4, 0.4, 0.3, 2.5);
    } else if (v) {
      const hv = phys(v.ci).h;
      if (Math.random() < dt * 14) this.elemental(el, v.x + rnd(-1, 1), v.y + hv * 0.5 + rnd(-0.6, 0.6), 0.6, rnd(0, 360), 0.8, col);
      if (Math.random() < dt * 6) { this.ring(v.x, v.y + hv * 0.5, col, 0.3, rnd(2, 4), 0.25, 3); this.cam.shake(0.25); }
    }
    void MV;
  }

  pulseCA(a: number) { this.ca = Math.min(2, Math.max(this.ca, a)); }
  flashScreen(a: number) { this.flashA = Math.max(this.flashA, a); }
  slowmo(seconds: number, scale: number) { this.slow.push({ t: seconds, scale }); }
}
const _tc = new THREE.Color();
