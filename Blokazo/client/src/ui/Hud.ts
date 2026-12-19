// In-match HUD: player cards (portrait, name, damage %, stocks, super meter), clock, countdown,
// KO call-outs and the end banner. Pure DOM driven from the match state every rendered frame.
import { ROSTER } from '@shared/characters/index.ts';
import { S, type Match, type SimEvent } from '@shared/sim/types.ts';
import { portraitHTML } from './portraits.ts';
import { playerColors } from './settings.ts';
import { t, getLang } from './i18n.ts';

const DMG_STOPS: [number, [number, number, number]][] = [[0, [255, 255, 255]], [40, [255, 236, 140]], [80, [255, 168, 60]], [120, [255, 84, 40]], [170, [220, 24, 36]], [240, [120, 8, 20]]];
export function dmgColor(d: number) {
  for (let i = 1; i < DMG_STOPS.length; i++) {
    const [d1, c1] = DMG_STOPS[i];
    if (d <= d1) {
      const [d0, c0] = DMG_STOPS[i - 1];
      const k = (d - d0) / (d1 - d0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',')})`;
    }
  }
  return 'rgb(120,8,20)';
}

interface Card { el: HTMLElement; dmg: HTMLElement; dec: HTMLElement; stocks: HTMLElement; meter: HTMLElement; last: number; lastStocks: number; lastMeter: number }

export class Hud {
  readonly el = document.createElement('div');
  private cards: Card[] = [];
  private clock: HTMLElement;
  private center: HTMLElement;
  private feed: HTMLElement;
  private shownCount = -1;
  /** frames of pre-match countdown (0 = none) */
  countdown = 0;

  constructor(host: HTMLElement, m: Match, readonly cpuLevels: number[] = []) {
    this.el.className = 'hud';
    const cols = playerColors();
    const tag = (i: number) => (m.fighters[i].cpu ? `CPU ${m.fighters[i].cpu}` : `J${i + 1}`);
    this.el.innerHTML = `<div class="hud-clock"></div><div class="hud-center"></div><div class="hud-feed"></div>
      <div class="hud-cards">${m.fighters.map((f, i) => {
        const c = ROSTER[f.ci];
        const col = m.rules.teams ? ['#ff4a3d', '#3d8bff', '#3ddc6a', '#ffc531'][f.team % 4] : cols[i];
        return `<div class="hud-card" style="--pc:${col};--rim:#${c.rim.toString(16).padStart(6, '0')}">
          <div class="hc-pt">${portraitHTML(c.id, f.skin)}</div>
          <div class="hc-body"><div class="hc-tag">${tag(i)}</div><div class="hc-name">${c.name}</div>
            <div class="hc-dmg"><b>0</b><i>.0</i><em>%</em></div>
            <div class="hc-stocks"></div><div class="hc-meter"><i></i><span>${getLang() === 'en' ? 'SUPER' : 'SÚPER'}</span></div></div></div>`;
      }).join('')}</div>`;
    host.appendChild(this.el);
    this.clock = this.el.querySelector('.hud-clock')!;
    this.center = this.el.querySelector('.hud-center')!;
    this.feed = this.el.querySelector('.hud-feed')!;
    this.el.querySelectorAll<HTMLElement>('.hud-card').forEach((el) => {
      this.cards.push({ el, dmg: el.querySelector('.hc-dmg b')!, dec: el.querySelector('.hc-dmg i')!, stocks: el.querySelector('.hc-stocks')!, meter: el.querySelector('.hc-meter i')!, last: -1, lastStocks: -1, lastMeter: -1 });
    });
    this.clock.style.display = m.rules.time > 0 ? '' : 'none';
  }

  update(m: Match) {
    m.fighters.forEach((f, i) => {
      const c = this.cards[i];
      const dead = f.st === S.DEAD || f.st === S.OUT;
      const d = Math.min(999, f.dmg);
      if (Math.abs(d - c.last) > 0.05) {
        const whole = Math.floor(d);
        c.dmg.textContent = String(whole);
        c.dec.textContent = '.' + Math.floor((d - whole) * 10);
        const col = dmgColor(d);
        c.el.style.setProperty('--dmg', col);
        if (d > c.last && c.last >= 0) { c.el.classList.remove('hit'); void c.el.offsetWidth; c.el.classList.add('hit'); c.el.style.setProperty('--sh', String(Math.min(1, (d - c.last) / 20))); }
        c.last = d;
      }
      const stocks = m.rules.stocks > 0 ? Math.max(0, f.stocks) : -1;
      if (stocks !== c.lastStocks) {
        c.stocks.innerHTML = stocks < 0 ? `<span class="hc-kos">${f.kos - f.falls >= 0 ? '+' : ''}${f.kos - f.falls}</span>` : stocks > 5 ? `<i></i><span>×${stocks}</span>` : '<i></i>'.repeat(stocks);
        if (c.lastStocks > stocks && stocks >= 0) { c.el.classList.remove('ko'); void c.el.offsetWidth; c.el.classList.add('ko'); }
        c.lastStocks = stocks;
      }
      if (m.rules.stocks <= 0) { const sc = f.kos - f.falls; const s = c.stocks.querySelector('.hc-kos'); if (s && s.textContent !== `${sc >= 0 ? '+' : ''}${sc}`) s.textContent = `${sc >= 0 ? '+' : ''}${sc}`; }
      const mt = Math.round(f.meter);
      if (mt !== c.lastMeter) { c.meter.style.width = `${mt}%`; c.el.classList.toggle('full', mt >= 100); c.lastMeter = mt; }
      c.el.classList.toggle('out', f.st === S.OUT || (m.rules.stocks > 0 && f.stocks <= 0 && dead));
    });
    if (m.rules.time > 0) {
      const s = Math.max(0, Math.ceil(m.timeLeft / 60));
      const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (this.clock.textContent !== txt) { this.clock.textContent = txt; this.clock.classList.toggle('low', s <= 10); }
    }
  }

  /** big centred call-out (countdown numbers, GO, GAME, TIME…) */
  callout(text: string, kind = '') {
    const d = document.createElement('div');
    d.className = `hud-call ${kind}`;
    d.innerHTML = `<span>${text}</span>`;
    this.center.appendChild(d);
    setTimeout(() => d.remove(), kind === 'end' ? 4000 : 1100);
  }
  /** countdown driven by the game: n = 3,2,1,0 (0 = GO) */
  showCount(n: number) {
    if (n === this.shownCount) return;
    this.shownCount = n;
    this.callout(n > 0 ? String(n) : t('go'), n > 0 ? 'count' : 'go');
  }

  onEvents(ev: SimEvent[], m: Match) {
    for (const e of ev) {
      if (e.k === 'ko') {
        const v = m.fighters[e.v];
        const by = e.by >= 0 ? m.fighters[e.by] : null;
        const msg = by ? `<b style="color:${this.colorOf(m, e.by)}">${ROSTER[by.ci].name}</b> ⟶ <b style="color:${this.colorOf(m, e.v)}">${ROSTER[v.ci].name}</b>` : `<b style="color:${this.colorOf(m, e.v)}">${ROSTER[v.ci].name}</b> · ${t('falls').toLowerCase()}`;
        const d = document.createElement('div');
        d.className = 'hf';
        d.innerHTML = msg;
        this.feed.prepend(d);
        setTimeout(() => d.classList.add('gone'), 2600);
        setTimeout(() => d.remove(), 3200);
      } else if (e.k === 'end') this.callout(m.timeLeft <= 0 && m.rules.time > 0 ? t('timeUp') : t('game'), 'end');
      else if (e.k === 'event' && e.name === 'muerte-subita') this.callout(t('suddenDeath'), 'end');
    }
  }
  private colorOf(m: Match, slot: number) { return m.rules.teams ? ['#ff4a3d', '#3d8bff', '#3ddc6a', '#ffc531'][m.fighters[slot].team % 4] : playerColors()[slot]; }
  dispose() { this.el.remove(); }
}
