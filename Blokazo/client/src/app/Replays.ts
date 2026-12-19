// Replays: every finished match is saved as seed + rules + inputs (a few KB). The list screen lets
// you watch, export (.bfr), import and delete them; the viewer plays the deterministic simulation
// back with pause, speed, seek, a free camera, a hideable HUD and clip export (WebM).
import { ROSTER } from '@shared/characters/index.ts';
import { STAGES } from '@shared/sim/stage.ts';
import { Player, seek, simBuild, type Replay } from '@shared/replay/replay.ts';
import { App, Screen, FocusList, MainMenu, hintBar, STAGE_ACCENT } from './App.ts';
import { L } from '../ui/i18n.ts';
import { settings, autoQuality, playerColors } from '../ui/settings.ts';
import { portraitHTML, genArt } from '../ui/portraits.ts';
import type { NavEvent } from '../ui/nav.ts';
import { music } from '../audio/music.ts';
import { sfxUi } from './uisfx.ts';
import { Hud } from '../ui/Hud.ts';
import type { Game } from '../game/Game.ts';
import './online.css';

const KEY = 'bf.replays.v1';
const MAX = 30;

const TXT = {
  es: {
    title: 'Repeticiones', empty: 'Aún no hay repeticiones: juega un combate y se guardará aquí automáticamente.',
    watch: 'Ver', export: 'Exportar', del: 'Borrar', import: 'Importar .bfr', keep: 'Guardar', kept: 'Guardada',
    speed: 'Velocidad', free: 'Cámara libre', hud: 'HUD', clip: 'Grabar clip', stopClip: 'Parar y descargar', paused: 'PAUSA',
    help: '<kbd>Espacio</kbd> pausa · <kbd>←</kbd><kbd>→</kbd> ±5 s · <kbd>↑</kbd><kbd>↓</kbd> velocidad · <kbd>C</kbd> cámara libre (arrastra/rueda) · <kbd>H</kbd> HUD · <kbd>R</kbd> clip',
    bad: 'Archivo de repetición no válido', old: 'Repetición de otra versión: puede no reproducirse igual', verified: 'verificada',
    modes: { versus: 'Combate', online: 'En línea', training: 'Entrenamiento', tutorial: 'Tutorial', tourney: 'Torneo', survival: 'Supervivencia', mission: 'Misión' } as Record<string, string>,
  },
  en: {
    title: 'Replays', empty: 'No replays yet: play a match and it will be saved here automatically.',
    watch: 'Watch', export: 'Export', del: 'Delete', import: 'Import .bfr', keep: 'Keep', kept: 'Kept',
    speed: 'Speed', free: 'Free camera', hud: 'HUD', clip: 'Record clip', stopClip: 'Stop & download', paused: 'PAUSED',
    help: '<kbd>Space</kbd> pause · <kbd>←</kbd><kbd>→</kbd> ±5 s · <kbd>↑</kbd><kbd>↓</kbd> speed · <kbd>C</kbd> free camera (drag/wheel) · <kbd>H</kbd> HUD · <kbd>R</kbd> clip',
    bad: 'Invalid replay file', old: 'Replay from another version: playback may differ', verified: 'verified',
    modes: { versus: 'Versus', online: 'Online', training: 'Training', tutorial: 'Tutorial', tourney: 'Tourney', survival: 'Survival', mission: 'Mission' } as Record<string, string>,
  },
};
const T = () => TXT[settings.lang];

type Saved = Replay & { id: string; keep?: boolean };

export function loadReplays(): Saved[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Saved[]; } catch { return []; }
}
function store(list: Saved[]) {
  for (;;) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return; } catch {
      const i = list.findIndex((r) => !r.keep);
      if (i < 0) return;
      list.splice(i, 1);
    }
  }
}
export function saveReplay(r: Replay) {
  const list = loadReplays();
  list.push({ ...r, id: `${r.date.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}` });
  while (list.length > MAX) { const i = list.findIndex((x) => !x.keep); if (i < 0) break; list.splice(i, 1); }
  store(list);
}

export function installReplays(app: App) {
  app.hasReplays = true;
  app.openReplays = () => app.go(new ReplayList(app));
  app.extraScreens.replays = () => new ReplayList(app);
  app.extraScreens.replay = (_s, q) => {
    const list = loadReplays();
    const r = list[Number(q.get('n') ?? list.length - 1)] ?? list[list.length - 1];
    return r ? new ReplayView(app, r, Number(q.get('at') ?? 0)) : new ReplayList(app);
  };
}

const fmtTime = (frames: number) => { const s = Math.floor(frames / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const stageName = (id: string) => STAGES.find((s) => s.id === id.split(':')[0])?.name ?? id;

class ReplayList extends Screen {
  private list: FocusList | null = null;
  private rows: Saved[] = [];
  private col = 0;
  constructor(app: App) { super(app, 'replays'); }
  enter() {
    music.play('results');
    this.app.show.setActors([]);
    this.app.show.setAccent(0x9a7aff);
    this.app.show.setCamera([0, 1.3, 8], [0, 1.2, 0], 30);
    this.render();
  }
  private render() {
    const D = T(), cols = playerColors();
    this.rows = loadReplays().slice().reverse();
    const date = (t: number) => new Date(t).toLocaleString(settings.lang === 'en' ? 'en-GB' : 'es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    this.el.innerHTML = `<header class="ol-head"><h1>${D.title}</h1><label class="btn rp-import">${D.import}<input type="file" accept=".bfr,.json" hidden></label></header>
      <div class="rp-list">${this.rows.length ? this.rows.map((r, i) => {
        const st = String(r.rules.stage ?? 'forja').split(':')[0];
        return `<div class="rp-row" style="--i:${Math.min(i, 12)}" data-i="${i}">
          <div class="rp-thumb" style="background-image:url(${genArt(`stage_${st}`) ?? ''})"><b>${stageName(st)}</b></div>
          <div class="rp-f">${r.players.map((p, k) => `<span class="${r.winner === k ? 'win' : ''}" style="--pc:${cols[k]}">${portraitHTML(ROSTER[p.ci]?.id ?? 'volkan', p.skin)}<i>${p.cpu ? `CPU ${p.cpu}` : p.name}</i></span>`).join('<em>vs</em>')}</div>
          <div class="rp-meta"><b>${date(r.date)}</b><span>${fmtTime(r.frames)} · ${D.modes[r.mode ?? 'versus'] ?? r.mode}${r.build !== simBuild() ? ' · ⚠' : ''}</span></div>
          <div class="rp-acts"><button class="btn rp-a">${D.watch}</button><button class="btn rp-a">${r.keep ? '★ ' + D.kept : '☆ ' + D.keep}</button><button class="btn rp-a">${D.export}</button><button class="btn rp-a">${D.del}</button></div></div>`;
      }).join('') : `<p class="rp-empty metal">${D.empty}</p>`}</div>
      <div class="hint">${hintBar()}</div>`;
    const rowsEl = [...this.el.querySelectorAll<HTMLElement>('.rp-row')];
    if (rowsEl.length) this.list = new FocusList(rowsEl, (i) => this.act(i, this.col), 'v', () => this.markCol());
    rowsEl.forEach((row, i) => row.querySelectorAll<HTMLElement>('.rp-a').forEach((b, k) => b.addEventListener('click', (e) => { e.stopPropagation(); this.act(i, k); })));
    this.el.querySelector<HTMLInputElement>('.rp-import input')!.addEventListener('change', (e) => this.importFile((e.target as HTMLInputElement).files?.[0]));
    this.markCol();
  }
  private markCol() { this.el.querySelectorAll('.rp-row').forEach((row, i) => row.querySelectorAll('.rp-a').forEach((b, k) => b.classList.toggle('focus', i === this.list?.i && k === this.col))); }
  private act(i: number, k: number) {
    const r = this.rows[i];
    if (!r) return;
    const all = loadReplays();
    const j = all.findIndex((x) => x.id === r.id);
    if (k === 0) { this.app.go(new ReplayView(this.app, r)); return; }
    if (k === 1 && j >= 0) { all[j].keep = !all[j].keep; store(all); sfxUi('lock'); }
    if (k === 2) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' }));
      a.download = `brinkfall-${new Date(r.date).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.bfr`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    if (k === 3 && j >= 0) { all.splice(j, 1); store(all); sfxUi('back'); }
    const at = this.list?.i ?? 0;
    this.render();
    this.list?.focus(Math.min(at, this.rows.length - 1), true);
  }
  private async importFile(f?: File) {
    if (!f) return;
    try {
      const r = JSON.parse(await f.text()) as Replay;
      if (!Array.isArray(r.data) || !Array.isArray(r.players) || typeof r.seed !== 'number') throw new Error('bad');
      saveReplay(r);
      sfxUi('ok');
      this.render();
    } catch { sfxUi('deny'); alert(T().bad); }
  }
  nav(e: NavEvent) {
    if (e.act === 'left' || e.act === 'right') { this.col = (this.col + (e.act === 'left' ? 3 : 1)) % 4; this.markCol(); sfxUi('move'); return; }
    if (this.list?.nav(e)) return;
    if (e.act === 'back') this.app.go(new MainMenu(this.app));
  }
}

// ------------------------------------------------------------------ viewer
class ReplayView extends Screen {
  showcase = false;
  private game: Game | null = null;
  private host: HTMLElement | null = null;
  private hud: Hud | null = null;
  private bar!: HTMLElement;
  private player!: Player;
  private speeds = [0.25, 0.5, 1, 2, 4];
  private speedI = 2;
  private free = false;
  private orbit = { yaw: 0, pitch: 0.12, dist: 0, drag: false, lx: 0, ly: 0 };
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  constructor(app: App, readonly r: Replay, readonly startAt = 0) { super(app, 'replay-view'); }

  enter() {
    const D = T();
    this.el.innerHTML = `<div class="rv-load">${L().loading}…</div>`;
    void this.boot().then(() => {
      this.bar = document.createElement('div');
      this.bar.className = 'rv-bar metal';
      this.bar.innerHTML = `<button class="rv-play">❚❚</button><div class="rv-track"><i></i><b></b></div><span class="rv-time"></span>
        <button class="rv-speed"></button><button class="rv-free">${D.free}</button><button class="rv-hud">${D.hud}</button><button class="rv-clip">● ${D.clip}</button>
        <p class="rv-help">${D.help}${this.r.build !== simBuild() ? ` · ⚠ ${D.old}` : ''}</p>`;
      this.el.appendChild(this.bar);
      this.bar.querySelector('.rv-play')!.addEventListener('click', () => this.togglePause());
      this.bar.querySelector('.rv-speed')!.addEventListener('click', () => this.setSpeed(this.speedI + 1 >= this.speeds.length ? 0 : this.speedI + 1));
      this.bar.querySelector('.rv-free')!.addEventListener('click', () => this.toggleFree());
      this.bar.querySelector('.rv-hud')!.addEventListener('click', () => this.el.classList.toggle('nohud'));
      this.bar.querySelector('.rv-clip')!.addEventListener('click', () => this.toggleClip());
      const track = this.bar.querySelector('.rv-track') as HTMLElement;
      track.addEventListener('pointerdown', (e) => { const b = track.getBoundingClientRect(); this.seekTo(Math.round((e.clientX - b.left) / b.width * this.r.frames)); });
      this.setSpeed(2);
    });
  }

  private async boot() {
    const { Game } = await import('../game/Game.ts');
    const host = document.createElement('div');
    host.className = 'match-host';
    host.innerHTML = '<canvas class="game-canvas"></canvas>';
    this.el.appendChild(host);
    this.host = host;
    const r = this.r;
    const players = r.players.map((p) => ({ ci: p.ci, skin: p.skin, team: p.team, cpu: p.cpu, device: { kind: 'none' as const } }));
    const game = new Game(host.querySelector('canvas')!, { players, rules: r.rules, seed: r.seed, quality: autoQuality(), adaptive: settings.quality === 'auto' }, this.app.input);
    this.player = new Player(r);
    game.attachReplay(this.player);
    await game.load();
    this.game = game;
    this.hud = new Hud(this.el, game.match);
    game.onEvents.push((ev) => this.hud?.onEvents(ev, game.match));
    game.onFrame = () => this.frame();
    game.camOverride = (cam, target) => this.freeCam(cam, target);
    game.shakeMul = settings.shake;
    const canvas = host.querySelector('canvas')!;
    canvas.addEventListener('pointerdown', (e) => { if (!this.free) return; this.orbit.drag = true; this.orbit.lx = e.clientX; this.orbit.ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.orbit.drag) return;
      this.orbit.yaw -= (e.clientX - this.orbit.lx) * 0.006; this.orbit.pitch = Math.max(-0.4, Math.min(1.2, this.orbit.pitch + (e.clientY - this.orbit.ly) * 0.004));
      this.orbit.lx = e.clientX; this.orbit.ly = e.clientY;
    });
    canvas.addEventListener('pointerup', () => { this.orbit.drag = false; });
    canvas.addEventListener('wheel', (e) => { if (this.free) { this.orbit.dist = Math.max(4, Math.min(60, this.orbit.dist * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); } }, { passive: false });
    if (this.startAt > 0) this.seekTo(this.startAt);
    music.play(String(r.rules.stage ?? 'forja').split(':')[0]);
    game.start();
    this.el.querySelector('.rv-load')?.remove();
    this.app.show.setAccent(STAGE_ACCENT[String(r.rules.stage).split(':')[0]] ?? 0xffffff);
  }

  private freeCam(cam: import('three').PerspectiveCamera, target: import('three').Vector3) {
    if (!this.free) return;
    const o = this.orbit;
    if (!o.dist) o.dist = cam.position.distanceTo(target);
    cam.position.set(target.x + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, target.y + Math.sin(o.pitch) * o.dist, target.z + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist);
    cam.lookAt(target);
  }

  private frame() {
    const g = this.game!;
    this.hud?.update(g.match);
    const p = Math.min(1, g.match.frame / Math.max(1, this.r.frames));
    (this.bar?.querySelector('.rv-track i') as HTMLElement | null)?.style.setProperty('width', `${p * 100}%`);
    const tm = this.bar?.querySelector('.rv-time');
    if (tm) tm.textContent = `${fmtTime(g.match.frame)} / ${fmtTime(this.r.frames)}`;
    if (this.player.done && !g.paused) { g.paused = true; this.syncPlay(); }
  }

  private togglePause() {
    const g = this.game; if (!g) return;
    if (this.player.done) { this.seekTo(0); g.paused = false; }
    else { g.paused = !g.paused; g.resetClock(); }
    this.syncPlay();
    sfxUi('tick');
  }
  private syncPlay() { const b = this.bar?.querySelector('.rv-play'); if (b) b.textContent = this.game?.paused ? '▶' : '❚❚'; this.el.classList.toggle('paused', !!this.game?.paused); }
  private setSpeed(i: number) {
    this.speedI = Math.max(0, Math.min(this.speeds.length - 1, i));
    if (this.game) this.game.speed = this.speeds[this.speedI];
    const b = this.bar?.querySelector('.rv-speed'); if (b) b.textContent = `${T().speed} ×${this.speeds[this.speedI]}`;
  }
  private toggleFree() { this.free = !this.free; this.orbit.dist = 0; this.orbit.yaw = 0; this.orbit.pitch = 0.12; this.bar.querySelector('.rv-free')!.classList.toggle('on', this.free); sfxUi('tick'); }
  private seekTo(f: number) {
    const g = this.game; if (!g) return;
    f = Math.max(0, Math.min(this.r.frames, f));
    const p = f >= g.match.frame ? this.player : seek(this.r, 0);
    while (p.m.frame < f && !p.done) p.step();
    if (p !== this.player) { this.player = p; g.attachReplay(p); }
    g.syncViews();
    this.syncPlay();
  }
  private toggleClip() {
    const btn = this.bar.querySelector('.rv-clip')!;
    if (this.rec) { this.rec.stop(); return; }
    const canvas = this.host!.querySelector('canvas')!;
    const stream = canvas.captureStream(60);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    this.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(this.chunks, { type: 'video/webm' }));
      a.download = `brinkfall-clip-${Date.now()}.webm`;
      a.click();
      this.rec = null;
      btn.textContent = `● ${T().clip}`; btn.classList.remove('on');
    };
    this.rec.start(250);
    btn.textContent = `■ ${T().stopClip}`; btn.classList.add('on');
    sfxUi('lock');
  }

  nav(e: NavEvent) {
    switch (e.act) {
      case 'ok': case 'start': this.togglePause(); return;
      case 'left': this.seekTo((this.game?.match.frame ?? 0) - 300); return;
      case 'right': this.seekTo((this.game?.match.frame ?? 0) + 300); return;
      case 'up': this.setSpeed(this.speedI + 1); return;
      case 'down': this.setSpeed(this.speedI - 1); return;
      case 'alt': this.toggleFree(); return;
      case 'alt2': this.el.classList.toggle('nohud'); return;
      case 'r': this.toggleClip(); return;
      case 'back': this.app.go(new ReplayList(this.app)); return;
    }
  }
  leave() { this.rec?.stop(); this.game?.stop(); this.host?.remove(); this.hud?.dispose(); }
}
