# BRINKFALL — *Al borde del abismo*

*Platform fighter* 2.5D para navegador: 20 héroes originales modelados al 100 % por código, combate
determinista a 60 Hz, 2–4 jugadores locales (2 teclados + 4 mandos + táctil), bots, online con rollback y
una economía **solo de skins, sin dinero real**.

## Requisitos
Node 20+ y npm.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # Vitest
npm run typecheck
npm run build        # client/dist
```

## Modelos GLB opcionales (Meshy / Tripo + Mixamo)
El arte se genera por código, pero cualquier personaje puede sustituirse por un modelo externo:

1. Genera el modelo en **Meshy** o **Tripo** (texto o imagen → 3D) con pose en A o T y exporta en GLB/FBX.
2. Súbelo a **Mixamo**, autorriguéalo y descárgalo *sin animación* (FBX, *T-pose*). Conviértelo a GLB (Blender: File → Export → glTF 2.0).
3. Renombra los huesos a los del esqueleto de BRINKFALL (`hips, spine, chest, neck, head, jaw, armL, foreL, handL, fingL, thumbL, thighL, shinL, footL, toeL` y sus `R`, más `weapon` como hijo de `handR`). En Blender basta con el *script* de renombrado `mixamorig:Hips → hips`, `mixamorig:LeftArm → armL`, etc.
4. Guarda el archivo como `client/public/assets/models/<id>.glb` (por ejemplo `volkan.glb`). Al cargar, el juego lo usa en lugar del modelo procedural; las animaciones del juego se aplican por nombre de hueso.
5. Las licencias de los modelos generados son responsabilidad de quien los añade: no uses personajes de otras franquicias.

## Estructura
Ver `CLAUDE.md` (mapa del código y reglas) y `docs/` (GDD, biblias de arte y animación, plan).
