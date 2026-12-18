import './style.css';
import { Gallery } from './gallery/Gallery.ts';
import { ROSTER } from '@shared/characters/index.ts';

const app = document.getElementById('app')!;
const gallery = new Gallery(app);
(window as unknown as { __gallery: Gallery }).__gallery = gallery;
(window as unknown as { __roster: unknown }).__roster = ROSTER;
const bar = app.querySelector('.g-bar i') as HTMLElement, label = app.querySelector('.g-ll') as HTMLElement;
gallery.load((p, l) => { bar.style.width = `${Math.round(p * 100)}%`; label.textContent = l; })
  .then(() => app.querySelector('.g-loading')!.classList.add('done'))
  .catch((e) => { label.textContent = 'Error: ' + (e as Error).message; console.error(e); });
