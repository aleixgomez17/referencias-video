import type { ArtDef } from '../types.ts';
import { volkanArt } from './volkan.ts';
import { escarchaArt } from './escarcha.ts';
import { luminaArt } from './lumina.ts';
import { espinalArt } from './espinal.ts';
import { sepiaArt } from './sepia.ts';
import { glitchArt } from './glitch.ts';
import { cadenciaArt } from './cadencia.ts';
import { marejadaArt } from './marejada.ts';
import { baluarteArt } from './baluarte.ts';
import { truenaArt } from './truena.ts';
import { umbraArt } from './umbra.ts';
import { morillaArt } from './morilla.ts';
import { prismaArt } from './prisma.ts';
import { raizArt } from './raiz.ts';
import { nebuloArt } from './nebulo.ts';
import { kometaArt } from './kometa.ts';
import { abisalArt } from './abisal.ts';
import { scarabeoArt } from './scarabeo.ts';
import { azogueArt } from './azogue.ts';
import { torqueArt } from './torque.ts';

export const ART: Record<string, ArtDef> = {
  volkan: volkanArt,
  escarcha: escarchaArt,
  lumina: luminaArt,
  espinal: espinalArt,
  sepia: sepiaArt,
  glitch: glitchArt,
  cadencia: cadenciaArt,
  marejada: marejadaArt,
  baluarte: baluarteArt,
  truena: truenaArt,
  umbra: umbraArt,
  morilla: morillaArt,
  prisma: prismaArt,
  raiz: raizArt,
  nebulo: nebuloArt,
  kometa: kometaArt,
  abisal: abisalArt,
  scarabeo: scarabeoArt,
  azogue: azogueArt,
  torque: torqueArt,
};
