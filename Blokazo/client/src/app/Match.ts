// Runs a match inside the app: builds the Game from the session, countdown, HUD, touch controls,
// pause menu (with training options), the interactive tutorial, and the results screen.
import { ROSTER } from '@shared/characters/index.ts';
import { rosterIndex } from '@shared/sim/match.ts';
import { S, type Match as SimMatch, type SimEvent } from '@shared/sim/types.ts';
import type { MatchSummary } from '@shared/meta/rewards.ts';
import { App, Screen, FocusList, MainMenu, Select, SettingsScreen, Versus, deviceOf, hintBar, sessionRules, controlsHTML, newSlot, type Session } from './App.ts';
import { Hud } from '../ui/Hud.ts';
import { TouchControls } from '../ui/Touch.ts';
import { L, t } from '../ui/i18n.ts';
import { settings, isTouchDevice, autoQuality, playerColors } from '../ui/settings.ts';
import { portraitHTML } from '../ui/portraits.ts';
import type { NavEvent } from '../ui/nav.ts';
import { music } from '../audio/music.ts';
import { sfxUi } from './uisfx.ts';
import { recordMatch, profile, saveProfile, addCoins, type Reward } from './profile.ts';
import type { Game } from '../game/Game.ts';
import { InputManager } from '../input/InputManager.ts';
import type { NetClient } from '@shared/net/client.ts';
import { encodeTrack, simBuild, Player as ReplayPlayer, type Replay } from '@shared/replay/replay.ts';
import { hashMatch } from '@shared/sim/match.ts';
import { saveReplay } from './Replays.ts';

const COUNT = 150; // frames: 3 · 2 · 1 · GO

export interface Prepared { game: Game; s: Session; host: HTMLElement }

export function installMatch(app: App) {
  app.input = new InputManager();
  app.saveControls = () => { void import('../input/bindings.ts').then((b) => b.saveControls(app.input.prefs)); };
  app.prepareMatch = (s, progress) => prepare(app, s, progress);
  app.runMatch = (p) => app.go(new MatchScreen(app, p as Prepared));
  app.startTutorial = () => {
    const s: Session = { mode: 'tutorial', slots: [newSlot(0, 'hmn'), newSlot(1, 'cpu'), newSlot(2, 'off'), newSlot(3, 'off')], rules: { stocks: 0, time: 0, items: 0, events: false, teams: false, ff: false }, stage: 'dojo', tournament: true };
    s.slots[0].id = 'volkan'; s.slots[0].locked = true; s.slots[0].src = isTouchDevice() ? -1 : 0;
    s.slots[1].id = 'baluarte'; s.slots[1].level = 0; s.slots[1].locked = true;
    app.go(new Versus(app, s));
  };
}

async function prepare(app: App, s: Session, progress: (p: number) => void): Promise<Prepared> {
  const { Game } = await import('../game/Game.ts');
  const host = document.createElement('div');
  host.className = 'match-host';
  host.innerHTML = '<canvas class="game-canvas"></canvas>';
  host.style.visibility = 'hidden';
  app.root.appendChild(host);
  const act = s.slots.filter((x) => x.kind !== 'off' && x.id);
  const players = act.map((x) => ({
    ci: Math.max(0, rosterIndex(x.id!)), skin: x.skin, team: s.rules.teams ? x.team : undefined,
    cpu: x.kind === 'cpu' ? Math.max(0, x.level) : 0,
    device: x.kind === 'hmn' ? deviceOf(x.src) : { kind: 'none' as const },
  }));
  const seed = (Date.now() & 0x7fffffff) || 1;
  const game = new Game(host.querySelector('canvas')!, { players, rules: sessionRules(s), seed, quality: autoQuality(), adaptive: settings.quality === 'auto' }, app.input);
  await game.load((p) => progress(p));
  return { game, s, host };
}

class MatchScreen extends Screen {
  private hud!: Hud;
  private touch: TouchControls | null = null;
  private pauseEl: HTMLElement | null = null;
  private pauseList: FocusList | null = null;
  private ended = false;
  private counts = { items: [0, 0, 0, 0], supers: [0, 0, 0, 0] };
  private tut: Tutorial | null = null;
  private fpsEl: HTMLElement | null = null;
  private fps = { n: 0, t: performance.now() };
  showcase = false;
  constructor(app: App, readonly p: Prepared) { super(app, 'match'); }

  enter() {
    const { game, s, host } = this.p;
    host.style.visibility = 'visible';
    this.el.appendChild(host);
    const m = game.match;
    this.hud = new Hud(this.el, m);
    if (s.mode !== 'training' && s.mode !== 'tutorial') game.lockFrames = COUNT;
    const touchSlot = s.slots.findIndex((x) => x.kind === 'hmn' && deviceOf(x.src).kind === 'touch');
    if (touchSlot >= 0) {
      this.touch = new TouchControls(this.el, app().input.touch);
      this.touch.onPause = () => this.pause();
    }
    if (settings.showFps) { this.fpsEl = document.createElement('div'); this.fpsEl.className = 'fps'; this.el.appendChild(this.fpsEl); }
    game.shakeMul = settings.shake;
    game.flashMul = settings.reduceFlash ? 0.25 : 1;
    game.onEvents.push((ev) => this.onEvents(ev, m));
    game.onFrame = () => this.frame();
    if (s.mode === 'tutorial') this.tut = new Tutorial(this.el, m, () => this.app.go(new MainMenu(this.app)));
    if (s.mode === 'training') this.trainingBar();
    game.start();
    addEventListener('keydown', this.onKey);
    function app() { return (window as unknown as { __app: App }).__app; }
  }
  leave() {
    removeEventListener('keydown', this.onKey);
    this.p.game.stop();
    this.p.host.remove();
    this.hud.dispose();
    this.touch?.dispose();
  }
  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); this.pauseEl ? this.resume() : this.pause(); }
  };
  nav(e: NavEvent) {
    if (this.pauseList && this.pauseEl) {
      if (e.act === 'back' || e.act === 'start') { this.resume(); return; }
      if ((e.act === 'left' || e.act === 'right') && this.trainRows) { const r = this.trainRows[this.pauseList.i]; if (r) { r[2](e.act === 'left' ? -1 : 1); this.renderPause(); } return; }
      this.pauseList.nav(e);
      return;
    }
    if (e.act === 'start' && !this.ended) this.pause();
  }

  private frame() {
    const g = this.p.game, m = g.match;
    this.hud.update(m);
    if (g.lockFrames > 0) {
      const left = g.lockFrames;
      const n = left > 120 ? 3 : left > 80 ? 2 : left > 40 ? 1 : left > 0 ? -1 : 0;
      if (n > 0) this.hud.showCount(n);
    } else if (g.lockFrames === 0 && !g.countDone && this.p.s.mode !== 'training' && this.p.s.mode !== 'tutorial') { g.countDone = true; this.hud.showCount(0); }
    if (this.touch) this.touch.setSuper(m.fighters.some((f, i) => this.p.s.slots[i]?.kind === 'hmn' && f.meter >= 100));
    this.tut?.update(m);
    if (this.net) this.netFrame(this.net);
    if (this.fpsEl) {
      this.fps.n++;
      const now = performance.now();
      if (now - this.fps.t > 500) { this.fpsEl.textContent = `${Math.round(this.fps.n * 1000 / (now - this.fps.t))} FPS${this.p.game.stats.level ? ` · −${this.p.game.stats.level}` : ''}`; this.fps.n = 0; this.fps.t = now; }
    }
  }

  private netEl: HTMLElement | null = null;
  private netFrame(net: NetClient) {
    if (!this.netEl) { this.netEl = document.createElement('div'); this.netEl.className = 'net-ind'; this.el.appendChild(this.netEl); }
    const en = settings.lang === 'en';
    const names = (this.p.s.extra?.names as string[] | undefined) ?? [];
    const lost = [...net.peers].filter(([, st]) => st === 'lost').map(([slot]) => names[slot] ?? `${slot + 1}P`);
    const rb = net.rb;
    const q = net.rtt < 80 ? 'good' : net.rtt < 160 ? 'mid' : 'bad';
    this.netEl.innerHTML = `<i class="q-${q}"></i><b>${Math.round(net.rtt)} ms</b><span>${en ? 'delay' : 'retardo'} ${rb?.delay ?? 0}f · rollback ${rb?.stats.maxDepth ?? 0}f</span>`
      + (net.status === 'reconnecting' ? `<em>${en ? 'Reconnecting…' : 'Reconectando…'}</em>` : lost.length ? `<em>${en ? 'Waiting for' : 'Esperando a'} ${lost.join(', ')}…</em>` : '');
  }

  private onEvents(ev: SimEvent[], m: SimMatch) {
    this.hud.onEvents(ev, m);
    for (const e of ev) {
      if (e.k === 'item' && e.what === 'pick') this.counts.items[e.v]++;
      if (e.k === 'super' && e.phase === 0) this.counts.supers[e.v]++;
      if (e.k === 'end' && !this.ended) { this.ended = true; setTimeout(() => this.finish(), 3200); }
    }
  }

  // ---------------------------------------------------------------- pause
  private trainRows: [string, () => string, (d: number) => void][] | null = null;
  private get net() { return (this.p.s.extra?.net as NetClient | undefined) ?? null; }
  private pause() {
    if (this.ended || this.pauseEl) return;
    if (!this.net) this.p.game.paused = true;
    sfxUi('back');
    this.pauseEl = document.createElement('div');
    this.pauseEl.className = 'pause';
    this.el.appendChild(this.pauseEl);
    this.renderPause();
  }
  private renderPause() {
    const D = L(), g = this.p.game;
    const training = this.p.s.mode === 'training';
    this.trainRows = training ? [
      [settings.lang === 'en' ? 'CPU behaviour' : 'Comportamiento CPU', () => (g.bots[1] ? `${D.level} ${g.match.fighters[1].cpu}` : settings.lang === 'en' ? 'Dummy' : 'Muñeco'), (d) => {
        const f = g.match.fighters[1]; if (!f) return;
        const lv = Math.max(0, Math.min(9, (g.bots[1] ? f.cpu : 0) + d)); f.cpu = lv; g.setBot(1, lv);
      }],
      [settings.lang === 'en' ? 'Hitboxes' : 'Cajas de golpe', () => (g.debug.visible ? D.on : D.offv), () => g.debug.toggle()],
      [settings.lang === 'en' ? 'Speed' : 'Velocidad', () => `${Math.round(g.speed * 100)}%`, (d) => { const v = [0.25, 0.5, 1]; g.speed = v[Math.max(0, Math.min(2, v.indexOf(g.speed) + d))]; }],
      [settings.lang === 'en' ? 'Reset damage' : 'Reiniciar daño', () => '', () => { for (const f of g.match.fighters) f.dmg = 0; }],
    ] : null;
    const items: [string, () => void][] = [
      [D.resume, () => this.resume()],
      ...(this.p.s.mode !== 'tutorial' && !this.net ? [[D.restart, () => this.restart()] as [string, () => void]] : []),
      [D.controls, () => this.showControls()],
      [D.quit, () => { this.resume(); this.p.game.paused = true; if (this.net) { this.net.send({ t: 'leave' }); this.net.room = null; } this.app.go(new MainMenu(this.app)); }],
    ];
    const tr = this.trainRows ?? [];
    this.pauseEl!.innerHTML = `<div class="opt-panel metal"><h1>${this.net ? (settings.lang === 'en' ? 'Menu (the match goes on)' : 'Menú (el combate sigue)') : D.pause}</h1>
      ${tr.map(([k, v]) => `<div class="opt"><span>${k}</span><button class="o-l">◀</button><b>${v()}</b><button class="o-r">▶</button></div>`).join('')}
      ${items.map(([k]) => `<button class="opt">${k}</button>`).join('')}</div><div class="hint">${hintBar()}</div>`;
    const els = [...this.pauseEl!.querySelectorAll<HTMLElement>('.opt')];
    const at = this.pauseList?.i ?? 0;
    this.pauseList = new FocusList(els, (i) => { if (i < tr.length) { tr[i][2](1); this.renderPause(); } else items[i - tr.length][1](); });
    this.pauseList.focus(Math.min(at, els.length - 1), true);
    els.slice(0, tr.length).forEach((el, i) => {
      el.querySelector('.o-l')?.addEventListener('click', (e) => { e.stopPropagation(); tr[i][2](-1); this.renderPause(); });
      el.querySelector('.o-r')?.addEventListener('click', (e) => { e.stopPropagation(); tr[i][2](1); this.renderPause(); });
    });
  }
  private showControls() {
    this.pauseEl!.innerHTML = `<div class="opt-panel metal wide"><h1>${L().controls}</h1>${controlsHTML()}<button class="opt focus">${L().back}</button></div>`;
    const b = this.pauseEl!.querySelector('button')!;
    this.pauseList = new FocusList([b], () => this.renderPause());
  }
  private resume() {
    this.pauseEl?.remove(); this.pauseEl = null; this.pauseList = null;
    this.p.game.paused = false;
    this.p.game.resetClock();
  }
  private restart() {
    this.resume();
    this.p.game.paused = true;
    this.app.go(new Versus(this.app, this.p.s));
  }

  private trainingBar() {
    const d = document.createElement('div');
    d.className = 'train-bar';
    d.innerHTML = `<b>${t('training')}</b><span>${settings.lang === 'en' ? 'Pause for options' : 'Pausa para opciones'} · <kbd>Esc</kbd></span>`;
    this.el.appendChild(d);
  }

  // ---------------------------------------------------------------- results
  private finish() {
    const g = this.p.game, m = g.match, s = this.p.s;
    const act = s.slots.filter((x) => x.kind !== 'off' && x.id);
    const humans = act.map((x, i) => ({ x, i })).filter(({ x }) => x.kind === 'hmn');
    const cpuLevel = Math.max(0, ...act.filter((x) => x.kind === 'cpu').map((x) => x.level));
    const won = (i: number) => (m.rules.teams ? m.fighters[i].team === m.winner : m.winner === i);
    let reward: Reward | null = null;
    // the first human's summary goes to the profile (local multiplayer shares one save)
    if (humans.length) {
      const { i } = humans[0];
      const f = m.fighters[i];
      const sum: MatchSummary = { mode: s.mode, stage: m.rules.stage, char: ROSTER[f.ci].id, won: won(i), opponents: act.length - 1, cpuLevel: won(i) ? cpuLevel : 0, kos: f.kos, falls: f.falls, dealt: f.dealt, taken: f.taken, hits: f.hits, parries: f.parries, frames: m.frame, items: this.counts.items[i], supers: this.counts.supers[i] };
      reward = recordMatch(sum);
    }
    this.saveReplay();
    this.app.go(new Results(this.app, s, m, reward, this.p.s.extra?.onDone as ((won: boolean) => void) | undefined));
  }
  private saveReplay() {
    const g = this.p.game, s = this.p.s;
    if (s.mode === 'tutorial' || s.mode === 'training') return;
    try {
      const names = (s.extra?.names as string[] | undefined) ?? [];
      if (this.net?.rb && this.net.start) {
        const st = this.net.start, inputs = this.net.rb.confirmedInputs();
        const r: Replay = { v: 1, build: simBuild(), date: Date.now(), seed: st.seed, rules: st.rules, players: st.players.map((p) => ({ ci: p.ci, skin: p.skin, name: p.name })), frames: inputs[0]?.length ?? 0, data: inputs.map(encodeTrack), winner: g.match.winner, hash: 0, mode: 'online' };
        const pl = new ReplayPlayer(r);
        while (!pl.done) pl.step();
        r.hash = hashMatch(pl.m);
        saveReplay(r);
        return;
      }
      const r = g.finishReplay(s.mode);
      if (r) { r.players.forEach((p, i) => { p.name = names[i] ?? (p.cpu ? `CPU ${p.cpu}` : `${i + 1}P`); }); saveReplay(r); }
    } catch (e) { console.warn('[replay] not saved', e); }
  }
}

// ---------------------------------------------------------------- results screen
class Results extends Screen {
  private list!: FocusList;
  constructor(app: App, readonly s: Session, readonly m: SimMatch, readonly reward: Reward | null, readonly onDone?: (won: boolean) => void) { super(app, 'results'); }
  enter() {
    const D = L(), m = this.m, cols = playerColors();
    const order = m.fighters.map((f, i) => i).sort((a, b) => {
      const w = (i: number) => (m.rules.teams ? m.fighters[i].team === m.winner : m.winner === i) ? 1 : 0;
      return w(b) - w(a) || (m.fighters[b].stocks - m.fighters[a].stocks) || (m.fighters[b].kos - m.fighters[b].falls) - (m.fighters[a].kos - m.fighters[a].falls) || m.fighters[a].dmg - m.fighters[b].dmg;
    });
    const winner = m.winner >= 0 ? (m.rules.teams ? order[0] : m.winner) : -1;
    const wf = winner >= 0 ? m.fighters[winner] : null;
    const wc = wf ? ROSTER[wf.ci] : null;
    const quote = wc ? wc.quotes.victory[m.frame % wc.quotes.victory.length] : '';
    const tag = (i: number) => (m.fighters[i].cpu ? `CPU ${m.fighters[i].cpu}` : `${i + 1}P`);
    this.el.innerHTML = `<div class="rs-win">${wc ? `<em style="color:${cols[winner]}">${m.rules.teams ? `${D.team} ${'ABCD'[wf!.team]}` : tag(winner)}</em><h1>${wc.name}</h1><h2>${D.winner}</h2><p>«${quote}»</p>` : `<h1>${D.draw}</h1>`}</div>
      <div class="rs-table">${order.map((i, rank) => {
        const f = m.fighters[i], c = ROSTER[f.ci];
        return `<div class="rs-row" style="--pc:${cols[i]};--i:${rank}"><b class="rk">${rank + 1}</b>${portraitHTML(c.id, f.skin)}<div class="nm"><em>${tag(i)}</em><b>${c.name}</b></div>
          <div class="st"><span>${D.kos}<b>${f.kos}</b></span><span>${D.falls}<b>${f.falls}</b></span><span>${D.dealt}<b>${Math.round(f.dealt)}%</b></span><span>${D.taken}<b>${Math.round(f.taken)}%</b></span><span>${D.parries}<b>${f.parries}</b></span></div></div>`;
      }).join('')}</div>
      ${this.reward ? `<div class="rs-reward metal"><div class="rw-c"><i class="coin"></i><b data-to="${this.reward.coins}">+0</b><span>${D.coinsWon}</span></div>
        ${this.reward.missions.filter((x) => x.now > x.was).map((x) => `<div class="rw-m ${x.done ? 'done' : ''}"><span>${x.m.text[settings.lang]}</span><i style="--w:${Math.round(x.now / x.m.goal * 100)}%"></i><b>${x.done ? `+${x.m.reward}` : `${x.now}/${x.m.goal}`}</b></div>`).join('')}</div>` : ''}
      <nav class="rs-btns">${this.buttons().map(([k], i) => `<button class="btn rs-b" style="--i:${i}">${k}</button>`).join('')}</nav>
      <div class="hint">${hintBar()}</div>`;
    const btns = this.buttons();
    this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.rs-b')], (i) => btns[i][1](), 'h');
    if (wc) {
      const losers = order.filter((i) => i !== winner).slice(0, 2);
      this.app.show.setActors([
        { id: wc.id, skin: wf!.skin, x: -1.2, yaw: 0.35, clip: 'victory', mood: 'victory', scale: 1.1 },
        ...losers.map((i, k) => ({ id: ROSTER[m.fighters[i].ci].id, skin: m.fighters[i].skin, x: 1.2 + k * 1.3, z: -1.6 - k, yaw: -0.3, clip: 'idle' as const, mood: 'pain' as const, scale: 0.92 })),
      ]);
      this.app.show.setAccent(wc.rim);
    }
    this.app.show.setCamera([-0.2, 1.4, 7.4], [0.2, 1.2, 0], 30, true);
    music.play('results');
    // coin counter
    const el = this.el.querySelector('.rw-c b') as HTMLElement | null;
    if (el) {
      const to = Number(el.dataset.to); let v = 0;
      const tick = () => { v = Math.min(to, v + Math.max(1, Math.ceil(to / 40))); el.textContent = `+${v}`; if (v % 5 === 0) sfxUi('coin'); if (v < to) requestAnimationFrame(tick); };
      setTimeout(tick, 600);
    }
    this.onDone?.(winner >= 0 && this.m.fighters[winner].cpu === 0);
  }
  private buttons(): [string, () => void][] {
    const D = L();
    const extra = this.s.extra?.next as (() => void) | undefined;
    if (extra) return [[settings.lang === 'en' ? 'Continue' : 'Continuar', extra], [D.mainMenu, () => this.app.go(new MainMenu(this.app))]];
    if (this.s.mode === 'online') return [[settings.lang === 'en' ? 'Back to the room' : 'Volver a la sala', () => this.app.openOnline()], [D.mainMenu, () => { const n = this.s.extra?.net as NetClient | undefined; n?.close(); this.app.go(new MainMenu(this.app)); }]];
    return [[D.rematch, () => this.app.go(new Versus(this.app, this.s))], [D.charSelect, () => this.app.go(new Select(this.app, this.s))], [D.mainMenu, () => this.app.go(new MainMenu(this.app))]];
  }
  nav(e: NavEvent) { if (e.act === 'up' || e.act === 'down') return; this.list.nav(e); }
}

// ---------------------------------------------------------------- tutorial
class Tutorial {
  readonly el = document.createElement('div');
  private step = 0;
  private hold = 0;
  private start = { x: 0, kos: 0, jumps: 0 };
  private doneT = -1;
  constructor(host: HTMLElement, readonly m: SimMatch, readonly onDone: () => void) {
    this.el.className = 'tut';
    host.appendChild(this.el);
    this.render();
  }
  private render() {
    const steps = L().tut;
    if (this.step >= steps.length) { this.el.innerHTML = `<div class="tut-card done metal"><h2>${t('tutDone')}</h2><p>+200 <i class="coin"></i></p></div>`; return; }
    const [title, body] = steps[this.step];
    this.el.innerHTML = `<div class="tut-card metal"><em>${this.step + 1} / ${steps.length}</em><h2>${title}</h2><p>${body}</p><div class="tut-dots">${steps.map((_, i) => `<i class="${i < this.step ? 'ok' : i === this.step ? 'on' : ''}"></i>`).join('')}</div></div>`;
  }
  update(m: SimMatch) {
    const f = m.fighters[0], d = m.fighters[1];
    if (this.doneT >= 0) {
      if (++this.doneT === 240) {
        if (!profile.flags.tutorial) { profile.flags.tutorial = true; saveProfile(); addCoins(200); }
        this.onDone();
      }
      return;
    }
    const steps = L().tut.length;
    let ok = false;
    switch (this.step) {
      case 0: ok = f.st === S.RUN || Math.abs(f.x - this.start.x) > 4; break;
      case 1: ok = f.gnd < 0 && f.jumps === 0; break;
      case 2: ok = f.st === S.ATTACK && f.move >= 0 && f.move <= 6; break;
      case 3: ok = f.st === S.ATTACK && f.move >= 7 && f.move <= 9; break;
      case 4: ok = f.st === S.ATTACK && f.move >= 15 && f.move <= 18; break;
      case 5: ok = f.st === S.SHIELD && f.t > 20; break;
      case 6: ok = f.st === S.THROW; break;
      case 7: ok = this.hold > 0 && f.gnd >= 0 && f.st !== S.DEAD; if (f.gnd < 0 && (f.x < -8.4 || f.x > 8.4)) this.hold = 1; break;
      case 8: ok = d.falls > this.start.kos; if (d.dmg < 60 && m.frame % 60 === 0) d.dmg = Math.max(d.dmg, 90); break;
    }
    if (ok) {
      this.step++;
      sfxUi('ok');
      this.start = { x: f.x, kos: d.falls, jumps: f.jumps };
      this.hold = 0;
      this.render();
      if (this.step >= steps) { this.doneT = 0; sfxUi('legend'); }
    }
  }
}

export { Results, MatchScreen, SettingsScreen };
