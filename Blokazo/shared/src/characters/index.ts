import type { CharacterDef } from './types.ts';
import { volkan } from './volkan.ts';
import { escarcha } from './escarcha.ts';
import { lumina } from './lumina.ts';
import { espinal } from './espinal.ts';
import { sepia } from './sepia.ts';
import { glitch } from './glitch.ts';
import { cadencia } from './cadencia.ts';
import { marejada } from './marejada.ts';
import { morilla } from './morilla.ts';
import { prisma } from './prisma.ts';
import { baluarte } from './baluarte.ts';
import { truena } from './truena.ts';
import { nebulo } from './nebulo.ts';
import { abisal } from './abisal.ts';
import { scarabeo } from './scarabeo.ts';
import { azogue } from './azogue.ts';
import { umbra } from './umbra.ts';
import { torque } from './torque.ts';
import { raiz } from './raiz.ts';
import { kometa } from './kometa.ts';

/** The full roster in select-screen order. The engine never imports a character directly. */
export const ROSTER: CharacterDef[] = [
  volkan, escarcha, lumina, espinal, sepia, glitch, cadencia, marejada, morilla, prisma, baluarte, truena, nebulo, abisal, scarabeo, azogue, umbra, torque, raiz, kometa,
].sort((a, b) => a.num - b.num);

export const byId = (id: string) => ROSTER.find((c) => c.id === id);
export type { CharacterDef };
