// Front-end flow: title → main menu → character select (up to 4) → stage → VS → countdown → match →
// results, plus settings, modes and tutorial. One persistent 3D Showcase renders behind every menu;
// matches run in their own canvas on top (see Match.ts).
import { ROSTER } from '@shared/characters/index.ts';
import { STAGES } from '@shared/sim/stage.ts';
import { EVENTS } from '@shared/sim/events.ts';
import type { Rules } from '@shared/sim/types.ts';
import { Showcase, type ActorSpec } from '../ui/Showcase.ts';
import { nav, type NavEvent } from '../ui/nav.ts';
import { L, t } from '../ui/i18n.ts';
import { settings, saveSettings, applyDocument, playerColors, isTouchDevice, autoQuality } from '../ui/settings.ts';
import { portraitHTML, getPortrait, putPortrait, genArt } from '../ui/portraits.ts';
import { logoSVG } from '../ui/logo.ts';
import { music } from '../audio/music.ts';
import { audio } from '../audio/engine.ts';
import { sfxUi } from './uisfx.ts';
import { profile, isOwned } from './profile.ts';
import type { Device } from '../input/InputManager.ts';
import './app.css';

// ------------------------------------------------------------------ session
export interface Slot { kind: 'hmn' | 'cpu' | 'off'; id: string | null; skin: number; level: number; team: number; src: number; locked: boolean; cursor: number }
export type Mode = 'versus' | 'training' | 'tutorial' | 'tourney' | 'survival' | 'mission' | 'online';
export interface Session {
  mode: Mode;
  slots: Slot[];
  rules: { stocks: number; time: number; items: number; events: boolean; teams: boolean; ff: boolean };
  stage: string;
  tournament: boolean;
  /** extra data of a mode (tourney round, mission id…) */
  extra?: Record<string, unknown>;
}
export const newSlot = (i: number, kind: Slot['kind']): Slot => ({ kind, id: null, skin: 0, level: 5, team: i % 2, src: i < 2 ? i : -1, locked: false, cursor: i * 5 });

export function deviceOf(src: number): Device {
  if (src === 0) return { kind: 'kb', index: 0 };
  if (src === 1) return { kind: 'kb', index: 1 };
  if (src >= 10) return { kind: 'pad', index: src - 10 };
  return isTouchDevice() ? { kind: 'touch' } : { kind: 'kb', index: 0 };
}

export const STAGE_ACCENT: Record<string, number> = { forja: 0xff6a1a, picos: 0x7fd4ff, templo: 0xffc04a, catedral: 0xc8d4ff, dojo: 0xff7aa0, arrecife: 0x2affd0, servidor: 0xff2bd6, carpa: 0xff4a4a, bosque: 0x9aff4a, estacion: 0x6a9aff };

export function sessionRules(s: Session): Partial<Rules> {
  return { stocks: s.rules.stocks, time: s.rules.time * 60, items: s.rules.items, events: s.rules.events && !s.tournament, teams: s.rules.teams, friendlyFire: s.rules.ff, stage: s.tournament ? `${s.stage}:torneo` : s.stage, coins: s.mode !== 'training' };
}

// ------------------------------------------------------------------ screens
export abstract class Screen {
  readonly el = document.createElement('section');
  constructor(readonly app: App, cls: string) { this.el.className = `scr ${cls}`; }
  enter(): void { /* override */ }
  leave(): void { /* override */ }
  nav(_e: NavEvent): void { /* override */ }
  /** true while the screen shows the 3D backdrop */
  showcase = true;
}

/** Vertical/horizontal focus list helper for simple menus. */
export class FocusList {
  i = 0;
  constructor(readonly items: HTMLElement[], readonly onPick: (i: number) => void, readonly axis: 'v' | 'h' = 'v', readonly onFocus?: (i: number) => void) {
    items.forEach((el, k) => {
      el.addEventListener('pointerenter', () => this.focus(k));
      el.addEventListener('click', () => { this.focus(k); this.pick(); });
    });
    this.focus(0, true);
  }
  focus(k: number, silent = false) {
    const n = this.items.length;
    let j = ((k % n) + n) % n;
    for (let s = 0; s < n && this.items[j].classList.contains('disabled') && !this.items[j].dataset.soft; s++) j = (j + (k >= this.i ? 1 : -1) + n) % n;
    if (j !== this.i && !silent) sfxUi('move');
    this.i = j;
    this.items.forEach((el, x) => el.classList.toggle('focus', x === j));
    this.onFocus?.(j);
  }
  pick() {
    const el = this.items[this.i];
    if (el.classList.contains('disabled')) { sfxUi('deny'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); return; }
    sfxUi('ok');
    this.onPick(this.i);
  }
  nav(e: NavEvent) {
    const prev = this.axis === 'v' ? 'up' : 'left', next = this.axis === 'v' ? 'down' : 'right';
    if (e.act === prev) this.focus(this.i - 1);
    else if (e.act === next) this.focus(this.i + 1);
    else if (e.act === 'ok' || e.act === 'start') this.pick();
    else return false;
    return true;
  }
}

// ---- title
class Title extends Screen {
  constructor(app: App) { super(app, 'title'); }
  enter() {
    this.el.innerHTML = `<div class="ti-logo">${logoSVG({ width: Math.min(860, innerWidth * 0.62) })}</div>
      <div class="ti-press">${t('pressStart')}</div>
      <div class="ti-foot"><span>v1.0</span><span>© BRINKFALL · ${L().tagline}</span></div>`;
    this.app.show.setAccent(0xff6a1a);
    this.app.show.setActors([
      { id: 'volkan', x: -2.3, z: -0.6, yaw: 0.55, clip: 'idle' },
      { id: 'escarcha', x: 0, z: 0.4, yaw: 0.05, clip: 'idle' },
      { id: 'kometa', x: 2.2, z: -0.5, yaw: -0.5, clip: 'idle' },
    ]);
    this.app.show.setCamera([0, 1.3, 9.2], [0, 1.35, 0], 30, true);
    this.app.show.drift = 0.6;
    music.play('menu');
    this.el.addEventListener('click', () => this.go());
  }
  leave() { this.app.show.drift = 0; }
  private go() { audio.start(); sfxUi('start'); this.app.go(new MainMenu(this.app)); }
  nav() { this.go(); }
}

// ---- main menu
const FEATURED = ['volkan', 'escarcha', 'kometa', 'lumina', 'baluarte', 'glitch', 'marejada', 'prisma', 'torque', 'umbra', 'raiz', 'cadencia', 'nebulo', 'sepia', 'scarabeo', 'espinal', 'morilla', 'abisal', 'azogue', 'truena'];
export class MainMenu extends Screen {
  private list!: FocusList;
  constructor(app: App) { super(app, 'menu'); }
  enter() {
    const D = L();
    const items: [string, string, string, () => void, boolean?][] = [
      ['fight', D.fight, D.fightSub, () => this.app.go(new Select(this.app, this.app.newSession('versus')))],
      ['modes', D.modes, D.modesSub, () => this.app.go(new Modes(this.app))],
      ['online', D.online, D.onlineSub, () => this.app.openOnline()],
      ['capsules', D.capsules, D.capsulesSub, () => this.app.openCapsules(), !this.app.hasMeta],
      ['collection', D.collection, D.collectionSub, () => this.app.openCollection(), !this.app.hasMeta],
      ['replays', D.replays, D.replaysSub, () => this.app.openReplays(), !this.app.hasReplays],
      ['tutorial', D.tutorial, D.tutorialSub, () => this.app.startTutorial()],
      ['settings', D.settings, D.settingsSub, () => this.app.go(new SettingsScreen(this.app))],
    ];
    this.el.innerHTML = `<div class="mm-logo">${logoSVG({ width: 300, tagline: false })}</div>
      <nav class="mm-list">${items.map(([k, a, b, , dis], i) => `<button class="mm-item ${dis ? 'disabled' : ''}" data-k="${k}" style="--i:${i}"><b>${a}</b><span>${b}</span></button>`).join('')}</nav>
      <div class="mm-wallet metal"><i class="coin"></i><b>${profile.coins.toLocaleString()}</b><span>${profile.frags} ✦</span></div>
      <div class="mm-feat"><em></em><b></b></div>
      <div class="hint">${hintBar()}</div>`;
    const els = [...this.el.querySelectorAll<HTMLElement>('.mm-item')];
    this.list = new FocusList(els, (i) => items[i][3]());
    this.list.focus(this.app.menuIndex, true);
    const id = FEATURED[(Math.floor(Date.now() / 60000) + this.app.visits++) % FEATURED.length];
    const c = ROSTER.find((r) => r.id === id)!;
    const owned = c.skins.map((_, k) => k).filter((k) => isOwned(c.id, k));
    const skin = owned[owned.length - 1] ?? 0;
    (this.el.querySelector('.mm-feat em') as HTMLElement).textContent = c.epithet;
    (this.el.querySelector('.mm-feat b') as HTMLElement).textContent = c.name;
    this.app.show.setAccent(c.rim);
    this.app.show.setActors([{ id, skin, x: 1.25, yaw: -0.35, clip: 'idle' }]);
    this.app.show.setCamera([-0.6, 1.25, 6.4], [0.9, 1.05, 0], 30);
    music.play('menu');
  }
  leave() { this.app.menuIndex = this.list.i; }
  nav(e: NavEvent) { if (!this.list.nav(e) && e.act === 'back') this.app.go(new Title(this.app)); }
}

export function hintBar(extra = '') {
  const D = L();
  return `<span><kbd>F</kbd><kbd>Enter</kbd><kbd class="pad">A</kbd> ${D.confirm}</span><span><kbd>G</kbd><kbd>Esc</kbd><kbd class="pad">B</kbd> ${D.back}</span>${extra}`;
}

// ---- character select
export class Select extends Screen {
  private grid!: HTMLElement;
  private cols = 10;
  constructor(app: App, readonly s: Session) { super(app, 'select'); }
  enter() {
    const D = L();
    const s = this.s;
    this.el.innerHTML = `<header class="sel-head"><h1>${D.chooseFighter}</h1><button class="sel-rules metal">${D.rules}: <b class="rr"></b></button></header>
      <div class="sel-grid">${ROSTER.map((c, i) => `<button class="sel-c" data-i="${i}" style="--rim:#${c.rim.toString(16).padStart(6, '0')}">${portraitHTML(c.id)}<em>${String(c.num).padStart(2, '0')}</em><b>${c.name}</b><span class="curs"></span></button>`).join('')}
        <button class="sel-c rnd" data-i="-1"><span class="q">?</span><b>${D.random}</b><span class="curs"></span></button></div>
      <div class="sel-info"></div>
      <div class="sel-slots"></div>
      <div class="sel-ready"><span>${D.ready}</span><small>${D.start}: <kbd>Enter</kbd>/<kbd class="pad">Start</kbd></small></div>
      <div class="hint">${hintBar(`<span><kbd>Q</kbd><kbd>E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd> ${D.skin}</span><span><kbd>H</kbd><kbd class="pad">X</kbd> CPU</span><span><kbd>R</kbd><kbd class="pad">Y</kbd> ${D.rules}</span>`)}</div>`;
    this.grid = this.el.querySelector('.sel-grid')!;
    this.grid.querySelectorAll<HTMLElement>('.sel-c').forEach((b) => {
      b.addEventListener('click', () => {
        const slot = s.slots.find((x) => x.kind === 'hmn' && !x.locked) ?? s.slots.find((x) => x.kind === 'cpu' && !x.locked);
        if (!slot) return;
        slot.cursor = Number(b.dataset.i) < 0 ? ROSTER.length : Number(b.dataset.i);
        this.pick(slot);
      });
      b.addEventListener('pointerenter', () => {
        const slot = s.slots.find((x) => x.kind === 'hmn' && !x.locked && x.src < 0) ?? s.slots.find((x) => x.kind === 'hmn' && !x.locked);
        if (slot && slot.src < 0) { slot.cursor = Number(b.dataset.i) < 0 ? ROSTER.length : Number(b.dataset.i); this.refresh(); }
      });
    });
    (this.el.querySelector('.sel-rules') as HTMLElement).onclick = () => this.app.go(new RulesScreen(this.app, s, this));
    (this.el.querySelector('.sel-ready') as HTMLElement).onclick = () => this.proceed();
    this.app.show.setCamera([0, 1.25, 8.4], [0, 1.15, 0], 30);
    music.play('select');
    this.refresh();
  }
  private slotFor(src: number): Slot | null {
    const s = this.s;
    let slot = s.slots.find((x) => x.kind === 'hmn' && x.src === src);
    if (slot) return slot;
    // a new device joins: take the first empty or the first human slot without a device
    slot = s.slots.find((x) => x.kind === 'hmn' && x.src === -1) ?? s.slots.find((x) => x.kind === 'off');
    if (!slot) return null;
    slot.kind = 'hmn'; slot.src = src; slot.locked = false; slot.id = null;
    sfxUi('join');
    return slot;
  }
  nav(e: NavEvent) {
    const s = this.s;
    if (e.act === 'start' || (e.act === 'ok' && this.allReady() && s.slots.some((x) => x.kind === 'hmn' && x.src === e.src && x.locked))) { if (this.allReady()) { this.proceed(); return; } }
    const slot = this.slotFor(e.src);
    if (!slot) return;
    const n = ROSTER.length + 1;
    if (e.act === 'back') {
      if (slot.locked) { slot.locked = false; sfxUi('back'); }
      else if (s.slots.every((x) => !x.locked)) { sfxUi('back'); this.app.go(new MainMenu(this.app)); return; }
      else { const cpu = [...s.slots].reverse().find((x) => x.kind === 'cpu' && x.locked); if (cpu) { cpu.locked = false; sfxUi('back'); } }
    } else if (e.act === 'alt') {
      // add / cycle a CPU slot
      const cpu = s.slots.find((x) => x.kind === 'off');
      if (cpu) { cpu.kind = 'cpu'; cpu.id = ROSTER[(s.slots.indexOf(cpu) * 7 + 3) % ROSTER.length].id; cpu.locked = true; sfxUi('join'); }
      else { const last = [...s.slots].reverse().find((x) => x.kind === 'cpu'); if (last) { last.kind = 'off'; last.id = null; last.locked = false; sfxUi('back'); } }
    } else if (e.act === 'alt2') { this.app.go(new RulesScreen(this.app, s, this)); return; }
    else if (slot.locked) {
      if (e.act === 'l' || e.act === 'r' || e.act === 'left' || e.act === 'right') this.cycleSkin(slot, e.act === 'l' || e.act === 'left' ? -1 : 1);
    } else {
      const c = slot.cursor, cols = this.cols;
      if (e.act === 'left') slot.cursor = (c + n - 1) % n;
      else if (e.act === 'right') slot.cursor = (c + 1) % n;
      else if (e.act === 'up') slot.cursor = c - cols >= 0 ? c - cols : Math.min(n - 1, c + cols * 2);
      else if (e.act === 'down') slot.cursor = c + cols < n ? c + cols : c % cols;
      else if (e.act === 'ok') { this.pick(slot); return; }
      else if (e.act === 'l' || e.act === 'r') { /* no-op until locked */ }
      sfxUi('tick');
    }
    this.refresh();
  }
  private cycleSkin(slot: Slot, d: number) {
    const c = ROSTER.find((r) => r.id === slot.id);
    if (!c) return;
    const owned = c.skins.map((_, k) => k).filter((k) => isOwned(c.id, k) || slot.kind === 'cpu');
    const at = owned.indexOf(slot.skin);
    slot.skin = owned[(at + d + owned.length) % owned.length] ?? 0;
    sfxUi('tick');
    this.refresh();
  }
  private pick(slot: Slot) {
    let i = slot.cursor;
    if (i >= ROSTER.length) i = Math.floor(Math.random() * ROSTER.length);
    slot.id = ROSTER[i].id;
    // the same fighter twice gets a different default skin
    const taken = this.s.slots.filter((x) => x !== slot && x.id === slot.id).map((x) => x.skin);
    const owned = ROSTER[i].skins.map((_, k) => k).filter((k) => isOwned(ROSTER[i].id, k));
    slot.skin = owned.find((k) => !taken.includes(k)) ?? 0;
    slot.locked = true;
    sfxUi('lock');
    this.flash(i);
    this.refresh();
  }
  private flash(i: number) { const b = this.grid.children[i] as HTMLElement; b.classList.remove('picked'); void b.offsetWidth; b.classList.add('picked'); }
  private allReady() {
    const act = this.s.slots.filter((x) => x.kind !== 'off');
    return act.length >= (this.s.mode === 'training' ? 1 : 2) && act.every((x) => x.locked && x.id) && act.some((x) => x.kind === 'hmn');
  }
  private proceed() {
    if (!this.allReady()) { sfxUi('deny'); return; }
    sfxUi('start');
    this.app.go(new StagePick(this.app, this.s));
  }
  refresh() {
    const s = this.s, D = L(), cols = playerColors();
    // cursors on the grid
    this.grid.querySelectorAll<HTMLElement>('.sel-c').forEach((b, gi) => {
      const here = s.slots.map((x, k) => [x, k] as const).filter(([x]) => x.kind === 'hmn' && !x.locked && x.cursor === gi);
      (b.querySelector('.curs') as HTMLElement).innerHTML = here.map(([, k]) => `<i style="--pc:${cols[k]}">${k + 1}P</i>`).join('');
      b.classList.toggle('hot', here.length > 0);
      const chosen = s.slots.map((x, k) => [x, k] as const).filter(([x]) => x.locked && x.id === ROSTER[gi]?.id);
      b.style.setProperty('--chosen', chosen.length ? cols[chosen[0][1]] : 'transparent');
      b.classList.toggle('chosen', chosen.length > 0);
    });
    // slots
    const slotsEl = this.el.querySelector('.sel-slots') as HTMLElement;
    slotsEl.innerHTML = s.slots.map((x, k) => {
      const c = x.id ? ROSTER.find((r) => r.id === x.id) : x.kind === 'hmn' && x.cursor < ROSTER.length ? ROSTER[x.cursor] : null;
      const sk = c?.skins[x.skin];
      const kindTxt = x.kind === 'hmn' ? `${k + 1}P` : x.kind === 'cpu' ? 'CPU' : '—';
      const teamC = ['#ff4a3d', '#3d8bff', '#3ddc6a', '#ffc531'][x.team];
      return `<div class="slot ${x.kind} ${x.locked ? 'locked' : ''}" style="--pc:${s.rules.teams ? teamC : cols[k]}" data-k="${k}">
        <div class="sl-pt">${c ? portraitHTML(c.id, x.skin) : ''}</div>
        <button class="sl-kind">${kindTxt}</button>
        <div class="sl-name">${c ? c.name : x.kind === 'off' ? D.addCpu : D.pressToJoin}</div>
        ${c && x.locked ? `<div class="sl-skin r-${sk?.rarity}"><button class="sk-l">◀</button><span>${sk?.name ?? ''}</span><button class="sk-r">▶</button></div>` : '<div class="sl-skin"></div>'}
        ${x.kind === 'cpu' ? `<div class="sl-lvl"><button class="lv-l">−</button><span>${D.level} ${x.level}</span><button class="lv-r">+</button></div>` : ''}
        ${s.rules.teams && x.kind !== 'off' ? `<button class="sl-team">${D.team} ${'ABCD'[x.team]}</button>` : ''}
      </div>`;
    }).join('');
    slotsEl.querySelectorAll<HTMLElement>('.slot').forEach((el) => {
      const k = Number(el.dataset.k), x = s.slots[k];
      (el.querySelector('.sl-kind') as HTMLElement).onclick = () => {
        x.kind = x.kind === 'off' ? 'cpu' : x.kind === 'cpu' ? 'hmn' : 'off';
        if (x.kind === 'cpu') { x.id = x.id ?? ROSTER[(k * 7 + 3) % ROSTER.length].id; x.locked = true; }
        if (x.kind === 'hmn') { x.locked = false; x.src = -1; }
        if (x.kind === 'off') { x.id = null; x.locked = false; }
        sfxUi('tick'); this.refresh();
      };
      el.querySelector('.sk-l')?.addEventListener('click', () => this.cycleSkin(x, -1));
      el.querySelector('.sk-r')?.addEventListener('click', () => this.cycleSkin(x, 1));
      el.querySelector('.lv-l')?.addEventListener('click', () => { x.level = Math.max(1, x.level - 1); sfxUi('tick'); this.refresh(); });
      el.querySelector('.lv-r')?.addEventListener('click', () => { x.level = Math.min(9, x.level + 1); sfxUi('tick'); this.refresh(); });
      el.querySelector('.sl-team')?.addEventListener('click', () => { x.team = (x.team + 1) % 4; sfxUi('tick'); this.refresh(); });
      (el.querySelector('.sl-name') as HTMLElement).onclick = () => { if (x.kind === 'cpu') { x.locked = false; x.kind = 'cpu'; const i = (ROSTER.findIndex((r) => r.id === x.id) + 1) % ROSTER.length; x.id = ROSTER[i].id; x.skin = 0; x.locked = true; sfxUi('tick'); this.refresh(); } };
    });
    (this.el.querySelector('.rr') as HTMLElement).textContent = rulesSummary(s);
    this.el.classList.toggle('ready', this.allReady());
    // info panel + 3D actors of the active (non-off) slots
    const focus = s.slots.find((x) => x.kind === 'hmn' && !x.locked) ?? s.slots[0];
    const fc = focus.id && focus.locked ? ROSTER.find((r) => r.id === focus.id) : ROSTER[Math.min(ROSTER.length - 1, focus.cursor)];
    const info = this.el.querySelector('.sel-info') as HTMLElement;
    if (fc && focus.cursor < ROSTER.length || focus.locked) {
      const c = fc!;
      info.innerHTML = `<em>${c.epithet}</em><h2>${c.name}</h2><p class="arch">${c.archetype} · ${c.weightClass.toUpperCase()}</p>
        <div class="stats">${Object.entries(c.ratings).map(([kk, v]) => `<div><span>${statLabel(kk)}</span><b><i style="width:${v * 10}%"></i></b></div>`).join('')}</div>
        <p class="pas"><b>${c.passive.name}</b> ${c.passive.desc}</p>`;
      this.app.show.setAccent(c.rim);
    } else info.innerHTML = '';
    const actors: (ActorSpec | null)[] = [];
    const act = s.slots.map((x) => (x.kind === 'off' ? null : x.id ?? (x.kind === 'hmn' && x.cursor < ROSTER.length ? ROSTER[x.cursor].id : null)));
    const shown = act.map((id, k) => (id ? { id, k } : null)).filter(Boolean) as { id: string; k: number }[];
    shown.forEach((a, j) => {
      // 3–4 fighters: tighter line shifted right so the left info panel stays clear
      const n = shown.length, x = (j - (n - 1) / 2) * (n > 2 ? 1.55 : 2.6) + (n > 2 ? 0.95 : 0);
      actors[a.k] = { id: a.id, skin: s.slots[a.k].skin, x, z: -Math.abs(x) * 0.15, yaw: -x * 0.12 + (j % 2 ? -0.25 : 0.25), clip: s.slots[a.k].locked ? 'victory' : 'idle', mood: s.slots[a.k].locked ? 'victory' : 'normal' };
    });
    this.app.show.setActors(actors);
    const n = Math.max(1, shown.length);
    this.app.show.setCamera([0, 1.55, n > 2 ? 11.6 : 10.4], [0, 1.45, 0], 30);
  }
}

function statLabel(k: string) {
  const es: Record<string, string> = { power: 'Poder', speed: 'Velocidad', defense: 'Defensa', range: 'Alcance', recovery: 'Recuperación', difficulty: 'Dificultad' };
  const en: Record<string, string> = { power: 'Power', speed: 'Speed', defense: 'Defense', range: 'Range', recovery: 'Recovery', difficulty: 'Difficulty' };
  return (settings.lang === 'en' ? en : es)[k] ?? k;
}
export function rulesSummary(s: Session) {
  const D = L();
  const r = s.rules;
  const items = [D.none, D.low, D.mid, D.high][r.items];
  return `${r.stocks > 0 ? `${r.stocks} ${D.stocks.toLowerCase()}` : D.infinite} · ${r.time > 0 ? `${r.time} ${D.minutes}` : '∞'} · ${D.items}: ${items}${r.teams ? ` · ${D.teams}` : ''}`;
}

// ---- rules
class RulesScreen extends Screen {
  private list!: FocusList;
  constructor(app: App, readonly s: Session, readonly back: Screen) { super(app, 'opts'); }
  enter() { this.render(); }
  private rows(): [string, () => string, (d: number) => void][] {
    const r = this.s.rules, D = L();
    const yn = (b: boolean) => (b ? D.on : D.offv);
    return [
      [D.stocks, () => (r.stocks ? String(r.stocks) : D.infinite), (d) => { r.stocks = (r.stocks + d + 10) % 10; }],
      [D.time, () => (r.time ? `${r.time} ${D.minutes}` : '∞'), (d) => { const v = [0, 2, 3, 4, 5, 7, 9]; r.time = v[(v.indexOf(r.time) + d + v.length) % v.length]; }],
      [D.items, () => [D.none, D.low, D.mid, D.high][r.items], (d) => { r.items = (r.items + d + 4) % 4; }],
      [D.events, () => yn(r.events), () => { r.events = !r.events; }],
      [D.teams, () => yn(r.teams), () => { r.teams = !r.teams; }],
      [D.ff, () => yn(r.ff), () => { r.ff = !r.ff; }],
    ];
  }
  private render() {
    const D = L();
    const rows = this.rows();
    this.el.innerHTML = `<div class="opt-panel metal"><h1>${D.rules}</h1>${rows.map(([k, v], i) => `<div class="opt" data-i="${i}"><span>${k}</span><button class="o-l">◀</button><b>${v()}</b><button class="o-r">▶</button></div>`).join('')}
      <button class="opt done">${D.confirm}</button></div><div class="hint">${hintBar()}</div>`;
    const els = [...this.el.querySelectorAll<HTMLElement>('.opt')];
    const at = this.list?.i ?? 0;
    this.list = new FocusList(els, (i) => { if (i === rows.length) this.app.go(this.back); else { rows[i][2](1); this.render(); } });
    this.list.focus(at, true);
    els.forEach((el, i) => {
      el.querySelector('.o-l')?.addEventListener('click', (e) => { e.stopPropagation(); rows[i][2](-1); sfxUi('tick'); this.render(); });
      el.querySelector('.o-r')?.addEventListener('click', (e) => { e.stopPropagation(); rows[i][2](1); sfxUi('tick'); this.render(); });
    });
  }
  nav(e: NavEvent) {
    const rows = this.rows();
    if ((e.act === 'left' || e.act === 'right') && this.list.i < rows.length) { rows[this.list.i][2](e.act === 'left' ? -1 : 1); sfxUi('tick'); this.render(); return; }
    if (e.act === 'back') { sfxUi('back'); this.app.go(this.back); return; }
    this.list.nav(e);
  }
}

// ---- stage select
export class StagePick extends Screen {
  private list!: FocusList;
  constructor(app: App, readonly s: Session) { super(app, 'stage'); }
  enter() {
    const D = L();
    const ids = STAGES.map((s) => s.id);
    this.el.innerHTML = `<header class="sel-head"><h1>${D.chooseStage}</h1><button class="st-tour metal ${this.s.tournament ? 'on' : ''}"><b>${D.tournament}</b><span>${D.tournamentSub}</span></button></header>
      <div class="st-grid">${ids.map((id, i) => `<button class="st-c" data-id="${id}" style="--acc:#${STAGE_ACCENT[id].toString(16).padStart(6, '0')};--i:${i}">${genArt(`stage_${id}`) ? `<img src="${genArt(`stage_${id}`)}" alt="">` : ''}<b>${STAGES[i].name}</b></button>`).join('')}
        <button class="st-c rnd" data-id="?"><span class="q">?</span><b>${D.random}</b></button></div>
      <div class="st-prev"><div class="st-img"></div><div class="st-txt"><em></em><h2></h2><p></p></div></div>
      <div class="hint">${hintBar(`<span><kbd>H</kbd><kbd class="pad">X</kbd> ${D.tournament}</span>`)}</div>`;
    const els = [...this.el.querySelectorAll<HTMLElement>('.st-c')];
    const start = Math.max(0, ids.indexOf(this.s.stage));
    this.list = new FocusList(els, (i) => {
      const id = els[i].dataset.id!;
      this.s.stage = id === '?' ? ids[Math.floor(Math.random() * ids.length)] : id;
      this.app.go(new Versus(this.app, this.s));
    }, 'h', (i) => {
      const id = els[i].dataset.id!;
      this.app.show.setAccent(id === '?' ? 0xffffff : STAGE_ACCENT[id]);
      const st = STAGES.find((x) => x.id === id);
      const img = this.el.querySelector('.st-img') as HTMLElement;
      img.style.backgroundImage = st ? `url(${genArt(`stage_${id}`) ?? ''})` : '';
      img.classList.toggle('rnd', !st);
      (this.el.querySelector('.st-txt em') as HTMLElement).textContent = st ? `${st.plats.length} ${D.platforms}` : '';
      (this.el.querySelector('.st-txt h2') as HTMLElement).textContent = st ? st.name : D.random;
      const ev = EVENTS[id];
      (this.el.querySelector('.st-txt p') as HTMLElement).textContent = ev ? `${D.events}: ${ev.map((e) => e.name.replace(/[¡!]/g, '')).join(' · ')}` : '';
      const prev = this.el.querySelector('.st-prev') as HTMLElement;
      prev.classList.remove('swap'); void prev.offsetWidth; prev.classList.add('swap');
    });
    this.list.focus(start, true);
    (this.el.querySelector('.st-tour') as HTMLElement).onclick = () => this.toggleTour();
    this.app.show.setActors([]);
    this.app.show.setCamera([0, 2.2, 10], [0, 1.6, 0], 34);
  }
  private toggleTour() { this.s.tournament = !this.s.tournament; sfxUi('tick'); this.el.querySelector('.st-tour')!.classList.toggle('on', this.s.tournament); }
  nav(e: NavEvent) {
    if (e.act === 'back') { sfxUi('back'); this.app.go(new Select(this.app, this.s)); return; }
    if (e.act === 'alt') { this.toggleTour(); return; }
    if (e.act === 'up' || e.act === 'down') { this.list.focus(this.list.i + (e.act === 'up' ? -6 : 6)); return; }
    this.list.nav(e);
  }
}

// ---- VS splash (also loads the match)
export class Versus extends Screen {
  constructor(app: App, readonly s: Session) { super(app, 'versus'); }
  enter() {
    const s = this.s;
    const act = s.slots.filter((x) => x.kind !== 'off' && x.id);
    const cols = playerColors();
    const stage = STAGES.find((x) => x.id === s.stage)!;
    this.el.innerHTML = `<div class="vs-side l"></div><div class="vs-side r"></div>
      <div class="vs-names">${act.map((x, i) => { const c = ROSTER.find((r) => r.id === x.id)!; const k = s.slots.indexOf(x); return `<div class="vs-n" style="--pc:${cols[k]};--i:${i}"><em>${x.kind === 'cpu' ? `CPU ${x.level}` : `${k + 1}P`}</em><b>${c.name}</b><span>${c.epithet}</span></div>`; }).join('<div class="vs-x">VS</div>')}</div>
      <div class="vs-stage">${stage.name}${s.tournament ? ` · ${L().tournament}` : ''}</div>
      <div class="vs-load"><i></i></div>`;
    const actors: ActorSpec[] = act.map((x, i) => {
      const n = act.length, xx = (i - (n - 1) / 2) * (n > 2 ? 1.8 : 3.0);
      return { id: x.id!, skin: x.skin, x: xx, yaw: xx < 0 ? 0.75 : -0.75, clip: 'idle', mood: 'anger' };
    });
    this.app.show.setActors(actors);
    this.app.show.setAccent(STAGE_ACCENT[s.stage] ?? 0xff6a1a);
    this.app.show.setCamera([0, 1.2, act.length > 2 ? 9.5 : 7.8], [0, 1.2, 0], 30);
    sfxUi('versus');
    const bar = this.el.querySelector('.vs-load i') as HTMLElement;
    const t0 = performance.now();
    void this.app.prepareMatch(s, (p) => { bar.style.width = `${Math.round(p * 100)}%`; }).then(async (m) => {
      const wait = Math.max(0, 2300 - (performance.now() - t0));
      await new Promise((r) => setTimeout(r, wait));
      this.app.runMatch(m);
    });
  }
  nav() { /* no skipping while loading */ }
}

// ---- modes
class Modes extends Screen {
  private list!: FocusList;
  constructor(app: App) { super(app, 'menu modes'); }
  enter() {
    const D = L();
    const items: [string, string, () => void, boolean?][] = [
      [D.training, D.trainingSub, () => this.app.go(new Select(this.app, this.app.newSession('training')))],
      [D.tourney, D.tourneySub, () => this.app.openMode('tourney'), !this.app.hasMeta],
      [D.survival, D.survivalSub, () => this.app.openMode('survival'), !this.app.hasMeta],
      [D.missions, D.missionsSub, () => this.app.openMode('missions'), !this.app.hasMeta],
    ];
    this.el.innerHTML = `<h1 class="scr-title">${D.modes}</h1><nav class="mm-list">${items.map(([a, b, , dis], i) => `<button class="mm-item ${dis ? 'disabled' : ''}" style="--i:${i}"><b>${a}</b><span>${b}</span></button>`).join('')}</nav><div class="hint">${hintBar()}</div>`;
    this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.mm-item')], (i) => items[i][2]());
    this.app.show.setActors([{ id: 'baluarte', x: 1.3, yaw: -0.4, clip: 'idle' }]);
    this.app.show.setAccent(0xffb02e);
    this.app.show.setCamera([-0.6, 1.25, 6.6], [0.9, 1.05, 0], 30);
  }
  nav(e: NavEvent) { if (!this.list.nav(e) && e.act === 'back') { sfxUi('back'); this.app.go(new MainMenu(this.app)); } }
}

// ---- settings
export class SettingsScreen extends Screen {
  private list!: FocusList;
  private tab = 0;
  constructor(app: App, readonly back?: Screen) { super(app, 'opts settings'); }
  enter() { this.render(); this.app.show.setActors([]); this.app.show.setAccent(0x7aa0ff); }
  private rows(): [string, () => string, (d: number) => void][] {
    const D = L(), st = settings, au = audio.settings;
    const yn = (b: boolean) => (b ? D.on : D.offv);
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const vol = (k: keyof typeof au) => (d: number) => { au[k] = Math.round(Math.min(1, Math.max(0, au[k] + d * 0.1)) * 10) / 10; audio.save(); sfxUi('tick'); };
    const qs = ['auto', 'baja', 'media', 'alta', 'ultra'] as const;
    const qn = { auto: D.auto, baja: D.qLow, media: D.qMid, alta: D.qHigh, ultra: D.qUltra };
    const tabs: [string, () => string, (d: number) => void][][] = [
      [
        [D.language, () => (st.lang === 'es' ? 'Español' : 'English'), () => { st.lang = st.lang === 'es' ? 'en' : 'es'; }],
        [D.tapJump, () => yn(this.app.input.prefs.tapJump), () => { this.app.input.prefs.tapJump = !this.app.input.prefs.tapJump; this.app.saveControls(); }],
        [D.touch, () => ({ auto: D.auto, on: D.on, off: D.offv }[st.touch]), (d) => { const v = ['auto', 'on', 'off'] as const; st.touch = v[(v.indexOf(st.touch) + d + 3) % 3]; }],
        [D.showFps, () => yn(st.showFps), () => { st.showFps = !st.showFps; }],
      ],
      [
        [D.quality, () => qn[st.quality], (d) => { st.quality = qs[(qs.indexOf(st.quality) + d + qs.length) % qs.length]; }],
      ],
      [
        [D.master, () => pct(au.master), vol('master')],
        [D.music, () => pct(au.music), vol('music')],
        [D.sfx, () => pct(au.sfx), vol('sfx')],
        [D.voice, () => pct(au.voice), vol('voice')],
      ],
      [
        [D.shake, () => pct(st.shake), (d) => { st.shake = Math.round(Math.min(1, Math.max(0, st.shake + d * 0.25)) * 100) / 100; }],
        [D.flashes, () => (st.reduceFlash ? D.reduce : D.normal), () => { st.reduceFlash = !st.reduceFlash; }],
        [D.contrast, () => yn(st.contrast), () => { st.contrast = !st.contrast; }],
        [D.colorblind, () => yn(st.colorblind), () => { st.colorblind = !st.colorblind; }],
        [D.bigText, () => yn(st.bigText), () => { st.bigText = !st.bigText; }],
      ],
    ];
    return tabs[this.tab];
  }
  private render() {
    const D = L();
    const tabs = [D.gameplay, D.graphics, D.audio, D.access, D.controls];
    const rows = this.tab < 4 ? this.rows() : [];
    this.el.innerHTML = `<div class="opt-panel metal wide"><h1>${D.settings}</h1><div class="tabs">${tabs.map((x, i) => `<button class="tab ${i === this.tab ? 'on' : ''}" data-t="${i}">${x}</button>`).join('')}</div>
      ${this.tab < 4 ? rows.map(([k, v], i) => `<div class="opt" data-i="${i}"><span>${k}</span><button class="o-l">◀</button><b>${v()}</b><button class="o-r">▶</button></div>`).join('') : controlsHTML()}
      <button class="opt done">${D.back}</button></div><div class="hint">${hintBar(`<span><kbd>Q</kbd><kbd>E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd> ⇆</span>`)}</div>`;
    this.el.querySelectorAll<HTMLElement>('.tab').forEach((b) => (b.onclick = () => { this.tab = Number(b.dataset.t); sfxUi('tick'); this.render(); }));
    const els = [...this.el.querySelectorAll<HTMLElement>('.opt')];
    const at = Math.min(this.list?.i ?? 0, els.length - 1);
    this.list = new FocusList(els, (i) => { if (i === rows.length) this.close(); else { rows[i][2](1); this.commit(); } });
    this.list.focus(at, true);
    els.forEach((el, i) => {
      el.querySelector('.o-l')?.addEventListener('click', (e) => { e.stopPropagation(); rows[i][2](-1); this.commit(); });
      el.querySelector('.o-r')?.addEventListener('click', (e) => { e.stopPropagation(); rows[i][2](1); this.commit(); });
    });
  }
  private commit() { saveSettings(); sfxUi('tick'); this.render(); }
  private close() { sfxUi('back'); this.app.go(this.back ?? new MainMenu(this.app)); }
  nav(e: NavEvent) {
    const rows = this.tab < 4 ? this.rows() : [];
    if (e.act === 'l' || e.act === 'r') { this.tab = (this.tab + (e.act === 'l' ? 4 : 1)) % 5; this.list.i = 0; sfxUi('tick'); this.render(); return; }
    if ((e.act === 'left' || e.act === 'right') && this.list.i < rows.length) { rows[this.list.i][2](e.act === 'left' ? -1 : 1); this.commit(); return; }
    if (e.act === 'back') { this.close(); return; }
    this.list.nav(e);
  }
}

export function controlsHTML() {
  const es = settings.lang !== 'en';
  const rows: [string, string, string, string][] = [
    [es ? 'Mover' : 'Move', 'W A S D', '← ↑ → ↓', es ? 'Stick izq. / cruceta' : 'Left stick / d-pad'],
    [es ? 'Saltar' : 'Jump', 'Espacio', 'Ctrl dcho / 0', 'A / Y'],
    [es ? 'Ataque' : 'Attack', 'F', 'K / 1', 'X'],
    [es ? 'Especial' : 'Special', 'G', 'L / 2', 'B'],
    [es ? 'Ataque fuerte' : 'Strong attack', 'V', 'I / 5', es ? 'Stick dcho.' : 'Right stick'],
    [es ? 'Escudo / esquivar' : 'Shield / dodge', 'H', 'Ñ / 3', 'LT / RT'],
    [es ? 'Agarre' : 'Grab', 'R', 'O / .', 'LB / RB'],
    [es ? 'Súper' : 'Super', 'T', 'P / 4', 'X + B'],
    [es ? 'Burla' : 'Taunt', 'Y', 'U', 'Select'],
    [es ? 'Pausa' : 'Pause', 'Esc', 'Enter', 'Start'],
  ];
  return `<table class="ctl"><tr><th></th><th>${es ? 'Teclado J1' : 'Keyboard P1'}</th><th>${es ? 'Teclado J2' : 'Keyboard P2'}</th><th>${es ? 'Mando' : 'Gamepad'}</th></tr>${rows.map((r) => `<tr><td>${r[0]}</td><td><kbd>${r[1]}</kbd></td><td><kbd>${r[2]}</kbd></td><td><kbd class="pad">${r[3]}</kbd></td></tr>`).join('')}</table>`;
}

// ------------------------------------------------------------------ app
export class App {
  readonly root: HTMLElement;
  readonly show: Showcase;
  readonly layer = document.createElement('div');
  current: Screen | null = null;
  menuIndex = 0;
  visits = 0;
  hasMeta = false;
  hasReplays = false;
  input!: import('../input/InputManager.ts').InputManager;
  private veil = document.createElement('div');
  private busy = false;
  /** hooks filled in by Match.ts / meta screens */
  prepareMatch!: (s: Session, progress: (p: number) => void) => Promise<unknown>;
  runMatch!: (m: unknown) => void;
  startTutorial!: () => void;
  openOnline: () => void = () => { /* F10 */ };
  openCapsules: () => void = () => { /* F9 */ };
  openCollection: () => void = () => { /* F9 */ };
  openReplays: () => void = () => { /* F11 */ };
  openMode: (m: string) => void = () => { /* F9 */ };
  saveControls: () => void = () => { /* set by main */ };
  lastSession: Session | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    applyDocument();
    root.innerHTML = '<canvas class="bg3d"></canvas>';
    const canvas = root.querySelector('canvas') as HTMLCanvasElement;
    this.show = new Showcase(canvas, autoQuality());
    this.layer.className = 'ui-layer';
    this.veil.className = 'veil';
    root.append(this.layer, this.veil);
    nav.on((e) => { if (!this.busy) this.current?.nav(e); });
    (window as unknown as { __app: App }).__app = this;
  }

  newSession(mode: Mode): Session {
    const prev = this.lastSession;
    const slots = prev && mode === prev.mode ? prev.slots.map((x) => ({ ...x, locked: x.kind === 'cpu' })) : [newSlot(0, 'hmn'), newSlot(1, mode === 'training' ? 'cpu' : 'cpu'), newSlot(2, 'off'), newSlot(3, 'off')];
    if (!prev || mode !== prev.mode) {
      slots[1].id = 'baluarte'; slots[1].locked = true; slots[1].level = mode === 'training' ? 0 as unknown as number : 5;
      if (mode === 'training') slots[1].level = 1;
    }
    const s: Session = { mode, slots, rules: prev?.rules ?? { stocks: 3, time: 0, items: 1, events: true, teams: false, ff: false }, stage: prev?.stage ?? 'forja', tournament: prev?.tournament ?? false };
    if (mode === 'training') s.rules = { ...s.rules, stocks: 0, time: 0, items: 0 };
    this.lastSession = s;
    return s;
  }

  start(first?: Screen) { this.go(first ?? new Title(this), true); }

  /** deep links for QA and captures: ?screen=menu|select|stage|versus|settings|modes|… */
  async screenFromUrl(q: URLSearchParams): Promise<Screen | undefined> {
    const sc = q.get('screen');
    if (!sc) return undefined;
    const s = this.newSession((q.get('mode') as Mode) ?? 'versus');
    const ids = [q.get('p1'), q.get('p2'), q.get('p3'), q.get('p4')];
    ids.forEach((id, i) => {
      if (!id) return;
      const x = s.slots[i];
      x.kind = q.has(`cpu${i + 1}`) ? 'cpu' : i === 0 || q.has(`hmn${i + 1}`) ? 'hmn' : 'cpu';
      x.id = id; x.locked = true; x.skin = Number(q.get(`skin${i + 1}`) ?? 0); x.level = Number(q.get(`cpu${i + 1}`) ?? 5); x.src = x.kind === 'hmn' ? (i === 0 && isTouchDevice() ? -1 : i) : -1;
    });
    if (q.get('stage')) s.stage = q.get('stage')!;
    if (q.has('items')) s.rules.items = Number(q.get('items'));
    if (q.has('stocks')) s.rules.stocks = Number(q.get('stocks'));
    if (q.has('time')) s.rules.time = Number(q.get('time'));
    switch (sc) {
      case 'menu': return new MainMenu(this);
      case 'select': { if (q.has('open')) s.slots.forEach((x) => { if (x.kind === 'hmn') x.locked = false; }); return new Select(this, s); }
      case 'stage': return new StagePick(this, s);
      case 'versus': return new Versus(this, s);
      case 'settings': return new SettingsScreen(this);
      case 'modes': return new Modes(this);
      default: return this.extraScreens[sc]?.(s, q);
    }
  }
  /** screens registered by other modules (meta, online, replays) */
  extraScreens: Record<string, (s: Session, q: URLSearchParams) => Screen> = {};

  /** swap screens with a diagonal wipe */
  go(next: Screen, instant = false) {
    if (this.busy) return;
    const prev = this.current;
    const swap = () => {
      prev?.leave();
      prev?.el.remove();
      this.current = next;
      this.layer.appendChild(next.el);
      this.show.paused = !next.showcase;
      (this.show.renderer.domElement as HTMLElement).style.visibility = next.showcase ? 'visible' : 'hidden';
      next.enter();
      requestAnimationFrame(() => next.el.classList.add('in'));
    };
    if (instant || !prev) { swap(); return; }
    this.busy = true;
    this.veil.classList.remove('out'); this.veil.classList.add('on');
    setTimeout(() => { swap(); this.veil.classList.add('out'); setTimeout(() => { this.veil.classList.remove('on', 'out'); this.busy = false; }, 260); }, 230);
  }

  /** render missing portraits in the background (first run), refreshing the current screen */
  async warmPortraits() {
    for (const c of ROSTER) {
      if (getPortrait(c.id, 0)) continue;
      try { putPortrait(c.id, 0, await this.show.portrait(c.id, 0)); } catch { /* ignore */ }
      const sel = this.current as unknown as { refresh?: () => void; el: HTMLElement };
      sel.el.querySelectorAll<HTMLElement>(`.sel-c[data-i="${ROSTER.indexOf(c)}"] .pt`).forEach((el) => { el.outerHTML = portraitHTML(c.id); });
    }
  }
}
