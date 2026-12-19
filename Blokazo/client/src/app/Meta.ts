// Meta-game screens: Capsules (gacha, skins only, no real money), Collection (skins, fragments,
// crafting), Tournament ladder, Survival and Daily missions.
import { ROSTER } from '@shared/characters/index.ts';
import { STAGES } from '@shared/sim/stage.ts';
import { pull, craft, RATES, PITY, COST_ONE, COST_TEN, FRAG_PRICE, RARITIES, type PullResult } from '@shared/meta/gacha.ts';
import type { Rarity } from '@shared/characters/types.ts';
import { App, Screen, FocusList, MainMenu, Versus, hintBar, newSlot, type Session } from './App.ts';
import { profile, saveProfile, isOwned, todaysMissions, addCoins } from './profile.ts';
import { L } from '../ui/i18n.ts';
import { settings } from '../ui/settings.ts';
import { portraitHTML } from '../ui/portraits.ts';
import type { NavEvent } from '../ui/nav.ts';
import { music } from '../audio/music.ts';
import { sfxUi } from './uisfx.ts';
import './meta.css';

const RCOL: Record<Rarity, string> = { comun: '#a8adb5', raro: '#4aa8ff', epico: '#b45cff', legendario: '#ffb020', mitico: '#ff3d5a' };
const RHEX: Record<Rarity, number> = { comun: 0xa8adb5, raro: 0x4aa8ff, epico: 0xb45cff, legendario: 0xffb020, mitico: 0xff3d5a };
const en = () => settings.lang === 'en';
const rname = (r: Rarity) => L().rarity[r];

export function installMeta(app: App) {
  app.hasMeta = true;
  app.openCapsules = () => app.go(new Capsules(app));
  app.openCollection = () => app.go(new Collection(app));
  app.openMode = (m) => {
    if (m === 'tourney') app.go(new Ladder(app, newLadder()));
    else if (m === 'survival') startSurvival(app, 1);
    else if (m === 'missions') app.go(new Missions(app));
  };
  app.extraScreens.capsules = () => new Capsules(app);
  app.extraScreens.collection = (_s, q) => new Collection(app, q.get('c') ?? undefined);
  app.extraScreens.missions = () => new Missions(app);
  app.extraScreens.tourney = () => new Ladder(app, newLadder());
}

function wallet() { return `<div class="mm-wallet metal"><i class="coin"></i><b>${profile.coins.toLocaleString()}</b><span>${profile.frags} ✦</span></div>`; }

// ================================================================ capsules
class Capsules extends Screen {
  private list!: FocusList;
  private busy = false;
  private queue: PullResult[] = [];
  private all: PullResult[] = [];
  constructor(app: App) { super(app, 'caps'); }
  enter() { this.render(); music.play('select'); this.app.show.setActors([]); this.app.show.setAccent(0x9a6aff); this.app.show.setCamera([0, 1.4, 7.6], [0, 1.25, 0], 30); }
  private render() {
    const D = L();
    const left = PITY - profile.pity;
    this.el.innerHTML = `<h1 class="scr-title">${D.capsules}</h1>${wallet()}
      <div class="cap-machine"><div class="cap-orb"><i></i><b></b></div><div class="cap-base"></div></div>
      <div class="cap-info metal"><h3>${en() ? 'Rates' : 'Probabilidades'}</h3>
        ${RARITIES.map((r) => `<div class="cr" style="--rc:${RCOL[r]}"><i></i><span>${rname(r)}</span><b>${(RATES[r] * 100).toFixed(r === 'mitico' ? 1 : r === 'legendario' ? 1 : 0)}%</b></div>`).join('')}
        <p>${en() ? 'Ten capsules: at least one Epic guaranteed.' : 'Diez cápsulas: al menos un Épico garantizado.'}</p>
        <p>${en() ? `Legendary guaranteed in <b>${left}</b> capsules.` : `Legendario garantizado en <b>${left}</b> cápsulas.`}</p>
        <p>${en() ? 'Duplicates turn into ✦ fragments.' : 'Los duplicados se convierten en fragmentos ✦.'}</p>
        <p class="nomoney">${en() ? 'Cosmetic only · earned by playing · no real money' : 'Solo estético · se gana jugando · sin dinero real'}</p></div>
      <nav class="cap-btns"><button class="btn cb ${profile.coins < COST_ONE ? 'disabled' : ''}">${en() ? 'Open 1' : 'Abrir 1'} · <i class="coin"></i>${COST_ONE}</button>
        <button class="btn cb ${profile.coins < COST_TEN ? 'disabled' : ''}">${en() ? 'Open 10' : 'Abrir 10'} · <i class="coin"></i>${COST_TEN}</button></nav>
      <div class="cap-reveal"></div>
      <div class="hint">${hintBar()}</div>`;
    this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.cb')], (i) => this.open(i === 0 ? 1 : 10), 'h');
  }
  private open(n: 1 | 10) {
    if (this.busy) return;
    const cost = n === 1 ? COST_ONE : COST_TEN;
    if (profile.coins < cost) { sfxUi('deny'); return; }
    profile.coins -= cost;
    const res = pull(profile, n);
    for (const r of res) profile.history.unshift({ at: Date.now(), rarity: r.rarity, skin: r.skin });
    profile.history.length = Math.min(profile.history.length, 60);
    saveProfile();
    this.all = res; this.queue = [...res];
    this.busy = true;
    this.el.classList.add('opening');
    const best = res.reduce((a, r) => Math.max(a, RARITIES.indexOf(r.rarity)), 0);
    const orb = this.el.querySelector('.cap-orb') as HTMLElement;
    orb.style.setProperty('--rc', RCOL[RARITIES[best]]);
    orb.classList.add('shake');
    sfxUi('reveal');
    setTimeout(() => { orb.classList.add('burst'); if (best >= 3) sfxUi('legend'); else if (best >= 1) sfxUi('rare'); this.next(); }, 1300);
  }
  private next() {
    const r = this.queue.shift();
    const box = this.el.querySelector('.cap-reveal') as HTMLElement;
    if (!r) { this.summary(); return; }
    const c = ROSTER.find((x) => x.id === r.char)!;
    const sk = c.skins[r.index];
    box.innerHTML = `<div class="rv" style="--rc:${RCOL[r.rarity]}"><em>${rname(r.rarity)}${r.pity ? ' · PITY' : ''}${r.guaranteed ? ` · ${en() ? 'GUARANTEED' : 'GARANTIZADO'}` : ''}</em>
      <h2>${sk.name}</h2><h3>${c.name}</h3><p>${sk.desc}</p>${r.dup ? `<b class="dup">${en() ? 'Duplicate' : 'Duplicado'} · +${r.frags} ✦</b>` : `<b class="new">${en() ? 'NEW!' : '¡NUEVO!'}</b>`}
      <small>${this.all.length > 1 ? `${this.all.length - this.queue.length} / ${this.all.length}` : ''}</small></div>`;
    this.app.show.setAccent(RHEX[r.rarity]);
    this.app.show.setActors([{ id: c.id, skin: r.index, x: 0, yaw: 0.25, clip: 'victory', mood: 'victory', scale: 1.05 }]);
    this.app.show.setCamera([0.2, 1.3, 5.6], [0, 1.15, 0], 30);
    sfxUi(r.rarity === 'mitico' || r.rarity === 'legendario' ? 'legend' : r.rarity === 'epico' || r.rarity === 'raro' ? 'rare' : 'ok');
  }
  private summary() {
    const box = this.el.querySelector('.cap-reveal') as HTMLElement;
    if (this.all.length > 1) {
      box.innerHTML = `<div class="rv-grid">${this.all.map((r, i) => { const c = ROSTER.find((x) => x.id === r.char)!; return `<div class="rg" style="--rc:${RCOL[r.rarity]};--i:${i}">${portraitHTML(c.id, r.index)}<b>${c.skins[r.index].name}</b><span>${r.dup ? `+${r.frags} ✦` : en() ? 'NEW' : 'NUEVO'}</span></div>`; }).join('')}</div>`;
    } else box.innerHTML = '';
    this.busy = false;
    this.el.classList.remove('opening');
    setTimeout(() => { if (!this.busy) { this.render(); if (this.all.length > 1) (this.el.querySelector('.cap-reveal') as HTMLElement).innerHTML = box.innerHTML; } }, 10);
    this.app.show.setAccent(0x9a6aff);
  }
  nav(e: NavEvent) {
    if (this.busy) { if (e.act === 'ok' || e.act === 'start' || e.act === 'back') this.next(); return; }
    if (e.act === 'back') { sfxUi('back'); this.app.go(new MainMenu(this.app)); return; }
    this.list.nav(e);
  }
}

// ================================================================ collection
class Collection extends Screen {
  private ci = 0;
  private si = 0;
  private col = false; // focus on the skin column
  constructor(app: App, first?: string) { super(app, 'coll'); if (first) this.ci = Math.max(0, ROSTER.findIndex((c) => c.id === first)); }
  enter() { this.render(); music.play('menu'); }
  private render() {
    const D = L();
    const owned = ROSTER.reduce((n, c) => n + c.skins.filter((_, i) => isOwned(c.id, i)).length, 0);
    const total = ROSTER.length * 6;
    const c = ROSTER[this.ci];
    this.el.innerHTML = `<h1 class="scr-title">${D.collection}</h1>${wallet()}
      <div class="co-count">${owned} / ${total}</div>
      <div class="co-grid">${ROSTER.map((r, i) => { const n = r.skins.filter((_, k) => isOwned(r.id, k)).length; return `<button class="co-c ${i === this.ci ? 'focus' : ''}" data-i="${i}" style="--rim:#${r.rim.toString(16).padStart(6, '0')}">${portraitHTML(r.id)}<b>${r.name}</b><span>${n}/6</span></button>`; }).join('')}</div>
      <div class="co-skins metal ${this.col ? 'active' : ''}"><h2>${c.name}</h2><em>${c.epithet}</em>
        ${c.skins.map((s, i) => { const own = isOwned(c.id, i); return `<button class="co-s ${own ? 'own' : 'locked'} ${i === this.si ? 'focus' : ''}" data-i="${i}" style="--rc:${RCOL[s.rarity]}"><b>${s.name}</b><span>${rname(s.rarity)}</span>${own ? '' : `<i>✦ ${FRAG_PRICE[s.rarity]}</i>`}</button>`; }).join('')}
        <p class="co-desc">${c.skins[this.si].desc}</p>
        <p class="co-games">${en() ? 'Matches played' : 'Combates jugados'}: <b>${profile.stats.byChar[c.id] ?? 0}</b></p></div>
      <div class="hint">${hintBar(`<span>✦ ${en() ? 'Craft locked skin' : 'Fabricar skin bloqueada'}: <kbd>F</kbd> / <kbd class="pad">A</kbd></span>`)}</div>`;
    this.el.querySelectorAll<HTMLElement>('.co-c').forEach((b) => (b.onclick = () => { this.ci = Number(b.dataset.i); this.si = 0; this.col = true; sfxUi('tick'); this.render(); }));
    this.el.querySelectorAll<HTMLElement>('.co-s').forEach((b) => (b.onclick = () => { this.si = Number(b.dataset.i); this.col = true; this.act(); }));
    const s = c.skins[this.si];
    this.app.show.setActors([{ id: c.id, skin: this.si, x: 0.2, yaw: -0.2, clip: 'idle', mood: isOwned(c.id, this.si) ? 'normal' : 'normal' }]);
    this.app.show.setAccent(RHEX[s.rarity] ?? c.rim);
    this.app.show.setCamera([-0.6, 1.45, 8.8], [-0.2, 1.3, 0], 30);
  }
  private act() {
    const c = ROSTER[this.ci];
    if (isOwned(c.id, this.si)) { sfxUi('tick'); this.render(); return; }
    if (craft(profile, c.id, this.si)) { saveProfile(); sfxUi('legend'); } else sfxUi('deny');
    this.render();
  }
  nav(e: NavEvent) {
    if (e.act === 'back') { if (this.col) { this.col = false; this.render(); return; } sfxUi('back'); this.app.go(new MainMenu(this.app)); return; }
    if (!this.col) {
      const cols = 5;
      if (e.act === 'left') this.ci = (this.ci + ROSTER.length - 1) % ROSTER.length;
      else if (e.act === 'right') this.ci = (this.ci + 1) % ROSTER.length;
      else if (e.act === 'up') this.ci = (this.ci - cols + ROSTER.length) % ROSTER.length;
      else if (e.act === 'down') this.ci = (this.ci + cols) % ROSTER.length;
      else if (e.act === 'ok') { this.col = true; this.si = 0; }
      else return;
      this.si = 0; sfxUi('tick'); this.render(); return;
    }
    if (e.act === 'up') this.si = (this.si + 5) % 6;
    else if (e.act === 'down') this.si = (this.si + 1) % 6;
    else if (e.act === 'left') { this.col = false; }
    else if (e.act === 'ok') { this.act(); return; }
    else return;
    sfxUi('tick'); this.render();
  }
}

// ================================================================ tournament ladder
interface LadderState { round: number; opp: { id: string; level: number; stage: string }[]; player: string | null; skin: number; lost: boolean; done: boolean }
const ROUNDS = 6;
function newLadder(): LadderState {
  const seed = Date.now() % 100000;
  const opp = Array.from({ length: ROUNDS }, (_, i) => ({ id: ROSTER[(seed * 7 + i * 11) % ROSTER.length].id, level: [3, 4, 5, 6, 8, 9][i], stage: STAGES[(seed + i * 3) % STAGES.length].id }));
  return { round: 0, opp, player: null, skin: 0, lost: false, done: false };
}
class Ladder extends Screen {
  private list!: FocusList;
  constructor(app: App, readonly st: LadderState) { super(app, 'ladder'); }
  enter() {
    const st = this.st, D = L();
    if (!st.player) { this.pickFighter(); return; }
    const reward = 120 + st.round * 80;
    this.el.innerHTML = `<h1 class="scr-title">${D.tourney}</h1>${wallet()}
      <div class="ld-track">${st.opp.map((o, i) => { const c = ROSTER.find((r) => r.id === o.id)!; const cls = i < st.round ? 'won' : i === st.round && !st.lost && !st.done ? 'next' : i === st.round && st.lost ? 'lost' : ''; return `<div class="ld-r ${cls}" style="--i:${i}">${portraitHTML(c.id)}<b>${c.name}</b><span>CPU ${o.level}</span><em>${STAGES.find((s) => s.id === o.stage)!.name}</em></div>`; }).join('<i class="ld-sep"></i>')}</div>
      <div class="ld-msg">${st.done ? `<h2>${en() ? 'CHAMPION!' : '¡CAMPEÓN!'}</h2><p>+${reward + 400} <i class="coin"></i></p>` : st.lost ? `<h2>${en() ? 'Eliminated' : 'Eliminado'}</h2><p>+${reward} <i class="coin"></i></p>` : `<h2>${en() ? 'Round' : 'Ronda'} ${st.round + 1} / ${ROUNDS}</h2>`}</div>
      <nav class="rs-btns">${st.done || st.lost ? `<button class="btn rs-b">${D.mainMenu}</button>` : `<button class="btn rs-b">${en() ? 'Fight' : 'Luchar'}</button><button class="btn rs-b">${en() ? 'Give up' : 'Abandonar'}</button>`}</nav>
      <div class="hint">${hintBar()}</div>`;
    if ((st.done || st.lost) && !(st as unknown as { paid?: boolean }).paid) {
      (st as unknown as { paid?: boolean }).paid = true;
      addCoins(reward + (st.done ? 400 : 0));
      if (st.done) { profile.stats.tourneyWins++; saveProfile(); sfxUi('legend'); }
    }
    this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.rs-b')], (i) => {
      if (st.done || st.lost || i === 1) { this.app.go(new MainMenu(this.app)); return; }
      this.fight();
    }, 'h');
    const c = ROSTER.find((r) => r.id === st.player)!;
    this.app.show.setActors([{ id: c.id, skin: st.skin, x: -2.2, yaw: 0.6, clip: st.done ? 'victory' : 'idle', mood: st.lost ? 'pain' : st.done ? 'victory' : 'normal' }]);
    this.app.show.setAccent(st.done ? 0xffb020 : st.lost ? 0x884444 : c.rim);
    this.app.show.setCamera([0, 1.3, 7.4], [0, 1.2, 0], 30);
  }
  private pickFighter() {
    // reuse the character grid in a light form: a 10×2 portrait grid
    const D = L();
    this.el.innerHTML = `<h1 class="scr-title">${D.tourney}</h1><p class="ld-sub">${en() ? 'Choose your fighter: 6 rounds against ever tougher CPUs' : 'Elige luchador: 6 rondas contra CPUs cada vez más duras'}</p><div class="ld-name"></div><div class="sel-grid ld-pick">${ROSTER.map((c, i) => `<button class="sel-c" data-i="${i}" style="--rim:#${c.rim.toString(16).padStart(6, '0')}">${portraitHTML(c.id)}<b>${c.name}</b></button>`).join('')}</div><div class="hint">${hintBar()}</div>`;
    const els = [...this.el.querySelectorAll<HTMLElement>('.sel-c')];
    this.list = new FocusList(els, (i) => {
      this.st.player = ROSTER[i].id;
      const owned = ROSTER[i].skins.map((_, k) => k).filter((k) => isOwned(ROSTER[i].id, k));
      this.st.skin = owned[owned.length - 1] ?? 0;
      this.enter();
    }, 'h', (i) => { this.app.show.setActors([{ id: ROSTER[i].id, x: 0, yaw: 0.2, clip: 'idle' }]); this.app.show.setAccent(ROSTER[i].rim); (this.el.querySelector('.ld-name') as HTMLElement).innerHTML = `<em>${ROSTER[i].epithet}</em><b>${ROSTER[i].name}</b>`; });
    els.forEach((el) => el.classList.toggle('hot', el.classList.contains('focus')));
    this.app.show.setCamera([0, 1.8, 10], [0, 1.7, 0], 30);
  }
  private fight() {
    const st = this.st, o = st.opp[st.round];
    const s: Session = { mode: 'tourney', slots: [newSlot(0, 'hmn'), newSlot(1, 'cpu'), newSlot(2, 'off'), newSlot(3, 'off')], rules: { stocks: 2, time: 0, items: 1, events: true, teams: false, ff: false }, stage: o.stage, tournament: false };
    s.slots[0].id = st.player; s.slots[0].skin = st.skin; s.slots[0].locked = true;
    s.slots[1].id = o.id; s.slots[1].level = o.level; s.slots[1].locked = true;
    s.extra = {
      onDone: (won: boolean) => { if (won) { st.round++; if (st.round >= ROUNDS) st.done = true; } else st.lost = true; },
      next: () => this.app.go(new Ladder(this.app, st)),
    };
    this.app.go(new Versus(this.app, s));
  }
  nav(e: NavEvent) {
    if (e.act === 'back') { sfxUi('back'); this.app.go(new MainMenu(this.app)); return; }
    if (!this.st.player && (e.act === 'up' || e.act === 'down')) { this.list.focus(this.list.i + (e.act === 'up' ? -10 : 10)); return; }
    this.list.nav(e);
    if (!this.st.player) this.el.querySelectorAll<HTMLElement>('.sel-c').forEach((el) => el.classList.toggle('hot', el.classList.contains('focus')));
  }
}

// ================================================================ survival
function startSurvival(app: App, wave: number, player?: { id: string; skin: number }) {
  if (!player) {
    const l = new Ladder(app, newLadder());
    // borrow the ladder's fighter picker
    const st = (l as unknown as { st: LadderState }).st;
    st.opp = []; // unused
    const orig = (l as unknown as { enter: () => void }).enter.bind(l);
    (l as unknown as { enter: () => void }).enter = () => {
      if (st.player) { startSurvival(app, 1, { id: st.player, skin: st.skin }); return; }
      orig();
      (l.el.querySelector('.scr-title') as HTMLElement).textContent = L().survival;
    };
    app.go(l);
    return;
  }
  const opp = ROSTER[(wave * 7 + 3) % ROSTER.length];
  const s: Session = { mode: 'survival', slots: [newSlot(0, 'hmn'), newSlot(1, 'cpu'), newSlot(2, 'off'), newSlot(3, 'off')], rules: { stocks: 1, time: 0, items: wave % 3 === 0 ? 2 : 0, events: true, teams: false, ff: false }, stage: STAGES[wave % STAGES.length].id, tournament: false };
  s.slots[0].id = player.id; s.slots[0].skin = player.skin; s.slots[0].locked = true;
  s.slots[1].id = opp.id; s.slots[1].level = Math.min(9, 1 + Math.floor(wave * 0.8)); s.slots[1].locked = true;
  let won = false;
  s.extra = {
    onDone: (w: boolean) => {
      won = w;
      if (!w) { if (wave - 1 > profile.stats.bestSurvival) profile.stats.bestSurvival = wave - 1; saveProfile(); addCoins((wave - 1) * 45); }
    },
    next: () => (won ? startSurvival(app, wave + 1, player) : app.go(new SurvivalOver(app, wave - 1))),
  };
  app.go(new Versus(app, s));
}
class SurvivalOver extends Screen {
  private list!: FocusList;
  constructor(app: App, readonly waves: number) { super(app, 'ladder'); }
  enter() {
    const D = L();
    this.el.innerHTML = `<h1 class="scr-title">${D.survival}</h1>${wallet()}<div class="ld-msg"><h2>${this.waves} ${en() ? 'waves' : 'oleadas'}</h2><p>${en() ? 'Best' : 'Récord'}: ${profile.stats.bestSurvival} · +${this.waves * 45} <i class="coin"></i></p></div>
      <nav class="rs-btns"><button class="btn rs-b">${D.mainMenu}</button></nav>`;
    this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.rs-b')], () => this.app.go(new MainMenu(this.app)), 'h');
  }
  nav(e: NavEvent) { if (e.act === 'back') this.app.go(new MainMenu(this.app)); else this.list.nav(e); }
}

// ================================================================ missions
class Missions extends Screen {
  constructor(app: App) { super(app, 'missions'); }
  enter() {
    const D = L();
    const ms = todaysMissions();
    const now = new Date(), next = new Date(now); next.setHours(24, 0, 0, 0);
    const h = Math.floor((next.getTime() - now.getTime()) / 3600000), m = Math.floor(((next.getTime() - now.getTime()) % 3600000) / 60000);
    this.el.innerHTML = `<h1 class="scr-title">${D.missions}</h1>${wallet()}
      <div class="mi-list">${ms.map((x, i) => { const p = profile.missions.progress[x.id] ?? 0; const done = profile.missions.claimed.includes(x.id); return `<div class="mi metal ${done ? 'done' : ''}" style="--i:${i}"><b>${x.text[settings.lang]}</b><i style="--w:${Math.round(p / x.goal * 100)}%"></i><span>${p} / ${x.goal}</span><em><i class="coin"></i>${x.reward}${done ? ' ✓' : ''}</em></div>`; }).join('')}</div>
      <p class="mi-reset">${en() ? 'New missions in' : 'Nuevas misiones en'} ${h} h ${m} min</p>
      <div class="hint">${hintBar()}</div>`;
    this.app.show.setActors([{ id: 'cadencia', x: 2.2, yaw: -0.5, clip: 'idle' }]);
    this.app.show.setAccent(0x3ddc6a);
    this.app.show.setCamera([0, 1.3, 7.4], [0.6, 1.1, 0], 30);
  }
  nav(e: NavEvent) { if (e.act === 'back' || e.act === 'ok') { sfxUi('back'); this.app.go(new MainMenu(this.app)); } }
}
