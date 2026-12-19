// Registry of stage art by stage id.
import type { StageArt } from './builder.ts';
import { forja, picos, templo, catedral, dojo } from './stages1.ts';
import { arrecife, servidor, carpa, bosque, estacion } from './stages2.ts';

export const STAGE_ART: Record<string, StageArt> = { forja, picos, templo, catedral, dojo, arrecife, servidor, carpa, bosque, estacion };
