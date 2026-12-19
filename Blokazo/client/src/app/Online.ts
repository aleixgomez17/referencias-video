// Online: connect to the room server, quick match / private room by code, lobby (fighter, skin,
// stage, ready) and the rollback match itself (MatchScreen with a NetClient driver).
import { ROSTER } from '@shared/characters/index.ts';
import { STAGES } from '@shared/sim/stage.ts';
import { NetClient, defaultServerUrl, type StartInfo } from '@shared/net/client.ts';
import { App, Screen, FocusList, MainMenu, hintBar, newSlot, STAGE_ACCENT, type Session } from './App.ts';
import { L } from '../ui/i18n.ts';
import { settings, autoQuality, isTouchDevice } from '../ui/settings.ts';
import { portraitHTML, genArt } from '../ui/portraits.ts';
import type { NavEvent } from '../ui/nav.ts';
import { music } from '../audio/music.ts';
import { sfxUi } from './uisfx.ts';
import { isOwned } from './profile.ts';
import type { Prepared } from './Match.ts';
import './online.css';

const TXT = {
  es: {
    title: 'En línea', connecting: 'Conectando con el servidor…', failed: 'No se pudo conectar', retry: 'Reintentar',
    serverHint: 'Arranca el servidor con <code>npm run server</code> o usa <code>?server=wss://tu-servidor/ws</code>.',
    quick: 'Partida rápida', quickSub: 'Te emparejamos con el primer rival disponible',
    create: 'Crear sala', createSub: 'Sala privada hasta 4 jugadores; comparte el código',
    join: 'Unirse con código', joinSub: 'Escribe el código de 5 letras de un amigo',
    code: 'Código de sala', share: 'Comparte este código', waiting: 'Esperando jugadores…', ready: 'Listo', notReady: 'Eligiendo',
    you: 'Tú', host: 'Anfitrión', stage: 'Escenario', ping: 'Ping', pickHint: 'Elige luchador · L/R skin · Aceptar = listo',
    noroom: 'Esa sala no existe', full: 'La sala está llena o ya ha empezado', lost: 'Conexión perdida', version: 'Versión distinta del servidor',
    reconnecting: 'Reconectando…', peerLost: 'Esperando a', left: 'ha abandonado', quickWait: 'Buscando rival…', leave: 'Salir',
  },
  en: {
    title: 'Online', connecting: 'Connecting to the server…', failed: 'Could not connect', retry: 'Retry',
    serverHint: 'Start the server with <code>npm run server</code> or use <code>?server=wss://your-server/ws</code>.',
    quick: 'Quick match', quickSub: 'Get paired with the first available opponent',
    create: 'Create room', createSub: 'Private room for up to 4 players; share the code',
    join: 'Join with code', joinSub: 'Type a friend’s 5-letter code',
    code: 'Room code', share: 'Share this code', waiting: 'Waiting for players…', ready: 'Ready', notReady: 'Choosing',
    you: 'You', host: 'Host', stage: 'Stage', ping: 'Ping', pickHint: 'Pick a fighter · L/R skin · Confirm = ready',
    noroom: 'That room does not exist', full: 'The room is full or already playing', lost: 'Connection lost', version: 'Server version mismatch',
    reconnecting: 'Reconnecting…', peerLost: 'Waiting for', left: 'left the match', quickWait: 'Looking for an opponent…', leave: 'Leave',
  },
};
const T = () => TXT[settings.lang];

let net: NetClient | null = null;
function playerName() {
  let n = localStorage.getItem('bf.name');
  if (!n) { n = `Brink${Math.floor(1000 + Math.random() * 9000)}`; localStorage.setItem('bf.name', n); }
  return n;
}

export function installOnline(app: App) {
  app.openOnline = () => app.go(new OnlineScreen(app));
  app.extraScreens.online = () => new OnlineScreen(app);
}

class OnlineScreen extends Screen {
  private list: FocusList | null = null;
  private view: 'connect' | 'menu' | 'code' | 'lobby' = 'connect';
  private cursor = 0;
  private skin = 0;
  private ready = false;
  private ping = 0;
  private timer = 0;
  constructor(app: App) { super(app, 'online'); }

  enter() {
    music.play('select');
    this.app.show.setAccent(0x3ad6ff);
    this.app.show.setActors([]);
    this.app.show.setCamera([0, 1.3, 8], [0, 1.2, 0], 30);
    this.cursor = Math.max(0, ROSTER.findIndex((c) => c.id === (localStorage.getItem('bf.onlineChar') ?? 'volkan')));
    if (net && net.status === 'online') { this.view = net.room ? 'lobby' : 'menu'; this.bind(); this.render(); }
    else this.connect();
    this.timer = window.setInterval(() => { if (net && Math.round(net.rtt) !== this.ping && this.view === 'lobby') { this.ping = Math.round(net.rtt); const p = this.el.querySelector('.ol-ping b'); if (p) p.textContent = `${this.ping} ms`; } }, 1000);
  }
  leave() { clearInterval(this.timer); if (net) { net.onRoom = null; net.onError = null; net.onStart = null; } }

  private async connect() {
    this.view = 'connect';
    this.render();
    net?.close();
    net = new NetClient(defaultServerUrl(location), playerName());
    this.bind();
    try {
      await net.connect();
      this.view = 'menu';
    } catch { /* rendered as failed */ }
    this.render();
  }

  private bind() {
    if (!net) return;
    net.onRoom = (r) => {
      if (this.view !== 'lobby') {
        this.view = 'lobby'; sfxUi('join');
        // the server seats us with a random fighter: announce the one under our cursor
        if (r.players[r.slot]?.ci !== this.cursor) net!.pick(this.cursor, this.skin);
      }
      this.render();
    };
    net.onError = (m) => { sfxUi('deny'); this.toast((T() as Record<string, string>)[m] ?? m); if (m === 'noroom' || m === 'full') { this.view = 'menu'; this.render(); } };
    net.onStart = (st) => { void this.launch(st); };
  }

  private toast(msg: string) {
    const d = document.createElement('div');
    d.className = 'ol-toast metal'; d.textContent = msg;
    this.el.appendChild(d);
    setTimeout(() => d.remove(), 2600);
  }

  private render() {
    const D = T(), G = L();
    this.list = null;
    if (this.view === 'connect') {
      const failed = net?.status === 'failed';
      this.el.innerHTML = `<header class="ol-head"><h1>${D.title}</h1></header>
        <div class="ol-center metal">${failed ? `<h2>${D.failed}</h2><p>${D.serverHint}</p><p class="ol-url">${net?.url ?? ''}</p><button class="btn ol-b">${D.retry}</button><button class="btn ol-b">${G.back}</button>` : `<div class="ol-spin"></div><h2>${D.connecting}</h2>`}</div>
        <div class="hint">${hintBar()}</div>`;
      if (failed) this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.ol-b')], (i) => (i === 0 ? this.connect() : this.app.go(new MainMenu(this.app))), 'h');
      return;
    }
    if (this.view === 'menu' || this.view === 'code') {
      const items: [string, string, () => void][] = [
        [D.quick, D.quickSub, () => { net!.quick(); }],
        [D.create, D.createSub, () => { net!.create({ stage: 'forja', stocks: 3, items: 1 }, 4, true); }],
        [D.join, D.joinSub, () => { this.view = 'code'; this.render(); }],
      ];
      this.el.innerHTML = `<header class="ol-head"><h1>${D.title}</h1><span class="ol-me">${net?.name ?? ''}</span></header>
        <nav class="ol-menu">${items.map(([a, b], i) => `<button class="mm-item" style="--i:${i}"><b>${a}</b><span>${b}</span></button>`).join('')}</nav>
        ${this.view === 'code' ? `<div class="ol-code metal"><label>${D.code}</label><input maxlength="5" autocomplete="off" spellcheck="false" placeholder="ABCDE"></div>` : ''}
        <div class="hint">${hintBar()}</div>`;
      this.list = new FocusList([...this.el.querySelectorAll<HTMLElement>('.mm-item')], (i) => items[i][2]());
      if (this.view === 'code') {
        this.list.focus(2, true);
        const inp = this.el.querySelector('input')!;
        setTimeout(() => inp.focus(), 50);
        inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); if (inp.value.length === 5) { net!.join(inp.value); } });
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { this.view = 'menu'; this.render(); } });
      }
      return;
    }
    // lobby
    const r = net!.room!;
    const me = r.slot;
    const stageId = String(r.rules.stage ?? 'forja');
    const st = STAGES.find((s) => s.id === stageId);
    this.app.show.setAccent(STAGE_ACCENT[stageId] ?? 0x3ad6ff);
    const cards = Array.from({ length: Math.max(2, r.max) }, (_, i) => {
      const p = r.players[i];
      if (!p) return `<div class="ol-card empty"><span>${D.waiting}</span></div>`;
      const c = ROSTER[p.ci];
      return `<div class="ol-card ${p.ready ? 'ready' : ''} ${p.online ? '' : 'off'} ${i === me ? 'me' : ''}" style="--pc:var(--p${i + 1})">
        ${portraitHTML(c.id, p.skin)}<div class="ol-cn"><em>${i === me ? D.you : i === 0 ? D.host : `${i + 1}P`}</em><b>${p.name}</b><span>${c.name}</span></div>
        <i class="ol-st">${p.ready ? D.ready : D.notReady}</i></div>`;
    }).join('');
    this.el.innerHTML = `<header class="ol-head"><h1>${D.title}</h1><span class="ol-ping">${D.ping} <b>${Math.round(net!.rtt)} ms</b></span></header>
      <div class="ol-room metal"><label>${r.quick ? D.quick : D.share}</label><b class="ol-codebig">${r.quick ? '⚡' : r.code}</b>
        <div class="ol-stage" style="background-image:url(${genArt(`stage_${stageId}`) ?? ''})"><span>${D.stage}</span><b>${st?.name ?? stageId}</b>${me === 0 ? '<i>◀ ▶</i>' : ''}</div></div>
      <div class="ol-cards">${cards}</div>
      <div class="ol-grid">${ROSTER.map((c, i) => `<button class="ol-c ${i === this.cursor ? 'focus' : ''}" data-i="${i}">${portraitHTML(c.id)}</button>`).join('')}</div>
      <div class="ol-pick">${this.pickInfo()}</div>
      <nav class="ol-actions"><button class="btn ol-ready ${this.ready ? 'on' : ''}">${this.ready ? '✓ ' + D.ready : G.ready}</button><button class="btn ol-leave">${D.leave}</button></nav>
      <div class="hint">${hintBar(`<span>${D.pickHint}</span>`)}</div>`;
    this.el.querySelectorAll<HTMLElement>('.ol-c').forEach((b) => b.addEventListener('click', () => { this.cursor = Number(b.dataset.i); this.skin = 0; this.sendPick(); }));
    this.el.querySelector('.ol-ready')!.addEventListener('click', () => this.toggleReady());
    this.el.querySelector('.ol-leave')!.addEventListener('click', () => this.exitLobby());
    this.el.querySelector('.ol-stage')!.addEventListener('click', () => this.cycleStage(1));
    const c = ROSTER[this.cursor];
    this.app.show.setActors([{ id: c.id, skin: this.skin, x: 2.6, yaw: -0.4, clip: 'idle' }]);
  }

  private pickInfo() {
    const c = ROSTER[this.cursor];
    const sk = c.skins[this.skin];
    return `<em>${c.epithet}</em><b>${c.name}</b><span class="r-${sk?.rarity ?? 'comun'}">${sk?.name ?? ''}</span>`;
  }

  private sendPick() {
    this.ready = false;
    localStorage.setItem('bf.onlineChar', ROSTER[this.cursor].id);
    net?.pick(this.cursor, this.skin);
    sfxUi('tick');
  }
  private toggleReady() { this.ready = !this.ready; net?.pick(this.cursor, this.skin); net?.ready(this.ready); sfxUi(this.ready ? 'lock' : 'back'); this.render(); }
  private cycleStage(d: number) {
    const r = net?.room;
    if (!r || r.slot !== 0) return;
    const ids = STAGES.map((s) => s.id).filter((id) => !id.includes(':'));
    const i = ids.indexOf(String(r.rules.stage ?? 'forja'));
    net!.stage(ids[(i + d + ids.length) % ids.length]);
    this.ready = false;
    sfxUi('move');
  }
  private exitLobby() { net?.send({ t: 'leave' }); if (net) net.room = null; this.ready = false; this.view = 'menu'; this.render(); }

  nav(e: NavEvent) {
    if (this.view === 'lobby') {
      const cols = 10;
      const mv = (d: number) => { this.cursor = (this.cursor + d + ROSTER.length) % ROSTER.length; this.skin = 0; this.sendPick(); };
      switch (e.act) {
        case 'left': mv(-1); return;
        case 'right': mv(1); return;
        case 'up': mv(-cols); return;
        case 'down': mv(cols); return;
        case 'l': case 'r': {
          const c = ROSTER[this.cursor];
          const owned = c.skins.map((_, k) => k).filter((k) => isOwned(c.id, k));
          const j = owned.indexOf(this.skin);
          this.skin = owned[(j + (e.act === 'r' ? 1 : -1) + owned.length) % owned.length] ?? 0;
          this.sendPick();
          return;
        }
        case 'alt': this.cycleStage(1); return;
        case 'ok': case 'start': this.toggleReady(); return;
        case 'back': this.exitLobby(); return;
      }
      return;
    }
    if (this.list?.nav(e)) return;
    if (e.act === 'back') {
      if (this.view === 'code') { this.view = 'menu'; this.render(); return; }
      net?.close(); net = null;
      this.app.go(new MainMenu(this.app));
    }
  }

  /** the server started the match: build the Game bound to the rollback driver */
  private async launch(st: StartInfo) {
    const s: Session = {
      mode: 'online', slots: st.players.map((p, i) => ({ ...newSlot(i, i === st.slot ? 'hmn' : 'cpu'), id: ROSTER[p.ci].id, skin: p.skin, level: 0, locked: true, src: i === st.slot ? 0 : -1 })),
      rules: { stocks: st.rules.stocks ?? 3, time: (st.rules.time ?? 0), items: st.rules.items ?? 0, events: st.rules.events !== false, teams: false, ff: false },
      stage: String(st.rules.stage ?? 'forja'), tournament: false, extra: { net, names: st.players.map((p) => p.name) },
    };
    while (s.slots.length < 4) s.slots.push(newSlot(s.slots.length, 'off'));
    const { Game } = await import('../game/Game.ts');
    const host = document.createElement('div');
    host.className = 'match-host';
    host.innerHTML = '<canvas class="game-canvas"></canvas>';
    host.style.visibility = 'hidden';
    this.app.root.appendChild(host);
    const players = st.players.map((p, i) => ({ ci: p.ci, skin: p.skin, device: i === st.slot ? (isTouchDevice() ? { kind: 'touch' as const } : { kind: 'any' as const }) : { kind: 'none' as const } }));
    const game = new Game(host.querySelector('canvas')!, { players, rules: st.rules, seed: st.seed, quality: autoQuality(), adaptive: settings.quality === 'auto' }, this.app.input);
    game.attachNet(net!);
    await game.load();
    this.ready = false;
    const prepared: Prepared = { game, s, host };
    this.app.runMatch(prepared);
  }
}

export function onlineNet() { return net; }
