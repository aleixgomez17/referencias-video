import type { CharacterDef } from './types.ts';
import { volkan } from './volkan.ts';
import { escarcha } from './escarcha.ts';
import { lumina } from './lumina.ts';
import { espinal } from './espinal.ts';
import { tentachef } from './tentachef.ts';
import { glitch } from './glitch.ts';
import { bajo } from './bajo.ts';
import { marejada } from './marejada.ts';
import { morilla } from './morilla.ts';
import { prisma } from './prisma.ts';
import { rodablo } from './rodablo.ts';
import { truena } from './truena.ts';
import { nebulo } from './nebulo.ts';
import { abisal } from './abisal.ts';
import { scarabeo } from './scarabeo.ts';
import { glaseado } from './glaseado.ts';
import { umbra } from './umbra.ts';
import { turbo } from './turbo.ts';
import { raiz } from './raiz.ts';
import { kometa } from './kometa.ts';

/** The full roster in select-screen order. The engine never imports a character directly. */
export const ROSTER: CharacterDef[] = [
  volkan, escarcha, lumina, espinal, tentachef, glitch, bajo, marejada, morilla, prisma,
  rodablo, truena, nebulo, abisal, scarabeo, glaseado, umbra, turbo, raiz, kometa,
].sort((a, b) => a.num - b.num);

export const byId = (id: string) => ROSTER.find((c) => c.id === id);
export type { CharacterDef };
