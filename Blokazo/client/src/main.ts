import './style.css';
import { ROSTER } from '@shared/characters/index.ts';
import { rosterIndex } from '@shared/sim/match.ts';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);
(window as unknown as { __roster: unknown }).__roster = ROSTER;
(globalThis as { __BF_SIM__?: string }).__BF_SIM__ = __SIM_HASH__;
// the desktop UI is laid out for 1600×900 and scaled uniformly to the viewport; phones use the
// dedicated narrow layout (app.css @media max-width 900px) at 1:1
const uiScale = () => {
  const w = innerWidth, h = innerHeight;
  const z = w <= 900 ? 1 : Math.min(1.4, Math.max(0.6, Math.min(w / 1600, h / 900)));
  document.documentElement.style.setProperty('--uiz', z.toFixed(3));
};
uiScale();
addEventListener('resize', uiScale);

if (params.has('play')) {
  // quick fight: ?play&p1=volkan&p2=kometa&stage=forja&cpu2=5
  const { Game } = await import('./game/Game.ts');
  app.innerHTML = '<canvas class="game-canvas"></canvas>';
  const canvas = app.querySelector('canvas')!;
  const ids = [params.get('p1') ?? 'volkan', params.get('p2') ?? 'kometa', params.get('p3'), params.get('p4')].filter((x): x is string => !!x);
  const game = new Game(canvas, {
    players: ids.map((id, i) => ({ ci: Math.max(0, rosterIndex(id)), skin: Number(params.get('skin' + (i + 1)) ?? 0), cpu: Number(params.get('cpu' + (i + 1)) ?? 0), device: i < 2 ? { kind: 'kb', index: i as 0 | 1 } : { kind: 'pad', index: i - 2 } })),
    rules: { stage: params.get('stage') ?? 'forja', stocks: Number(params.get('stocks') ?? 3), items: Number(params.get('items') ?? 0), events: params.get('events') !== '0' },
    quality: (params.get('q') as 'alta' | null) ?? 'alta',
  });
  (window as unknown as { __game: unknown }).__game = game;
  if (params.has('lockstep')) (window as unknown as { __audio: unknown }).__audio = (await import('./audio/engine.ts')).audio;
  await game.load();
  if (params.has('lockstep')) {
    const inp = await import('@shared/sim/input.ts');
    (window as unknown as { __input: unknown }).__input = inp;
    (window as unknown as { __items: unknown }).__items = await import('@shared/sim/items.ts');
    game.render(1 / 60);
  } else game.start();
} else if (params.has('gallery') || params.has('c') || params.has('view')) {
  const { Gallery } = await import('./gallery/Gallery.ts');
  app.innerHTML = '';
  const gallery = new Gallery(app);
  (window as unknown as { __gallery: unknown }).__gallery = gallery;
  const bar = app.querySelector('.g-bar i') as HTMLElement, label = app.querySelector('.g-ll') as HTMLElement;
  gallery.load((p, l) => { bar.style.width = `${Math.round(p * 100)}%`; label.textContent = l; })
    .then(() => app.querySelector('.g-loading')!.classList.add('done'))
    .catch((e) => { label.textContent = 'Error: ' + (e as Error).message; console.error(e); });
} else {
  // the game: title → menus → matches
  const { App } = await import('./app/App.ts');
  const { installMatch } = await import('./app/Match.ts');
  const { installMeta } = await import('./app/Meta.ts');
  const { installOnline } = await import('./app/Online.ts');
  const { installReplays } = await import('./app/Replays.ts');
  const a = new App(app);
  installMatch(a);
  installMeta(a);
  installOnline(a);
  installReplays(a);
  if (params.has('pt')) {
    // tool: render a portrait and expose it (tools/gen-art.mjs)
    const url = await a.show.portrait(params.get('pt')!, Number(params.get('skin') ?? 0), Number(params.get('size') ?? 256));
    (window as unknown as { __pt: string }).__pt = url;
  } else {
    a.start(await a.screenFromUrl(params));
    void a.warmPortraits();
  }
}
