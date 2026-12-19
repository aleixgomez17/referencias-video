import './style.css';
import { ROSTER } from '@shared/characters/index.ts';
import { rosterIndex } from '@shared/sim/match.ts';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);
(window as unknown as { __roster: unknown }).__roster = ROSTER;

if (params.has('play')) {
  // quick fight: ?play&p1=volkan&p2=kometa&stage=forja&cpu2=5
  const { Game } = await import('./game/Game.ts');
  app.innerHTML = '<canvas class="game-canvas"></canvas>';
  const canvas = app.querySelector('canvas')!;
  const ids = [params.get('p1') ?? 'volkan', params.get('p2') ?? 'kometa', params.get('p3'), params.get('p4')].filter((x): x is string => !!x);
  const game = new Game(canvas, {
    players: ids.map((id, i) => ({ ci: Math.max(0, rosterIndex(id)), cpu: Number(params.get('cpu' + (i + 1)) ?? 0), device: i < 2 ? { kind: 'kb', index: i as 0 | 1 } : { kind: 'pad', index: i - 2 } })),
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
} else {
  const { Gallery } = await import('./gallery/Gallery.ts');
  app.innerHTML = '';
  const gallery = new Gallery(app);
  (window as unknown as { __gallery: unknown }).__gallery = gallery;
  const bar = app.querySelector('.g-bar i') as HTMLElement, label = app.querySelector('.g-ll') as HTMLElement;
  gallery.load((p, l) => { bar.style.width = `${Math.round(p * 100)}%`; label.textContent = l; })
    .then(() => app.querySelector('.g-loading')!.classList.add('done'))
    .catch((e) => { label.textContent = 'Error: ' + (e as Error).message; console.error(e); });
}
