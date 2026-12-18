import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/900.css';
import './gallery/gallery.css';
import { Gallery } from './gallery/Gallery.ts';
import { ROSTER } from '@shared/characters/index.ts';

const app = document.getElementById('app')!;
const bar = document.getElementById('loadbar')!;
const label = document.getElementById('loadlabel')!;
const gallery = new Gallery(app);
(window as unknown as { __gallery: Gallery }).__gallery = gallery;
(window as unknown as { __roster: unknown }).__roster = ROSTER;
gallery.load((p, l) => { bar.style.width = `${Math.round(p * 100)}%`; label.textContent = l; }).then(() => {
  document.getElementById('loading')!.classList.add('done');
  app.classList.add('ready');
}).catch((e) => { label.textContent = 'Error: ' + (e as Error).message; console.error(e); });
